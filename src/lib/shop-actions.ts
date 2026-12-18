"use server";

/**
 * Shop: browse products, keep a cart, place an order, and let each seller run their
 * own part of it.
 *
 * A mixed order is one order with one line per seller. The order-level status is a
 * summary derived from the sellers' own rows, so "shipped" can never be true while a
 * seller is still deciding whether to accept. Every price is an integer of piasters,
 * and every order line copies the name, the price and the seller it was bought from,
 * so history stays true after a product is edited or deleted.
 */

import { revalidatePath } from "./revalidate";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { currentUser } from "./session";
import { notify, notifySalonOwner, notifyAdmins } from "./notifications";
import { egp } from "./money";
import { writeLedger } from "./money-ledger";
import {
  CUSTOMER_CANCELABLE,
  DELIVERY_FEE,
  MAX_QTY_PER_PRODUCT,
  PRODUCT_CATEGORIES,
  SELLER_NEXT,
  commissionFor,
  deriveOrderStatus,
  type ProductCategoryName,
  type ShopState,
} from "./shop";

const txt = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const int = (fd: FormData, k: string) => Number(String(fd.get(k) ?? "").replace(/[^\d-]/g, ""));

async function me() {
  return (await currentUser()) ?? null;
}

async function myCart(userId: string) {
  const cart = await db.cart.upsert({ where: { userId }, update: {}, create: { userId } });
  return cart;
}

function cartPaths() {
  revalidatePath("/cart");
  revalidatePath("/shop");
}

/** add one product, or raise its quantity; refuses a hidden or out-of-stock product */
export async function addToCart(productId: string, qty = 1): Promise<{ ok: boolean; message?: string }> {
  const user = await me();
  if (!user) return { ok: false, message: "لازم تدخلي الأول عشان تحطي حاجة في السلة." };
  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product || !product.isActive) return { ok: false, message: "المنتج ده مش متاح دلوقتي." };
  if (product.stock <= 0) return { ok: false, message: "المنتج ده خلص من المخزون." };

  const cart = await myCart(user.id);
  const existing = await db.cartItem.findUnique({ where: { cartId_productId: { cartId: cart.id, productId } } });
  // stock is the hard limit; MAX_QTY_PER_PRODUCT is the sane one a single order never passes
  const cap = Math.min(product.stock, MAX_QTY_PER_PRODUCT);
  const want = Math.min(cap, (existing?.qty ?? 0) + Math.max(1, qty));
  if (existing) await db.cartItem.update({ where: { id: existing.id }, data: { qty: want } });
  else await db.cartItem.create({ data: { cartId: cart.id, productId, qty: want } });
  cartPaths();
  return { ok: true, message: `اتضاف للسلة — ${product.name}` };
}

export async function setCartQty(itemId: string, qty: number) {
  const user = await me();
  if (!user) redirect("/welcome");
  const item = await db.cartItem.findUnique({ where: { id: itemId }, include: { product: true, cart: true } });
  if (!item || item.cart.userId !== user.id) return;
  const next = Math.max(0, Math.min(item.product.stock, MAX_QTY_PER_PRODUCT, qty));
  if (next === 0) await db.cartItem.delete({ where: { id: itemId } });
  else await db.cartItem.update({ where: { id: itemId }, data: { qty: next } });
  cartPaths();
}

export async function removeCartItem(itemId: string) {
  const user = await me();
  if (!user) redirect("/welcome");
  const item = await db.cartItem.findUnique({ where: { id: itemId }, include: { cart: true } });
  if (!item || item.cart.userId !== user.id) return;
  await db.cartItem.delete({ where: { id: itemId } });
  cartPaths();
}

