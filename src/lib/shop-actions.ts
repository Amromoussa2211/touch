"use server";

/**
 * Shop: browse products, keep a cart, place a cash-on-delivery order, and let the
 * seller move the order along. Every price is an integer of piasters and every
 * order line copies the name and price it was bought at, so history stays true
 * even after a product is edited or deleted.
 */

import { revalidatePath } from "./revalidate";
import { redirect } from "next/navigation";
import { db } from "./db";
import { currentUser } from "./session";
import { notify } from "./notifications";
import { egp } from "./money";
import {
  DELIVERY_FEE,
  MAX_QTY_PER_PRODUCT,
  ORDER_STATUS_LABEL,
  nextOrderStatuses,
  PRODUCT_CATEGORIES,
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

  const sellerIds = new Set(items.map((i) => i.product.salonId ?? null));
  const salonId = sellerIds.size === 1 ? items[0].product.salonId ?? null : null;

  const order = await db.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        number: orderNumber(), customerId: user.id, salonId, fulfillment,
        // an InstaPay order is not confirmed and is not paid: it waits for the admin
        // to see the transfer land, and only then does it move to PAID
        status: payment === "INSTAPAY" ? "AWAITING_PAYMENT" : "PENDING",
        paymentMethod: payment,
        subtotal, deliveryFee, total: subtotal + deliveryFee,
        address: fulfillment === "DELIVERY" ? address : null,
        addressNote: addressNote || null, note: note || null, phone,
        items: { create: items.map((i) => ({ productId: i.productId, name: i.product.name, price: i.product.price, qty: i.qty })) },
      },
    });
    for (const i of items) {
      await tx.product.update({ where: { id: i.productId }, data: { stock: { decrement: i.qty } } });
    }
    await tx.cartItem.deleteMany({ where: { cartId: cart!.id } });
    return created;
  });

  revalidatePath("/orders");
  revalidatePath("/cart");
  revalidatePath("/shop");
  revalidatePath("/owner/orders");
  revalidatePath("/admin/orders");
  redirect(`/orders?new=${order.number}`);
}

/** seller side: super admin can move any order, a salon owner only their own */
export async function setOrderStatus(orderId: string, status: string) {
  const user = await me();
  if (!user) redirect("/welcome");
  if (!ORDER_STATUS_LABEL[status]) return;
  const order = await db.order.findUnique({ where: { id: orderId }, include: { salon: true } });
  if (!order) return;
  const isAdmin = user.role === "SUPER_ADMIN";
  const ownsSalon = user.role === "SALON_OWNER" && order.salon?.ownerId === user.id;
  if (!isAdmin && !ownsSalon) return;
  // only a step the ladder allows, so an order can never jump from awaiting payment to shipped
  if (!nextOrderStatuses(order.status, order.paymentMethod).includes(status)) return;
  // an InstaPay transfer is confirmed by the platform alone: the money reaches its own
  // link, so the salon cannot mark its own order paid
  if (status === "PAID" && !isAdmin) return;

  await db.order.update({
    where: { id: orderId },
    data: { status: status as never, ...(status === "PAID" ? { paidAt: new Date() } : {}) },
  });

  // the customer hears about the steps she cannot see on her own screen
  const data = { number: order.number, amount: order.total, address: order.address, addressEn: order.addressEn };
  if (status === "PAID") await notify(order.customerId, "ORDER_PAID", data);
  else if (status === "SHIPPED") await notify(order.customerId, "ORDER_SHIPPED", data);
  else if (status === "DELIVERED") await notify(order.customerId, "ORDER_DELIVERED", data);

  revalidatePath("/owner/orders");
  revalidatePath("/admin/orders");
  revalidatePath("/orders");
}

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
