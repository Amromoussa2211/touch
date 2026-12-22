import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { SalonProfileForm } from "./profile-form";
import { ServiceEditor } from "./service-editor";
import { TeamForm } from "./team-form";
import { TeamMemberEditor } from "./team-member";
import { setTeamMemberActive } from "@/lib/owner-actions";
import { Pill, Rate } from "@/components/ui";
import { formatEGP } from "@/lib/money";
import { IconChevron, IconClose, IconStar } from "@/components/icons";
import { T } from "@/components/t";
import { getLocale } from "@/lib/locale";
import { Price } from "@/components/l10n";
import { PhotoReviewChip, PhotoReviewNote } from "@/components/photo-review-note";
import { GalleryEditor } from "@/components/gallery-editor";
import { photoReviewStates } from "@/lib/photo-review";

export default async function OwnerCardPage({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string; error?: string; done?: string; edit?: string }> }) {
  const sp = await searchParams;
  const locale = await getLocale();
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");

  // whether a customer can find her, said the way the search really behaves
  const approved = salon.status === "APPROVED";
  const visible = approved && !salon.isSuspended && !salon.hiddenFromSearch;
  const freelance = salon.type === "INDIVIDUAL";
  // a salon owner hides and shows her own salon; a freelance stylist may only ask to be
  // reviewed, because nobody publishes herself into customer search
  const canToggle = !freelance && approved && !salon.isSuspended;
  const canRequest = freelance && !salon.isSuspended && !visible && salon.status !== "PENDING";
  // a cover or a portrait she just uploaded is on this screen, and this is where she reads
  // whether it is waiting, published, or turned down and why
  const photoStates = await photoReviewStates([salon.coverPhoto, ...salon.staff.map((st) => st.photo)]);

  return (
    <div className="pb-6">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="البطاقة" /></h1>
        <div className="mt-1 text-[13px] font-semibold text-muted"><T ar="الوجه اللي بيشوفه العميل في نتايج البحث" /></div>
      </div>

      {sp.saved ? <div className="mx-5 mt-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok"><T ar="تم الحفظ ✓ — البطاقة بتتحدث عند العميلات فوراً" /></div> : null}
      {sp.deleted ? <div className="mx-5 mt-2 rounded-xl bg-neutralsoft p-2.5 text-[13px] font-bold text-soft"><T ar="تم حذف الخدمة" /></div> : null}
      {sp.error === "inuse" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"> <T ar="الخدمة دي عليها حجوزات قديمة، فمينفعش تتحذف — استخدمي «إخفاء» بدلها" /> </div>
      ) : null}
      {sp.done === "shown" ? <div className="mx-5 mt-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok"><T ar="تم الإظهار ✓ — بقت في نتايج البحث" /></div> : null}
      {sp.done === "hidden" ? <div className="mx-5 mt-2 rounded-xl bg-neutralsoft p-2.5 text-[13px] font-bold text-soft"><T ar="تم الإخفاء ✓ — اختفت من نتايج البحث" /></div> : null}
      {sp.done === "member-on" ? <div className="mx-5 mt-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok"><T ar="رجّعناها للفريق ✓ — بقت ظاهرة وتقدر تدخل تاني" /></div> : null}
      {sp.done === "member-off" ? <div className="mx-5 mt-2 rounded-xl bg-neutralsoft p-2.5 text-[13px] font-bold text-soft"><T ar="وقّفناها ✓ — اختفت من صفحتك ومش هتقدر تدخل" /></div> : null}
      {sp.done === "requested" ? <div className="mx-5 mt-2 rounded-xl bg-ambersoft p-2.5 text-[13px] font-bold text-warn"><T ar="وصل طلبك ✓ — الإدارة بتراجع صفحتك، وهتلاقي الرد هنا" /></div> : null}
      {sp.done === "waiting" ? <div className="mx-5 mt-2 rounded-xl bg-ambersoft p-2.5 text-[13px] font-bold text-warn"><T ar="طلبك مستني المراجعة، مش محتاج تبعتيه تاني" /></div> : null}
      {sp.error === "managed" ? <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="ظهور الصفحة ده قرار الإدارة، مش من هنا" /></div> : null}
      {sp.done === "failed" ? <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الإعداد ماتغيرش. جربي تاني، ولو فضل زي ما هو كلمي الدعم." /></div> : null}
      {sp.error === "nosalon" ? <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="مفيش صفحة مربوطة بالحساب ده." /></div> : null}
      {sp.error === "locked" ? <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الصفحة دي مش ظاهرة من ناحية الإدارة، فمش هينفع تظهر من هنا" /></div> : null}
      {sp.error === "service" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="راجعي الاسم (٣ حروف) والمدة (١٠–٤٨٠ دقيقة) والسعر" /></div>
      ) : null}

      <div className={`mx-[22px] mt-3 rounded-2xl p-3 shadow-soft ${visible ? "bg-oksoft" : "bg-ambersoft"}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className={`text-[13px] font-extrabold ${visible ? "text-ok" : "text-warn"}`}>
              {salon.isSuspended ? (
                <T ar="موقوفة من الإدارة" />
              ) : salon.status === "PENDING" ? (
                <T ar="مستنية موافقة الإدارة" />
              ) : salon.status === "REJECTED" ? (
                <T ar="الطلب مرفوض" />
              ) : !approved ? (
                <T ar="مستنية الموافقة" />
              ) : visible ? (
                <T ar="ظاهرة للعميلات" />
              ) : (
                <T ar="مخفية — مش ظاهرة للعميلات" />
              )}
            </div>
            <div className="mt-0.5 text-[13px] font-semibold leading-relaxed text-soft">
              {salon.isSuspended ? (
                <T ar="الإدارة أوقفت الصفحة، فمش ظاهرة في البحث ومحدش يقدر يحجز. كلمي الدعم." />
              ) : salon.status === "PENDING" ? (
                <T ar="الإدارة بتراجع صفحتك. مش هتظهر في البحث لحد ما توافق، وهتلاقي الرد هنا." />
              ) : salon.status === "REJECTED" ? (
                <>{salon.rejectionReason ? <T ar={salon.rejectionReason} /> : <T ar="الإدارة رفضت الصفحة." />} <T ar="عدّلي بياناتك وابعتيهم للمراجعة تاني." /></>
              ) : !approved ? (
                <T ar="الصفحة لسه مش معتمدة، فمش ظاهرة للعميلات." />
              ) : visible ? (
                <T ar="ظاهرة في نتايج البحث والخريطة، والعميلات يقدروا يحجزوا." />
              ) : (
                <T ar="مش ظاهرة في نتايج البحث ولا الخريطة. اللي عنده اللينك المباشر لسه يقدر يشوف البطاقة." />
              )}
            </div>
          </div>
          {canToggle ? (
            <form action="/api/owner/visibility" method="post" className="shrink-0">
              <input type="hidden" name="action" value={visible ? "hide" : "show"} />
              <button
                className={`flex h-[38px] items-center justify-center rounded-xl px-3 text-[13px] font-bold ${
                  visible ? "bg-card2 text-soft" : "grad-rose text-white"
                }`}
              >
                {visible ? <T ar="إخفيني" /> : <T ar="أظهريني في البحث" />}
              </button>
            </form>
          ) : canRequest ? (
            <form action="/api/owner/visibility" method="post" className="shrink-0">
              <input type="hidden" name="action" value="request" />
              <button className="flex h-[38px] items-center justify-center rounded-xl px-3 text-[13px] font-bold grad-rose text-white">
                {salon.status === "REJECTED" ? <T ar="ابعتيهم تاني" /> : <T ar="اطلبي الموافقة" />}
              </button>
            </form>
          ) : null}
        </div>
      </div>

      {/* her own page: the fields she can change herself, instead of asking the admin */}
      <Link href="/owner/card?edit=1" className="mx-[22px] mt-3 flex items-center justify-between gap-2 rounded-2xl bg-card p-3 shadow-soft">
        <span className="min-w-0">
          <span className="block text-[13px] font-bold"><T ar="بيانات الصالون" /></span>
          <span className="mt-0.5 block text-[13px] font-semibold text-muted">
            <T ar="الاسم، الصورة، العنوان، الوصف ورقم التواصل — تعدّليهم بنفسك" />
          </span>
        </span>
        <IconChevron size={12} className="shrink-0 text-muted" />
      </Link>

      <Link href="/owner/offers" className="mx-[22px] mt-3 flex items-center justify-between rounded-2xl bg-card p-3 shadow-soft">
        <span className="text-[13px] font-bold"><T ar="عروضك · ضيفي وعدّلي" /></span>
        <span className="num rounded-full bg-blush px-2 py-0.5 text-[13px] font-extrabold text-rosedeep">{salon.offers.length}</span>
      </Link>

      <div className="mx-[22px] mt-3 overflow-hidden rounded-[22px] bg-card shadow-card">
        <div className="relative h-[104px]">
          <img src={salon.coverPhoto} alt={salon.name} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[rgba(58,34,41,.6)] to-transparent" />
        </div>
        <div className="relative px-3.5 pb-3">
          <div className="absolute -top-[23px] right-3.5 flex h-[46px] w-[46px] items-center justify-center rounded-[15px] bg-card p-[3px] shadow-soft">
            <i className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-rosesoft to-rosedeep font-kufi text-[15px] font-bold not-italic text-white">
              {salon.logoLetter}
            </i>
          </div>
          <div className="flex items-start justify-between gap-3 pr-[58px] pt-2.5">
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-bold">{locale === "en" && salon.nameEn ? salon.nameEn : salon.name}</h3>
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] font-semibold text-muted">
                <Rate value={salon.rating} size={9} />
                <span className="num">{salon.reviewCount} <T ar="مراجعة" /></span>
                <span className="num">· {salon.services.length} <T ar="خدمات" /></span>
              </div>
            </div>
            <div className="shrink-0 text-left">
              <b className="num block text-[13px] font-extrabold text-rosedeep">{locale === "en" ? "from " : "من "}<Price p={salon.priceFrom} /></b>
              <span className="text-[13px] font-semibold text-muted">{locale === "en" && salon.districtEn ? salon.districtEn : salon.district}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="الخدمات والأسعار" /></h3>
        <span className="num text-[13px] font-bold text-muted">{salon.services.filter((s) => s.isActive).length} <T ar="ظاهرة" /></span>
      </div>
      <div className="mx-[22px] mt-2">
        <ServiceEditor
          sage={salon.type === "SPA"}
          services={salon.services.map((s) => ({
            id: s.id, name: s.name, nameEn: s.nameEn, note: s.note, noteEn: s.noteEn, durationMin: s.durationMin, price: s.price,
            category: s.category, popular: s.popular, isActive: s.isActive,
          }))}
        />
      </div>

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="العروض" /></h3>
        <span className="num text-[13px] font-bold text-muted">{salon.offers.length} <T ar="عروض" /></span>
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {salon.offers.map((o) => (
          <div key={o.id} className="flex items-center justify-between rounded-xl bg-card px-3 py-2 shadow-soft">
            <div className="min-w-0">
              <div className="truncate text-[13px] font-bold">{locale === "en" && o.titleEn ? o.titleEn : o.title}</div>
              <div className="truncate text-[13px] font-semibold text-muted">{locale === "en" && o.subtitleEn ? o.subtitleEn : <T ar={o.subtitle} />}</div>
            </div>
            <span className="shrink-0 rounded-md bg-blush px-1.5 py-0.5 text-[13px] font-extrabold text-rosedeep">{locale === "en" && o.badgeEn ? o.badgeEn : o.badge}</span>
          </div>
        ))}
      </div>

      <div className="mt-5 px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="صور الصفحة" /></h3>
        <span className="text-[13px] font-semibold text-muted"><T ar="اللي بتتقلب عليها في أول صفحتك" /></span>
      </div>
      <div className="mx-[22px] mt-2">
        <GalleryEditor photos={salon.photos} />
      </div>

      <PhotoReviewNote
        items={[
          ...(salon.coverPhoto ? [{ image: salon.coverPhoto, label: "صورة الغلاف", state: photoStates.get(salon.coverPhoto) }] : []),
          ...salon.staff
            .filter((st) => st.photo)
            .map((st) => ({ image: st.photo as string, label: st.name, state: photoStates.get(st.photo as string) })),
        ]}
      />

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="الفريق" /></h3>
        <span className="num text-[13px] font-bold text-muted">
          {salon.staff.filter((s) => s.isActive).length} <T ar="ظاهرة من" /> {salon.staff.length}
        </span>
      </div>
      <div className="mx-[22px] mt-2">
        <TeamForm />
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {salon.staff.map((st) => (
          <div key={st.id} className={`rounded-xl bg-card p-2 shadow-soft ${st.isActive ? "" : "opacity-60"}`}>
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-blush">
                <img src={st.photo ?? "/photos/team1.jpg"} alt={st.name} className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[13px] font-bold">{locale === "en" && st.nameEn ? st.nameEn : st.name}</span>
                  <PhotoReviewChip state={st.photo ? photoStates.get(st.photo) : undefined} />
                </div>
                <div className="truncate text-[13px] font-semibold text-muted">{locale === "en" && st.titleEn ? st.titleEn : st.title}</div>
              </div>
              <span className="num flex items-center gap-0.5 text-[13px] font-extrabold">
                <IconStar size={8} className="text-warn" />
                {st.rating.toFixed(1)}
              </span>
              {st.userId ? (
                <form action={setTeamMemberActive} className="shrink-0">
                  <input type="hidden" name="id" value={st.id} />
                  <input type="hidden" name="active" value={st.isActive ? "0" : "1"} />
                  <button
                    className={`flex h-[30px] items-center justify-center rounded-lg px-2 text-[13px] font-bold ${
                      st.isActive ? "bg-dangersoft text-danger" : "bg-oksoft text-ok"
                    }`}
                  >
                    {st.isActive ? <T ar="إيقاف" /> : <T ar="رجّعيها" />}
                  </button>
                </form>
              ) : (
                <span className="shrink-0 rounded-lg bg-sheets px-2 py-1 text-[13px] font-bold text-soft"><T ar="بدون حساب" /></span>
              )}
            </div>
            <TeamMemberEditor id={st.id} name={st.name} title={st.title} photo={st.photo} />
          </div>
        ))}
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-blush2 p-2.5 text-[13px] font-semibold leading-relaxed text-soft"> <T ar="أي تعديل هنا بيظهر عند العميلات على طول، وسعر «من كام» في نتايج البحث بيتحدث لوحده على أرخص خدمة ظاهرة. الخدمة اللي عليها حجوزات قديمة بتتخفي مش بتتحذف، عشان تاريخ العميلات يفضل سليم." /> </div>

      {/* the editor itself: a view inside this page, so no new route is deployed */}
      {sp.edit ? (
        <div className="fixed inset-0 z-[900] overflow-y-auto bg-blush">
          <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-10">
            <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-blush/95 px-[22px] py-3 backdrop-blur">
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-kufi text-[17px] font-bold"><T ar="بيانات الصالون" /></h1>
                <div className="mt-0.5 text-[13px] font-semibold text-muted"><T ar="اللي بتعدليه هنا بيظهر للعميلات على طول" /></div>
              </div>
              <Link href="/owner/card" className="grid tap44 h-9 w-9 shrink-0 place-items-center rounded-full bg-card text-ink shadow-soft">
                <IconClose size={13} />
              </Link>
            </div>
            <SalonProfileForm
              values={{
                type: salon.type,
                name: salon.name,
                nameEn: salon.nameEn ?? "",
                tagline: salon.tagline,
                taglineEn: salon.taglineEn ?? "",
                bio: salon.bio ?? "",
                bioEn: salon.bioEn ?? "",
                specialties: salon.specialties,
                specialtiesEn: salon.specialtiesEn,
                address: salon.address,
                addressEn: salon.addressEn ?? "",
                phone: salon.phone ?? "",
                // stored with the country code for the wa.me link; shown the way she typed it
                whatsapp: salon.whatsapp.replace(/^20(\d{10})$/, "0$1"),
                coverPhoto: salon.coverPhoto,
                openUntil: salon.openUntil,
                email: salon.email ?? "",
                website: salon.website ?? "",
                instagram: salon.instagram ?? "",
                instapayUrl: salon.instapayUrl ?? "",
                tiktok: salon.tiktok ?? "",
                xHandle: salon.xHandle ?? "",
                facebook: salon.facebook ?? "",
                district: salon.district,
                districtEn: salon.districtEn ?? "",
                lat: salon.lat,
                lng: salon.lng,
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