function orderNumber() {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`;
  return `TC-${stamp}-${String(Math.floor(1000 + Math.random() * 9000))}`;
}

// ---------- the pieces every order action shares ----------

type Tx = Prisma.TransactionClient;

/** one line on the order timeline: what happened, when, and who did it */
async function logEvent(
  tx: Tx,
  orderId: string,
  kind: string,
  actor: "CUSTOMER" | "SELLER" | "ADMIN" | "SYSTEM",
  opts: { actorId?: string | null; salonId?: string | null; note?: string | null; at?: Date } = {}
) {
  await tx.orderEvent.create({
    data: { orderId, kind, actor, actorId: opts.actorId ?? null, salonId: opts.salonId ?? null, note: opts.note ?? null, at: opts.at ?? new Date() },
  });
}

/** the units go back to the shelf: the whole order, or one seller's lines */
async function restoreStock(tx: Tx, orderId: string, salonId?: string | null) {
  const items = await tx.orderItem.findMany({ where: { orderId, ...(salonId ? { salonId } : {}) } });
  for (const it of items) {
    if (!it.productId) continue;
    await tx.product.update({ where: { id: it.productId }, data: { stock: { increment: it.qty } } }).catch(() => null);
  }
}

/**
 * A cancelled order gives its money back the honest way: a reversing ledger line per
 * original line, so the month's totals stay true and the history keeps both entries.
 */
async function reverseOrderMoney(tx: Tx, orderId: string, description: string, salonId?: string) {
  const lines = await tx.ledgerEntry.findMany({
    where: { orderId, kind: { in: ["SHOP_SALE", "SHOP_COMMISSION", "SHOP_DELIVERY"] }, ...(salonId ? { salonId } : {}) },
  });
  // only the lines that still stand: a reversal already written is not reversed again
  const live = lines.filter((l) => l.amount > 0);
  const reversed = lines.filter((l) => l.amount < 0);
  const already = reversed.reduce((a, l) => a + Math.abs(l.amount), 0);
  let budget = already;
  const out = [];
  for (const l of live) {
    if (budget >= l.amount) {
      budget -= l.amount;
      continue;
    }
    out.push({
      salonId: l.salonId,
      kind: l.kind,
      amount: -(l.amount - budget),
      orderId,
      description,
    });
    budget = 0;
  }
  if (out.length) await writeLedger(tx, out);
}

/** the order status is a summary of the parts, never something typed in by hand */
async function syncOrderStatus(tx: Tx, orderId: string) {
  const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true, paidAt: true } });
  if (!order) return;
  const parts = await tx.orderSeller.findMany({ where: { orderId }, select: { status: true } });
  const next = deriveOrderStatus(order.status, parts);
  // a paid order still waiting for the seller keeps saying so
  const settled = next === "PENDING" && order.paidAt ? "PAID" : next;
  if (settled !== order.status) await tx.order.update({ where: { id: orderId }, data: { status: settled as never } });
}

/** which salon this person runs, when they run one */
async function mySalonId(userId: string) {
  const salon = await db.salon.findUnique({ where: { ownerId: userId }, select: { id: true, name: true, nameEn: true } });
  return salon;
}

/** a seller may only touch their own part; the platform admin may touch any part */
async function partIAmAllowedToMove(orderId: string, salonId: string) {
  const user = await me();
  if (!user) redirect("/welcome");
  const part = await db.orderSeller.findUnique({
    where: { orderId_salonId: { orderId, salonId } },
    include: { order: { include: { customer: true, items: true } }, salon: { select: { id: true, name: true, nameEn: true, ownerId: true } } },
  });
  if (!part) return null;
  const isAdmin = user.role === "SUPER_ADMIN";
  const isOwner = user.role === "SALON_OWNER" && part.salon.ownerId === user.id;
  if (!isAdmin && !isOwner) return null;
  return { user, part, isAdmin };
}

// ---------- placing an order ----------

/** the order is placed, nothing is charged here: cash on delivery, or an InstaPay transfer */
export async function placeOrder(_prev: ShopState, fd: FormData): Promise<ShopState> {
  const user = await me();
  if (!user) redirect("/welcome");

  const fulfillment = txt(fd, "fulfillment") === "PICKUP" ? "PICKUP" : "DELIVERY";
  const address = txt(fd, "address");
  const addressNote = txt(fd, "addressNote");
  const note = txt(fd, "note");
  // how she pays: cash on delivery, or an InstaPay transfer nobody can verify from here
  const payment = txt(fd, "payment") === "INSTAPAY" ? "INSTAPAY" : "COD";
  // the number the courier calls: hers by default, and editable, because a delivery
  // often goes to someone else's door
  const phone = txt(fd, "phone").replace(/[^\d+]/g, "").replace(/^\+/, "");

  const cart = await db.cart.findUnique({ where: { userId: user.id }, include: { items: { include: { product: true } } } });
  const items = cart?.items ?? [];
  const errors: Record<string, string> = {};
  if (!items.length) errors.cart = "السلة فاضية.";
  for (const it of items) {
    if (!it.product.isActive) errors.cart = `«${it.product.name}» بقى مش متاح، شيله من السلة.`;
    else if (it.product.stock < it.qty) errors.cart = `المتبقي من «${it.product.name}» ${it.product.stock} بس، عدّلي الكمية.`;
    else if (it.qty > MAX_QTY_PER_PRODUCT) errors.cart = `أقصى كمية في الطلب الواحد من «${it.product.name}» ${MAX_QTY_PER_PRODUCT}.`;
  }
  if (fulfillment === "DELIVERY" && address.length < 8) errors.address = "اكتبي العنوان بالتفصيل: الشارع ورقم العمارة والدور.";
  if (phone.length < 10 || phone.length > 15) errors.phone = "اكتبي رقم موبايل صحيح — بيتكلم عليه اللي هيوصّل الطلب.";

  const subtotal = items.reduce((n, i) => n + i.product.price * i.qty, 0);
  const deliveryFee = fulfillment === "DELIVERY" ? DELIVERY_FEE : 0;
  if (subtotal > 0 && subtotal + deliveryFee > egp(20000)) errors.cart = "قيمة الطلب كبيرة أكتر من المسموح في الديمو.";
  if (Object.keys(errors).length) return { errors };

  // one line per seller: the sellers of this order, and what each one's lines are worth
  const sellerIds = [...new Set(items.map((i) => i.product.salonId).filter((x): x is string => !!x))];
  const salons = await db.salon.findMany({
    where: { id: { in: sellerIds } },
    select: { id: true, name: true, nameEn: true, orderPayTtlMin: true, shopCommissionPct: true, lowStockAt: true },
  });
  const salonOf = new Map(salons.map((s) => [s.id, s]));
  const groups = new Map<string, { subtotal: number; commission: number }>();
  for (const it of items) {
    const sid = it.product.salonId;
    if (!sid) continue;
    const g = groups.get(sid) ?? { subtotal: 0, commission: 0 };
    g.subtotal += it.product.price * it.qty;
    groups.set(sid, g);
  }
  for (const [sid, g] of groups) g.commission = commissionFor(g.subtotal, salonOf.get(sid)?.shopCommissionPct ?? 0);
  const commissionTotal = [...groups.values()].reduce((n, g) => n + g.commission, 0);
  // an unpaid InstaPay order closes itself: the shortest limit among its sellers wins
  const payTtlMin = Math.min(1440, ...salons.map((s) => (s.orderPayTtlMin > 0 ? s.orderPayTtlMin : 1440)));
  const salonId = sellerIds.length === 1 ? sellerIds[0] : null;

  const order = await db.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        number: orderNumber(), customerId: user.id, salonId, fulfillment,
        // an InstaPay order is not confirmed and is not paid: it waits for the admin
        // to see the transfer land, and only then does it move on
        status: payment === "INSTAPAY" ? "AWAITING_PAYMENT" : "PENDING",
        paymentMethod: payment,
        paymentDueAt: payment === "INSTAPAY" ? new Date(Date.now() + payTtlMin * 60000) : null,
        subtotal, deliveryFee, total: subtotal + deliveryFee, commissionTotal,
        address: fulfillment === "DELIVERY" ? address : null,
        addressNote: addressNote || null, note: note || null, phone,
        items: {
          create: items.map((i) => ({
            productId: i.productId,
            salonId: i.product.salonId ?? null,
            name: i.product.name,
            price: i.product.price,
            qty: i.qty,
          })),
        },
        sellers: {
          create: [...groups.entries()].map(([sid, g]) => ({
            salonId: sid,
            status: (payment === "INSTAPAY" ? "PENDING" : "PENDING") as never,
            subtotal: g.subtotal,
            commission: g.commission,
          })),
        },
      },
    });
    await logEvent(tx, created.id, "ORDER_PLACED", "CUSTOMER", { actorId: user.id });
    // every pound this order creates is a ledger line of its own: each seller's sale,
    // the platform's cut (zero today), and the delivery fee as a platform line
    await writeLedger(tx, [
      ...[...groups.entries()].map(([sid, g]) => ({
        salonId: sid,
        kind: "SHOP_SALE" as const,
        amount: g.subtotal,
        orderId: created.id,
        description: `مبيعات متجر · طلب ${created.number}`,
      })),
      ...[...groups.entries()]
        .filter(([, g]) => g.commission > 0)
        .map(([sid, g]) => ({
          salonId: sid,
          kind: "SHOP_COMMISSION" as const,
          amount: g.commission,
          orderId: created.id,
          description: `عمولة متجر · طلب ${created.number}`,
        })),
      ...(deliveryFee > 0
        ? [{ salonId: null, kind: "SHOP_DELIVERY" as const, amount: deliveryFee, orderId: created.id, description: `توصيل · طلب ${created.number}` }]
        : []),
    ]);
    for (const i of items) {
      await tx.product.update({ where: { id: i.productId }, data: { stock: { decrement: i.qty } } });
    }
    await tx.cartItem.deleteMany({ where: { cartId: cart!.id } });
    return created;
  });

  // each seller hears the moment the order arrives, and sees only their own money
  for (const [sid, g] of groups) {
    await notifySalonOwner(sid, "ORDER_PLACED", { number: order.number, amount: g.subtotal - g.commission, salon: salonOf.get(sid)?.name ?? "" });
  }
  // an InstaPay transfer is nobody's until the platform confirms it: tell the platform now
  if (payment === "INSTAPAY") {
    await notifyAdmins("ORDER_PAYMENT_WAITING", { number: order.number, amount: order.total });
  }
  // a product that is now at or below the salon's own limit is called out to its seller
  for (const i of items) {
    const after = i.product.stock - i.qty;
    const limit = i.product.salonId ? salonOf.get(i.product.salonId)?.lowStockAt ?? 3 : 3;
    if (after <= limit && i.product.salonId) {
      await notifySalonOwner(i.product.salonId, "STOCK_LOW", {
        product: i.product.name,
        productEn: i.product.nameEn,
        left: after,
        dedupeKey: `stock:${i.productId}:${new Date().toISOString().slice(0, 10)}`,
      });
    }
  }

  revalidatePath("/orders");
  revalidatePath("/cart");
  revalidatePath("/shop");
  revalidatePath("/owner/orders");
  revalidatePath("/admin/orders");
  redirect(`/orders?new=${order.number}`);
}

// ---------- the seller's part ----------

/** the seller says yes: their part moves from "waiting for you" to "being prepared" */
export async function acceptSellerOrder(fd: FormData) {
  const orderId = txt(fd, "orderId");
  const salonId = txt(fd, "salonId");
  const gate = await partIAmAllowedToMove(orderId, salonId);
  if (!gate) return;
  const { part, user } = gate;
  if (!(SELLER_NEXT[part.status] ?? []).includes("CONFIRMED")) return;

  await db.$transaction(async (tx) => {
    await tx.orderSeller.update({ where: { id: part.id }, data: { status: "CONFIRMED", acceptedAt: new Date() } });
    await logEvent(tx, orderId, "SELLER_ACCEPTED", "SELLER", { actorId: user.id, salonId });
    await syncOrderStatus(tx, orderId);
  });
  await notify(part.order.customerId, "ORDER_ACCEPTED", {
    number: part.order.number,
    salon: part.salon.name,
    salonEn: part.salon.nameEn,
  });
  revalidatePath("/owner/orders");
  revalidatePath("/admin/orders");
  revalidatePath("/orders");
  revalidatePath(`/order/${orderId}`);
}

/** the seller says no, with a reason: their lines go back to stock and she is told */
export async function declineSellerOrder(fd: FormData) {
  const orderId = txt(fd, "orderId");
  const salonId = txt(fd, "salonId");
  const reason = txt(fd, "reason");
  const gate = await partIAmAllowedToMove(orderId, salonId);
  if (!gate) return;
  const { part, user } = gate;
  if (!(SELLER_NEXT[part.status] ?? []).includes("CANCELLED")) return;
  if (reason.length < 3) return;

  await db.$transaction(async (tx) => {
    await tx.orderSeller.update({
      where: { id: part.id },
      data: { status: "CANCELLED", declinedAt: new Date(), cancelledAt: new Date(), cancelReason: reason },
    });
    await restoreStock(tx, orderId, salonId);
    await reverseOrderMoney(tx, orderId, `اعتذار الصالون · ${part.order.number}`, salonId);
    await logEvent(tx, orderId, "SELLER_DECLINED", "SELLER", { actorId: user.id, salonId, note: reason });
    await syncOrderStatus(tx, orderId);
  });
  await notify(part.order.customerId, "ORDER_DECLINED", {
    number: part.order.number,
    salon: part.salon.name,
    salonEn: part.salon.nameEn,
    reason,
  });
  revalidatePath("/owner/orders");
  revalidatePath("/admin/orders");
  revalidatePath("/orders");
  revalidatePath(`/order/${orderId}`);
}

/** ready, shipped, delivered: each step on the seller's own part, on the shared timeline */
export async function advanceSellerOrder(fd: FormData) {
  const orderId = txt(fd, "orderId");
  const salonId = txt(fd, "salonId");
  const to = txt(fd, "to");
  const gate = await partIAmAllowedToMove(orderId, salonId);
  if (!gate) return;
  const { part, user } = gate;
  if (!(SELLER_NEXT[part.status] ?? []).includes(to)) return;

  const at = new Date();
  await db.$transaction(async (tx) => {
    await tx.orderSeller.update({
      where: { id: part.id },
      data: {
        status: to as never,
        ...(to === "SHIPPED" ? { shippedAt: at } : {}),
        ...(to === "DELIVERED" ? { deliveredAt: at } : {}),
      },
    });
    await logEvent(tx, orderId, to, "SELLER", { actorId: user.id, salonId });
    await syncOrderStatus(tx, orderId);
  });

  const data = { number: part.order.number, amount: part.order.total, address: part.order.address, addressEn: part.order.addressEn };
  if (to === "SHIPPED") await notify(part.order.customerId, "ORDER_SHIPPED", data);
  if (to === "DELIVERED") await notify(part.order.customerId, "ORDER_DELIVERED", data);
  revalidatePath("/owner/orders");
  revalidatePath("/admin/orders");
  revalidatePath("/orders");
  revalidatePath(`/order/${orderId}`);
}

/** cash on delivery: the seller collected their own money, and the platform records it */
export async function collectSellerCash(fd: FormData) {
  const orderId = txt(fd, "orderId");
  const salonId = txt(fd, "salonId");
  const gate = await partIAmAllowedToMove(orderId, salonId);
  if (!gate) return;
  const { part, user } = gate;
  if (part.order.paymentMethod !== "COD" || part.codCollectedAt) return;
  const amount = part.subtotal - part.commission;

  const at = new Date();
  await db.$transaction(async (tx) => {
    await tx.orderSeller.update({ where: { id: part.id }, data: { codCollectedAt: at } });
    // the marker is the moment, and the ledger keeps the pound
    await writeLedger(tx, [
      {
        salonId,
        kind: "COD_COLLECTED",
        amount,
        orderId,
        description: `كاش متحصّل · طلب ${part.order.number}`,
        occurredAt: at,
      },
    ]);
    await logEvent(tx, orderId, "COD_COLLECTED", "SELLER", { actorId: user.id, salonId, note: String(amount) });
  });
  revalidatePath("/owner/orders");
  revalidatePath("/admin/orders");
  revalidatePath(`/order/${orderId}`);
}

// ---------- the platform's part ----------

/** the admin saw the transfer land: the order is paid, and the sellers can accept it */
export async function confirmInstapayPayment(fd: FormData) {
  const user = await me();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");
  const orderId = txt(fd, "orderId");
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || order.status !== "AWAITING_PAYMENT") return;

  await db.$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data: { status: "PAID", paidAt: new Date(), paymentDueAt: null } });
    await logEvent(tx, orderId, "PAYMENT_CONFIRMED", "ADMIN", { actorId: user.id });
    await syncOrderStatus(tx, orderId);
  });
  await notify(order.customerId, "ORDER_PAID", {
    number: order.number,
    amount: order.total,
    address: order.address,
    addressEn: order.addressEn,
  });
  revalidatePath("/admin/orders");
  revalidatePath("/owner/orders");
  revalidatePath("/orders");
  revalidatePath(`/order/${orderId}`);
}

/** the platform ends an order it cannot fulfil, with a reason the customer can read */
export async function cancelOrderByAdmin(fd: FormData) {
  const user = await me();
  if (!user || user.role !== "SUPER_ADMIN") redirect("/welcome");
  const orderId = txt(fd, "orderId");
  const reason = txt(fd, "reason") || "قرار من المنصة";
  const order = await db.order.findUnique({ where: { id: orderId }, include: { sellers: true, items: true } });
  if (!order || order.status === "CANCELLED" || order.status === "DELIVERED" || order.status === "EXPIRED") return;

  await db.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelledBy: "ADMIN", cancelReason: reason, paymentDueAt: null },
    });
    await tx.orderSeller.updateMany({ where: { orderId }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason } });
    await restoreStock(tx, orderId);
    await reverseOrderMoney(tx, orderId, `إلغاء من المنصة · ${order.number}`);
    await logEvent(tx, orderId, "CANCELLED_ADMIN", "ADMIN", { actorId: user.id, note: reason });
  });
  await notify(order.customerId, "ORDER_CANCELLED_BY_TOUCH", { number: order.number, reason });
  for (const s of order.sellers) {
    await notifySalonOwner(s.salonId, "ORDER_CANCELLED", { number: order.number, reason, customer: "" });
  }
  revalidatePath("/admin/orders");
  revalidatePath("/owner/orders");
  revalidatePath("/orders");
  revalidatePath(`/order/${orderId}`);
}

// ---------- the customer's part ----------

/** she can stop the order herself until it leaves the seller's hands; the units go back */
export async function cancelOrderByCustomer(fd: FormData) {
  const user = await me();
  if (!user) redirect("/welcome");
  const orderId = txt(fd, "orderId");
  const reason = txt(fd, "reason") || "من غير سبب";
  const order = await db.order.findUnique({ where: { id: orderId }, include: { sellers: true } });
  if (!order || order.customerId !== user.id) return;
  if (!CUSTOMER_CANCELABLE.includes(order.status)) return;

  await db.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelledBy: "CUSTOMER", cancelReason: reason, paymentDueAt: null },
    });
    await tx.orderSeller.updateMany({ where: { orderId }, data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason } });
    await restoreStock(tx, orderId);
    await reverseOrderMoney(tx, orderId, `إلغاء من العميلة · ${order.number}`);
    await logEvent(tx, orderId, "CANCELLED_CUSTOMER", "CUSTOMER", { actorId: user.id, note: reason });
  });
  for (const s of order.sellers) {
    await notifySalonOwner(s.salonId, "ORDER_CANCELLED", { number: order.number, reason, customer: user.name });
  }
  revalidatePath("/orders");
  revalidatePath("/owner/orders");
  revalidatePath("/admin/orders");
  revalidatePath(`/order/${orderId}`);
}

/**
 * An InstaPay order nobody paid inside the salon's limit closes itself: the stock goes
 * back, both sides are told, and the order stops sitting in "waiting for payment" for
 * ever. Called by the same clock that sends the reminders.
 */
export async function expireUnpaidOrders(): Promise<number> {
  const due = await db.order.findMany({
    where: { status: "AWAITING_PAYMENT", paymentDueAt: { lte: new Date() } },
    select: { id: true, number: true, customerId: true, sellers: { select: { salonId: true } } },
    take: 50,
  });
  let closed = 0;
  for (const order of due) {
    try {
      await db.$transaction(async (tx) => {
        // the guard is in the update: two clocks firing together close it once
        const moved = await tx.order.updateMany({
          where: { id: order.id, status: "AWAITING_PAYMENT" },
          data: {
            status: "EXPIRED",
            cancelledAt: new Date(),
            cancelledBy: "SYSTEM",
            cancelReason: "انتهت مدة الدفع",
            paymentDueAt: null,
          },
        });
        if (moved.count !== 1) return;
        await tx.orderSeller.updateMany({ where: { orderId: order.id }, data: { status: "EXPIRED" as never } });
        await restoreStock(tx, order.id);
        await reverseOrderMoney(tx, order.id, `انتهت مدة الدفع · ${order.number}`);
        await logEvent(tx, order.id, "EXPIRED", "SYSTEM");
      });
      closed += 1;
      await notify(order.customerId, "ORDER_EXPIRED", { number: order.number });
      for (const s of order.sellers) {
        await notifySalonOwner(s.salonId, "ORDER_CANCELLED", { number: order.number, reason: "انتهت مدة الدفع", customer: "" });
      }
    } catch (e) {
      console.error("[expireUnpaidOrders]", order.number, e instanceof Error ? e.message : e);
    }
  }
  return closed;
}

// ---------- products ----------

/** seller side: the product form (super admin anywhere, a salon owner only their own) */
export async function saveProduct(_prev: ShopState, fd: FormData): Promise<ShopState> {
  const user = await me();
  if (!user) redirect("/welcome");
  const isAdmin = user.role === "SUPER_ADMIN";
  const ownerSalon = user.role === "SALON_OWNER" ? await db.salon.findFirst({ where: { ownerId: user.id } }) : null;
  if (!isAdmin && !ownerSalon) redirect("/welcome");

  const id = txt(fd, "id");
  const name = txt(fd, "name");
  const nameEn = txt(fd, "nameEn");
  const description = txt(fd, "description");
  const descriptionEn = txt(fd, "descriptionEn");
  const price = int(fd, "price");
  const stock = int(fd, "stock");
  const category = txt(fd, "category");
  const image = txt(fd, "image");
  const isActive = txt(fd, "isActive") !== "0";
  const salonId = isAdmin ? txt(fd, "salonId") || null : ownerSalon!.id;

  const errors: Record<string, string> = {};
  if (name.length < 2) errors.name = "اكتبي اسم المنتج.";
  if (!Number.isFinite(price) || price <= 0) errors.price = "السعر لازم يكون أكبر من صفر.";
  if (!Number.isFinite(stock) || stock < 0) errors.stock = "المخزون مينفعش يكون بالسالب.";
  if (!PRODUCT_CATEGORIES.includes(category as ProductCategoryName)) errors.category = "اختاري التصنيف.";
  // a product always carries a photo: an upload from the phone, or one of the presets
  if (!image) errors.image = "لازم صورة للمنتج — ارفعيها من معرض الموبايل أو الكاميرا.";
  if (description.length < 10) errors.description = "اكتبي وصف قصير للمنتج (10 حروف على الأقل).";
  if (Object.keys(errors).length) return { errors };

  const data = {
    name, nameEn: nameEn || null, description, descriptionEn: descriptionEn || null,
    price: egp(price), stock, category: category as ProductCategoryName,
    image, isActive, salonId,
  };
  if (id) {
    const existing = await db.product.findUnique({ where: { id } });
    if (!existing) return { errors: { name: "المنتج مش موجود." } };
    if (!isAdmin && existing.salonId !== ownerSalon!.id) return { errors: { name: "المنتج ده مش بتاعك." } };
    await db.product.update({ where: { id }, data });
  } else {
    await db.product.create({ data });
  }
  // a product saved at or below the limit is called out once, the same as after an order
  if (data.salonId && stock <= (await db.salon.findUnique({ where: { id: data.salonId }, select: { lowStockAt: true } }))!.lowStockAt) {
    await notifySalonOwner(data.salonId, "STOCK_LOW", {
      product: name,
      productEn: nameEn || null,
      left: stock,
      dedupeKey: `stock:${id || name}:${new Date().toISOString().slice(0, 10)}`,
    });
  }
  revalidatePath("/shop");
  revalidatePath("/owner/products");
  revalidatePath("/admin/products");
  return { ok: true };
}

export async function deleteProduct(id: string) {
  const user = await me();
  if (!user) redirect("/welcome");
  const product = await db.product.findUnique({ where: { id }, include: { _count: { select: { orderItems: true } } } });
  if (!product) return;
  const isAdmin = user.role === "SUPER_ADMIN";
  const owns = user.role === "SALON_OWNER" && (await db.salon.findFirst({ where: { ownerId: user.id, id: product.salonId ?? "" } }));
  if (!isAdmin && !owns) return;
  // an ordered product is hidden, never deleted, so old orders keep their line
  if (product._count.orderItems > 0) await db.product.update({ where: { id }, data: { isActive: false } });
  else await db.product.delete({ where: { id } });
  revalidatePath("/shop");
  revalidatePath("/owner/products");
  revalidatePath("/admin/products");
}
