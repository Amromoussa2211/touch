import { db } from "./db";
import { clock, clockIn, longDate, longDateIn, prettyPhone } from "./format";
import { formatEGPIn } from "./money";
import { queuePush } from "./push";

/**
 * One notification is one thing that happened to one person. It is written by the
 * action that made it happen (a confirm, a cancel, a review, an approval), never by
 * a scan, and never for the person who did the thing herself.
 *
 * The text is snapshotted in both languages at that moment: a salon that renames
 * itself later does not rewrite history in someone's list.
 */

export type NotificationKind =
  // customer
  | "BOOKING_CONFIRMED"
  | "BOOKING_DECLINED"
  | "BOOKING_REMINDER_24"
  | "BOOKING_REMINDER_1"
  | "BOOKING_MANUAL"
  | "OFFER_FROM_FAVORITE"
  // salon owner
  | "BOOKING_REQUEST"
  | "BOOKING_CANCELLED"
  | "BOOKING_RESCHEDULED"
  | "BOOKING_CANCELLED_BY_SALON"
  | "BOOKING_EXPIRED"
  | "BOOKING_REQUEST_EXPIRED"
  | "REVIEW_RECEIVED"
  | "STYLIST_JOINED"
  | "INVOICE_PAID"
  | "STYLIST_APPROVED"
  | "STYLIST_REJECTED"
  // platform admin
  | "STYLIST_APPLICATION"
  | "SALON_REQUEST"
  | "COMMISSION_EARNED"
  // shop orders, to the customer
  | "ORDER_PAID"
  | "ORDER_SHIPPED"
  | "ORDER_DELIVERED"
  | "ORDER_ACCEPTED"
  // Touch sells from its own shop: nobody accepts those, the platform starts preparing them
  | "ORDER_PLATFORM_STARTED"
  | "ORDER_DECLINED"
  | "ORDER_CANCELLED_BY_TOUCH"
  | "ORDER_EXPIRED"
  // shop orders, to the seller
  | "ORDER_PLACED"
  | "ORDER_CANCELLED"
  | "STOCK_LOW"
  // shop orders, to the platform
  | "ORDER_PAYMENT_WAITING"
  // money, to the salon
  | "TRANSFER_RECORDED"
  | "SUBSCRIPTION_RENEWS_SOON"
  // moderation and loyalty
  | "REVIEW_HIDDEN"
  | "IMAGE_HIDDEN"
  | "PHOTO_APPROVED"
  | "PHOTO_REJECTED"
  | "LOYALTY_STAMP"
  | "LOYALTY_REWARD"
  // the account itself
  | "PHONE_CHANGED"
  | "PHONE_CHANGE_REJECTED"
  // the platform, about accounts
  | "ACCOUNT_DELETED"
  | "PHONE_CHANGE_REQUEST";

export type NotificationIcon =
  | "calendar"
  | "clock"
  | "star"
  | "users"
  | "store"
  | "cash"
  | "receipt"
  | "check"
  | "close"
  | "bell"
  | "user";

type Copy = { title: string; titleEn: string; body: string; bodyEn: string; href: string | null; icon: NotificationIcon };

type Data = Record<string, any>;

const tzOf = (d: Data): string => (typeof d.tz === "string" && d.tz ? d.tz : "Africa/Cairo");

/** "الجمعة 11 ديسمبر الساعة 7:30 م" — the appointment as the salon's own clock reads it */
function whenAr(d: Data): string {
  const at = d.startsAt instanceof Date ? d.startsAt : null;
  if (!at) return "";
  return `${longDate(at, tzOf(d))} الساعة ${clock(at, tzOf(d)).replace(/[\u2066\u2069]/g, "")}`;
}

function whenEn(d: Data): string {
  const at = d.startsAt instanceof Date ? d.startsAt : null;
  if (!at) return "";
  return `${longDateIn(at, "en", tzOf(d))} at ${clockIn(at, "en", tzOf(d))}`;
}

function timeAr(d: Data): string {
  const at = d.startsAt instanceof Date ? d.startsAt : null;
  return at ? clock(at, tzOf(d)).replace(/[\u2066\u2069]/g, "") : "";
}

function timeEn(d: Data): string {
  const at = d.startsAt instanceof Date ? d.startsAt : null;
  return at ? clockIn(at, "en", tzOf(d)) : "";
}

