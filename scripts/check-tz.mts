import { partsIn, utcFromZoned, clock } from "../src/lib/format";

const tz = "Asia/Riyadh";
const now = new Date();
console.log("now:", now.toISOString(), "| riyadh parts:", partsIn(now, tz));
for (const d of [0, 1]) {
  const base = new Date(now.getTime() + d * 86400000);
  const p = partsIn(base, tz);
  const slot = utcFromZoned(tz, p.y, p.m, p.d, 11, 0);
  console.log(`d=${d} date=${p.y}-${p.m}-${p.d} slot11=${slot.toISOString()} shown=${clock(slot, tz)}`);
}