const money = (piasters: number) => ({ ar: formatEGPIn(piasters, "ar"), en: formatEGPIn(piasters, "en") });

/** the words for each kind, in both languages */
export function notificationCopy(kind: NotificationKind, d: Data): Copy {
  const customer = String(d.customer ?? "");
  const salon = String(d.salon ?? "");
  const service = String(d.service ?? "");
  const wa = whenAr(d);
  const we = whenEn(d);
  const ta = timeAr(d);
  const te = timeEn(d);

  switch (kind) {
    case "BOOKING_CONFIRMED":
      return {
        title: "ميعادك اتأكد",
        titleEn: "Your appointment is confirmed",
        body: `${salon} أكّدت ميعادك: ${service} · ${wa}.`,
        bodyEn: `${salon} confirmed ${service} · ${we}.`,
        href: d.bookingId ? `/booking/${d.bookingId}` : "/bookings",
        icon: "check",
      };

    case "BOOKING_DECLINED":
      return {
        title: "الصالون مش هينفع في الميعاد ده",
        titleEn: "The salon cannot take that time",
        body: `${salon} اعتذرت عن ${service} · ${wa}. جرّبي ميعاد تاني قريب.`,
        bodyEn: `${salon} could not take ${service} · ${we}. Try another time nearby.`,
        href: d.bookingId ? `/booking/${d.bookingId}` : "/bookings",
        icon: "close",
      };

    case "BOOKING_MANUAL":
      return {
        title: "الصالون سجللك حجز",
        titleEn: "The salon booked you in",
        body: `${salon} سجلتلك ${service} · ${wa}. هتلاقيه في حجوزاتك، ولو مش مناسب كلميهم.`,
        bodyEn: `${salon} booked ${service} for you · ${we}. You will find it in your bookings — call them if it does not suit you.`,
        href: d.bookingId ? `/booking/${d.bookingId}` : "/bookings",
        icon: "calendar",
      };

    case "BOOKING_REMINDER_24":
      return {
        title: "فاضل يوم على ميعادك",
        titleEn: "Your appointment is coming up",
        body: `ميعادك في ${salon}: ${service} · ${wa}.`,
        bodyEn: `${service} at ${salon} · ${we}.`,
        href: d.bookingId ? `/booking/${d.bookingId}` : "/bookings",
        icon: "clock",
      };

    case "BOOKING_REMINDER_1":
      return {
        title: "ميعادك قرب",
        titleEn: "Your appointment is coming up",
        body: `${salon} مستنياك ${wa} لـ${service}.`,
        bodyEn: `${salon} expects you ${we} for ${service}.`,
        href: d.bookingId ? `/booking/${d.bookingId}` : "/bookings",
        icon: "clock",
      };

    case "OFFER_FROM_FAVORITE":
      return {
        title: `عرض جديد من ${salon}`,
        titleEn: `New offer from ${salon}`,
        body: `${d.offer ?? ""}${d.subtitle ? ` — ${d.subtitle}` : ""}`,
        bodyEn: `${d.offerEn ?? d.offer ?? ""}${d.subtitleEn ? ` — ${d.subtitleEn}` : ""}`,
        href: d.slug ? `/salon/${d.slug}` : "/favorites",
        icon: "store",
      };

    case "BOOKING_REQUEST":
      return {
        title: "طلب حجز جديد",
        titleEn: "New booking request",
        body: `${customer} طلبت ${service} · ${wa}. افتحي الطلب عشان تردي.`,
        bodyEn: `${customer} asked for ${service} · ${we}. Open it to answer.`,
        href: "/owner",
        icon: "calendar",
      };

    case "BOOKING_CANCELLED":
      return {
        title: "العميلة لغت الحجز",
        titleEn: "A customer cancelled",
        body: `${customer} لغت ${service} · ${wa}. الميعاد بقى فاضي.`,
        bodyEn: `${customer} cancelled ${service} · ${we}. The slot is free again.`,
        href: "/owner",
        icon: "calendar",
      };

    case "BOOKING_RESCHEDULED":
      return {
        title: "العميلة غيّرت ميعادها",
        titleEn: "A customer moved her appointment",
        body: `${customer} نقلت ${service} من ${whenAr({ startsAt: d.wasAt, tz: d.tz })} إلى ${wa}.`,
        bodyEn: `${customer} moved ${service} from ${whenEn({ startsAt: d.wasAt, tz: d.tz })} to ${we}.`,
        href: "/owner",
        icon: "calendar",
      };

    case "BOOKING_CANCELLED_BY_SALON":
      return {
        title: "الصالون اعتذر عن ميعادك",
        titleEn: "The salon cancelled your appointment",
        body: `${salon} اعتذرت عن ${service} · ${wa}${d.reason ? `. السبب: ${d.reason}` : ""}. جرّبي ميعاد تاني قريب.`,
        bodyEn: `${salon} cancelled ${service} · ${we}${d.reasonEn ? `. Reason: ${d.reasonEn}` : ""}. Try another time nearby.`,
        href: d.bookingId ? `/booking/${d.bookingId}` : "/bookings",
        icon: "close",
      };

    case "BOOKING_EXPIRED":
      return {
        title: "طلب حجزك انتهت مدته",
        titleEn: "Your booking request expired",
        body: `${salon} مردتش على طلب ${service} · ${wa} في الوقت، فالطلب اتقفل. جرّبي ميعاد تاني أو صالون تاني.`,
        bodyEn: `${salon} did not answer the request for ${service} · ${we} in time, so it closed. Try another time or another salon.`,
        href: "/bookings",
        icon: "clock",
      };

    case "BOOKING_REQUEST_EXPIRED":
      return {
        title: "طلب حجز فات وقته",
        titleEn: "A booking request expired",
        body: `${customer} طلبت ${service} · ${wa} ومحدش رد في الوقت، فالطلب اتقفل والميعاد اتفضى.`,
        bodyEn: `${customer} asked for ${service} · ${we}, nobody answered in time, so the request closed and the slot freed.`,
        href: "/owner",
        icon: "clock",
      };

    case "REVIEW_RECEIVED":
      return {
        title: "تقييم جديد",
        titleEn: "New review",
        body: `${customer} قيّمتك ${d.rating} من ٥${d.snippet ? `: «${d.snippet}»` : "."}`,
        bodyEn: `${customer} rated you ${d.rating} out of 5${d.snippetEn ? `: “${d.snippetEn}”` : "."}`,
        href: d.customerId ? `/owner/customers/${d.customerId}` : "/owner",
        icon: "star",
      };

    case "STYLIST_JOINED":
      return {
        title: "كوافيرة جديدة في فريقك",
        titleEn: "A stylist joined your team",
        body: `${d.name}${d.title ? ` (${d.title})` : ""} بقت ضمن فريق ${salon}.`,
        bodyEn: `${d.nameEn || d.name}${d.titleEn ? ` (${d.titleEn})` : ""} joined the team at ${d.salonEn || salon}.`,
        href: "/owner/card",
        icon: "users",
      };

    case "INVOICE_PAID":
      return {
        title: "اتسجل دفع اشتراكك",
        titleEn: "Your subscription payment is recorded",
        body: `فاتورة ${d.period} (${money(Number(d.amount ?? 0)).ar}) اتسجلت مدفوعة.`,
        bodyEn: `Invoice ${d.period} (${money(Number(d.amount ?? 0)).en}) is recorded as paid.`,
        href: "/owner/subscription",
        icon: "receipt",
      };

    case "STYLIST_APPROVED":
      return {
        title: "صفحتك اتعمدت",
        titleEn: "Your page is approved",
        body: "صفحتك بقت ظاهرة في البحث، ولوحة التحكم اتفتحت.",
        bodyEn: "Your page is live in search and your dashboard is open.",
        href: "/owner",
        icon: "check",
      };

    case "STYLIST_REJECTED":
      return {
        title: "محتاجين تعديل في صفحتك",
        titleEn: "Your page needs a change",
        body: `السبب: ${d.reason ?? ""}. عدّلي وابعتيه تاني.`,
        bodyEn: `Reason: ${d.reason ?? ""}. Fix it and send it again.`,
        href: "/join/stylist/status",
        icon: "close",
      };

    case "STYLIST_APPLICATION":
      return {
        title: "كوافيرة مستقلة بتطلب موافقة",
        titleEn: "A freelance stylist is waiting for approval",
        body: `${d.name} من ${d.district} بعتت ملفها للمراجعة.`,
        bodyEn: `${d.nameEn || d.name} from ${d.districtEn || d.district} sent her profile for review.`,
        href: "/admin/requests",
        icon: "user",
      };

    case "SALON_REQUEST":
      return {
        title: "طلب انضمام صالون",
        titleEn: "A salon asked to join",
        body: `${d.name} في ${d.district} بيطلب ينضم للمنصة.`,
        bodyEn: `${d.nameEn || d.name} in ${d.districtEn || d.district} asked to join the platform.`,
        href: "/admin/requests",
        icon: "store",
      };

    case "COMMISSION_EARNED":
      return {
        title: "عمولة جديدة على المنصة",
        titleEn: "New platform commission",
        body: `${salon} سجّلت دفعة كارت — العمولة ${money(Number(d.amount ?? 0)).ar}.`,
        bodyEn: `${d.salonEn || salon} recorded a card payment — commission ${money(Number(d.amount ?? 0)).en}.`,
        href: "/admin/commissions",
        icon: "cash",
      };

    case "ORDER_PAID":
      return {
        title: "تحويلك وصل — طلبك اتأكد",
        titleEn: "Your transfer arrived — order confirmed",
        body: `طلب ${d.number ?? ""} (${money(Number(d.amount ?? 0)).ar}) اتأكد دفعه، وهنشحنه على ${d.address || "العنوان اللي كتبتيه"}.`,
        bodyEn: `Order ${d.number ?? ""} (${money(Number(d.amount ?? 0)).en}) is marked paid, and it ships to ${d.addressEn || d.address || "your address"}.`,
        href: "/orders",
        icon: "check",
      };

    case "ORDER_SHIPPED":
      return {
        title: "طلبك في الطريق",
        titleEn: "Your order is on its way",
        body: `طلب ${d.number ?? ""} اتشحن على ${d.address || "عنوانك"}.`,
        bodyEn: `Order ${d.number ?? ""} shipped to ${d.addressEn || d.address || "your address"}.`,
        href: "/orders",
        icon: "store",
      };

    case "ORDER_DELIVERED":
      return {
        title: "طلبك وصل",
        titleEn: "Your order arrived",
        body: `طلب ${d.number ?? ""} اتسلّم. شكراً ليكي 🤍`,
        bodyEn: `Order ${d.number ?? ""} was delivered. Thank you 🤍`,
        href: "/orders",
        icon: "check",
      };

    // ---------- the shop, seller side and platform side ----------

    case "ORDER_PLACED":
      return {
        title: "طلب جديد عليكي",
        titleEn: "You have a new order",
        body: `طلب ${d.number ?? ""} فيه ${money(Number(d.amount ?? 0)).ar} من منتجاتك. افتحيه واقبليه أو اعتذري.`,
        bodyEn: `Order ${d.number ?? ""} carries ${money(Number(d.amount ?? 0)).en} of your products. Open it to accept or decline.`,
        href: "/owner/orders",
        icon: "store",
      };

    case "ORDER_PAYMENT_WAITING":
      return {
        title: "تحويل إنستا باي مستني تأكيد",
        titleEn: "An InstaPay transfer is waiting",
        body: `طلب ${d.number ?? ""} بـ ${money(Number(d.amount ?? 0)).ar} مستني تتأكد إن التحويل وصل.`,
        bodyEn: `Order ${d.number ?? ""} for ${money(Number(d.amount ?? 0)).en} is waiting for you to confirm the transfer landed.`,
        href: "/admin/orders?status=AWAITING_PAYMENT",
        icon: "cash",
      };

    case "ORDER_PLATFORM_STARTED":
      return {
        title: "طلبك بقى قيد التجهيز",
        titleEn: "Your order is being prepared",
        body: `Touch بدأت تجهز طلب ${d.number ?? ""} من متجرها، وهنبلغك أول ما يتشحن.`,
        bodyEn: `Touch started preparing order ${d.number ?? ""} from its own shop, and will tell you as soon as it ships.`,
        href: "/orders",
        icon: "store",
      };

    case "ORDER_ACCEPTED":
      return {
        title: "الصالون قبل طلبك",
        titleEn: "The seller accepted your order",
        body: `${salon} قبلت طلب ${d.number ?? ""} وهتبدأ تجهزه.`,
        bodyEn: `${d.salonEn || salon} accepted order ${d.number ?? ""} and is preparing it.`,
        href: "/orders",
        icon: "check",
      };

    case "ORDER_DECLINED":
      return {
        title: "الصالون اعتذر عن طلبك",
        titleEn: "The seller declined your order",
        body: `${salon} اعتذرت عن طلب ${d.number ?? ""}${d.reason ? ` — السبب: ${d.reason}` : ""}. مش هيتحسب عليكي أي مبلغ.`,
        bodyEn: `${d.salonEn || salon} declined order ${d.number ?? ""}${d.reason ? ` — reason: ${d.reason}` : ""}. Nothing is charged to you.`,
        href: "/orders",
        icon: "close",
      };

    case "ORDER_CANCELLED":
      return {
        title: "العميلة لغت طلبها",
        titleEn: "The customer cancelled her order",
        body: `طلب ${d.number ?? ""} اتلغى بناءً على طلب ${customer || "العميلة"}${d.reason ? ` — السبب: ${d.reason}` : ""}. الكميات رجعت للمخزون.`,
        bodyEn: `Order ${d.number ?? ""} was cancelled by ${customer || "the customer"}${d.reason ? ` — reason: ${d.reason}` : ""}. The units are back in stock.`,
        href: "/owner/orders",
        icon: "close",
      };

    case "ORDER_CANCELLED_BY_TOUCH":
      return {
        title: "طلبك اتلغى",
        titleEn: "Your order was cancelled",
        body: `طلب ${d.number ?? ""} اتلغى من المنصة${d.reason ? ` — السبب: ${d.reason}` : ""}. مش هيتحسب عليكي أي مبلغ.`,
        bodyEn: `Order ${d.number ?? ""} was cancelled by Touch${d.reason ? ` — reason: ${d.reason}` : ""}. Nothing is charged to you.`,
        href: "/orders",
        icon: "close",
      };

    case "ORDER_EXPIRED":
      return {
        title: "طلبك اتقفل — مفيش تحويل",
        titleEn: "Your order closed — no transfer",
        body: `طلب ${d.number ?? ""} مستني تحويل إنستا باي ووصل لآخر مدة، فاتقفل والكميات رجعت. لو لسه عايزاه اعملي طلب جديد.`,
        bodyEn: `Order ${d.number ?? ""} waited for an InstaPay transfer until its limit, so it closed and the units went back. Place a new order if you still want it.`,
        href: "/orders",
        icon: "clock",
      };

    case "TRANSFER_RECORDED":
      return {
        title: "تحويل وصلك من Touch",
        titleEn: "A transfer arrived from Touch",
        body: `اتسجل تحويل ${money(Number(d.amount ?? 0)).ar} عن شهر ${d.period ?? ""}${d.method ? ` — ${d.method}` : ""}${d.reference ? ` · ${d.reference}` : ""}. الإيصال في كشف حسابك.`,
        bodyEn: `A transfer of ${money(Number(d.amount ?? 0)).en} for ${d.period ?? ""} was recorded${d.method ? ` — ${d.method}` : ""}${d.reference ? ` · ${d.reference}` : ""}. The receipt is on your statement.`,
        href: "/owner/statement",
        icon: "cash",
      };

    case "SUBSCRIPTION_RENEWS_SOON":
      return {
        title: "اشتراكك بيتجدد قريب",
        titleEn: "Your subscription renews soon",
        body: `${d.plan ?? "باقة النمو"} هتتجدد يوم ${d.renewsOn ?? ""} بـ ${money(Number(d.amount ?? 0)).ar}. لو مش عايزة تكمل، كلمينا قبل الميعاد.`,
        bodyEn: `Your ${d.planEn ?? d.plan ?? "Growth"} plan renews on ${d.renewsOnEn ?? d.renewsOn ?? ""} for ${money(Number(d.amount ?? 0)).en}. If you do not want to continue, tell us before then.`,
        href: "/owner/subscription",
        icon: "calendar",
      };

    case "REVIEW_HIDDEN":
      return {
        title: "تقييمك اتخفى",
        titleEn: "Your review was hidden",
        body: `تقييمك على ${salon} اتخفى — السبب: ${d.reason ?? ""}. التقييم لسه محفوظ، وتقدري تكلمي الدعم لو مش متفق.`,
        bodyEn: `Your review of ${d.salonEn || salon} was hidden — reason: ${d.reason ?? ""}. The review is still on file; contact support if you disagree.`,
        href: "/reviews",
        icon: "star",
      };

    case "IMAGE_HIDDEN":
      return {
        title: "صورة اتخفت من صفحتك",
        titleEn: "An image was hidden from your page",
        body: `صورة${d.product ? ` منتج «${d.product}»` : ""} على ${salon} اتخفت — السبب: ${d.reason ?? ""}. ارفعي صورة تانية أو كلمي الدعم.`,
        bodyEn: `An image${d.product ? ` of “${d.product}”` : ""} on ${d.salonEn || salon} was hidden — reason: ${d.reason ?? ""}. Upload another one or contact support.`,
        href: "/owner/card",
        icon: "store",
      };

    case "PHOTO_APPROVED":
      return {
        title: "صورتك اتنشرت",
        titleEn: "Your photo is live",
        body: `صورة${d.product ? ` منتج «${d.product}»` : ""} على ${salon} اتوافق عليها وظهرت للعملاء.`,
        bodyEn: `A photo${d.product ? ` of “${d.product}”` : ""} on ${d.salonEn || salon} was approved and is showing to customers.`,
        href: d.product ? "/owner/products" : "/owner/card",
        icon: "store",
      };

    case "PHOTO_REJECTED":
      return {
        title: "صورة اترفضت — السبب مكتوب",
        titleEn: "A photo was turned down — here is why",
        body: `صورة${d.product ? ` منتج «${d.product}»` : ""} على ${salon} ما اتنشرتش — السبب: ${d.reason ?? ""}. ارفعي صورة تانية في أي وقت.`,
        bodyEn: `A photo${d.product ? ` of “${d.product}”` : ""} on ${d.salonEn || salon} was not published — reason: ${d.reason ?? ""}. You can upload another one any time.`,
        href: d.product ? "/owner/products" : "/owner/card",
        icon: "store",
      };

    case "LOYALTY_STAMP":
      return {
        title: "ختم جديد على كارتك",
        titleEn: "A new stamp on your card",
        body: `${salon}: بقى عندك ${d.stamps ?? 0} من ${d.total ?? 0} أختام. فاضل ${d.left ?? 0} وتاخدي خدمة مجانية.`,
        bodyEn: `${d.salonEn || salon}: you have ${d.stamps ?? 0} of ${d.total ?? 0} stamps. ${d.left ?? 0} to go for a free service.`,
        href: "/account",
        icon: "star",
      };

    case "LOYALTY_REWARD":
      return {
        title: "بطاقتك كملت — خدمة مجانية",
        titleEn: "Your card is full — a free service",
        body: `${salon}: كارتك بقى ${d.stamps ?? 0} من ${d.total ?? 0}. الخدمة المجانية مستنياك في زيارتك الجاية.`,
        bodyEn: `${d.salonEn || salon}: your card reached ${d.stamps ?? 0} of ${d.total ?? 0}. Your free service is waiting on your next visit.`,
        href: "/account",
        icon: "star",
      };

    case "PHONE_CHANGED":
      return {
        title: "رقم موبايلك اتغير",
        titleEn: "Your mobile number changed",
        body: `بقى ${prettyPhone(String(d.phone ?? ""))} — ادخلي بيه من المرة الجاية. حجوزاتك وفلوسك زي ما هي.`,
        bodyEn: `It is now ${d.phone ?? ""}. Sign in with it next time; your bookings and money are untouched.`,
        href: "/account",
        icon: "user",
      };

    case "PHONE_CHANGE_REJECTED":
      return {
        title: "طلب تغيير الرقم ماتوافقش عليه",
        titleEn: "Your number change was not approved",
        body: `الرقم فضل زي ما هو${d.note ? ` — ${d.note}` : ""}. لو محتاجة تغيّره كلمي الدعم.`,
        bodyEn: `Your number is unchanged${d.note ? ` — ${d.note}` : ""}. Contact support if you still need to change it.`,
        href: "/account",
        icon: "user",
      };

    case "ACCOUNT_DELETED":
      return {
        title: "حساب اتحذف",
        titleEn: "An account was deleted",
        body: `${d.name ?? ""} (${prettyPhone(String(d.phone ?? ""))}) حذف حسابه بنفسه${d.reason ? ` — السبب: ${d.reason}` : ""}. الحجوزات والفلوس باقية في السجلات.`,
        bodyEn: `${d.name ?? ""} (${d.phone ?? ""}) deleted their account${d.reason ? ` — reason: ${d.reason}` : ""}. The bookings and the money stay in the records.`,
        href: "/admin/users",
        icon: "user",
      };

    case "PHONE_CHANGE_REQUEST":
      return {
        title: "طلب تغيير رقم موبايل",
        titleEn: "A mobile number change request",
        body: `${d.name ?? ""} عايزة تغيّر رقمها من ${prettyPhone(String(d.phone ?? ""))} لـ ${prettyPhone(String(d.newPhone ?? ""))}.`,
        bodyEn: `${d.name ?? ""} wants to change the number from ${d.phone ?? ""} to ${d.newPhone ?? ""}.`,
        href: "/admin/users",
        icon: "user",
      };

    case "STOCK_LOW":
      return {
        title: "منتج قرب يخلص",
        titleEn: "A product is running out",
        body: `«${d.product ?? ""}» فاضل منه ${d.left ?? 0} بس في المخزون.`,
        bodyEn: `“${d.productEn || d.product || ""}” has only ${d.left ?? 0} left in stock.`,
        href: "/owner/products",
        icon: "store",
      };
  }
}

/** a notification that is due now, or a reminder that is not due yet */
function visibleNow() {
  return { OR: [{ scheduledFor: null }, { scheduledFor: { lte: new Date() } }] };
}

/**
 * Writes one notification. Never throws: a booking or a payment must not fail
 * because the list could not be written.
 */
export async function notify(userId: string, kind: NotificationKind, data: Data = {}): Promise<string | null> {
  const copy = notificationCopy(kind, data);
  const due = data.scheduledFor instanceof Date ? data.scheduledFor : null;
  try {
    const row = await db.notification.create({
      data: {
        userId,
        kind,
        title: copy.title,
        titleEn: copy.titleEn,
        body: copy.body,
        bodyEn: copy.bodyEn,
        href: copy.href,
        icon: copy.icon,
        scheduledFor: due,
        sortAt: due ?? new Date(),
        dedupeKey: typeof data.dedupeKey === "string" ? data.dedupeKey : null,
      },
      select: { id: true },
    });
    // due now = pushed now, after the response has gone out; a reminder waits for its own moment
    if (!due || due.getTime() <= Date.now()) queuePush(row.id);
    return row.id;
  } catch (e) {
    // a duplicate reminder (the same booking confirmed twice) is not an error
    console.error("[notify]", kind, e instanceof Error ? e.message : e);
    return null;
  }
}

/** the same notification for several people (everyone who follows a salon, every admin) */
export async function notifyMany(userIds: string[], kind: NotificationKind, data: Data = {}): Promise<number> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return 0;
  const copy = notificationCopy(kind, data);
  const due = data.scheduledFor instanceof Date ? data.scheduledFor : null;
  try {
    const rows = await db.notification.createManyAndReturn({
      data: ids.map((userId) => ({
        userId,
        kind,
        title: copy.title,
        titleEn: copy.titleEn,
        body: copy.body,
        bodyEn: copy.bodyEn,
        href: copy.href,
        icon: copy.icon,
        scheduledFor: due,
        sortAt: due ?? new Date(),
      })),
      select: { id: true },
    });
    if (!due || due.getTime() <= Date.now()) for (const row of rows) queuePush(row.id);
    return rows.length;
  } catch (e) {
    console.error("[notifyMany]", kind, e instanceof Error ? e.message : e);
    return 0;
  }
}

/** every admin on the platform */
export async function notifyAdmins(kind: NotificationKind, data: Data = {}): Promise<void> {
  try {
    const admins = await db.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { id: true } });
    await notifyMany(admins.map((a) => a.id), kind, data);
  } catch (e) {
    console.error("[notifyAdmins]", kind, e instanceof Error ? e.message : e);
  }
}

/** the person who owns a salon, if the salon has one */
export async function notifySalonOwner(salonId: string, kind: NotificationKind, data: Data = {}): Promise<void> {
  try {
    const salon = await db.salon.findUnique({ where: { id: salonId }, select: { ownerId: true } });
    if (salon?.ownerId) await notify(salon.ownerId, kind, data);
  } catch (e) {
    console.error("[notifySalonOwner]", kind, e instanceof Error ? e.message : e);
  }
}

/** the customers who saved this salon: the people who asked to hear from it */
export async function notifySalonFollowers(salonId: string, kind: NotificationKind, data: Data = {}): Promise<void> {
  try {
    const rows = await db.favorite.findMany({
      where: { targetType: "SALON", targetId: salonId },
      select: { userId: true },
      take: 500,
    });
    await notifyMany(rows.map((r) => r.userId), kind, data);
  } catch (e) {
    console.error("[notifySalonFollowers]", kind, e instanceof Error ? e.message : e);
  }
}

/**
 * The two reminders an appointment needs, written the moment it is confirmed and
 * held until their own moment. A reminder whose time already passed is not
 * written at all: a "tomorrow" message sent two hours before is worse than none.
 */
export async function scheduleBookingReminders(b: {
  bookingId: string;
  customerId: string;
  startsAt: Date;
  salon: string;
  salonEn?: string | null;
  service: string;
  serviceEn?: string | null;
  tz: string;
}): Promise<void> {
  const plan = [
    { kind: "BOOKING_REMINDER_24" as const, ms: 24 * 60 * 60 * 1000 },
    { kind: "BOOKING_REMINDER_1" as const, ms: 60 * 60 * 1000 },
  ];
  const now = Date.now();
  for (const p of plan) {
    const due = new Date(b.startsAt.getTime() - p.ms);
    if (due.getTime() < now - 5 * 60 * 1000) continue;
    await notify(b.customerId, p.kind, {
      bookingId: b.bookingId,
      salon: b.salon,
      salonEn: b.salonEn ?? b.salon,
      service: b.service,
      startsAt: b.startsAt,
      tz: b.tz,
      scheduledFor: due.getTime() < now ? new Date() : due,
      dedupeKey: `${p.kind}:${b.bookingId}`,
    });
  }
}

export type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  titleEn: string | null;
  body: string;
  bodyEn: string | null;
  href: string | null;
  icon: string | null;
  readAt: Date | null;
  createdAt: Date;
  sortAt: Date;
};

/**
 * A booking that was cancelled, declined, missed or moved must not remind anyone of the old
 * time. Only rows that were never sent are removed; a delivered reminder stays as history.
 */
export async function cancelBookingReminders(bookingId: string): Promise<number> {
  try {
    const res = await db.notification.deleteMany({
      where: {
        pushedAt: null,
        OR: [
          { dedupeKey: { startsWith: `BOOKING_REMINDER_24:${bookingId}` } },
          { dedupeKey: { startsWith: `BOOKING_REMINDER_1:${bookingId}` } },
        ],
      },
    });
    return res.count;
  } catch (e) {
    console.error("[cancelBookingReminders]", e instanceof Error ? e.message : e);
    return 0;
  }
}

/** clearing the read rows, so the list does not only grow */
export async function clearReadNotifications(userId: string): Promise<number> {
  const res = await db.notification.deleteMany({ where: { userId, readAt: { not: null } } });
  return res.count;
}

/** the list a person sees, newest first, reminders included only once they are due */
export async function listNotifications(userId: string, take = 60): Promise<NotificationRow[]> {
  return db.notification.findMany({
    where: { userId, ...visibleNow() },
    orderBy: { sortAt: "desc" },
    take,
    select: {
      id: true,
      kind: true,
      title: true,
      titleEn: true,
      body: true,
      bodyEn: true,
      href: true,
      icon: true,
      readAt: true,
      createdAt: true,
      sortAt: true,
    },
  });
}

/**
 * The number on the bell. A missing table (a deploy that landed before its
 * migration) must not take the home screen down with it: it reads as zero and
 * says so in the server log.
 */
export async function unreadCount(userId: string): Promise<number> {
  try {
    return await db.notification.count({ where: { userId, readAt: null, ...visibleNow() } });
  } catch (e) {
    console.error("[unreadCount]", e instanceof Error ? e.message : e);
    return 0;
  }
}

/** true when this person has at least one browser or phone subscribed to push */
export async function hasPushSubscription(userId: string): Promise<boolean> {
  try {
    return (await db.pushSubscription.count({ where: { userId } })) > 0;
  } catch {
    return false;
  }
}

/** mark one notification read; only its own owner can, and only once */
export async function markNotificationRead(userId: string, id: string): Promise<void> {
  await db.notification.updateMany({
    where: { id, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(userId: string): Promise<number> {
  const res = await db.notification.updateMany({
    where: { userId, readAt: null, ...visibleNow() },
    data: { readAt: new Date() },
  });
  return res.count;
}
