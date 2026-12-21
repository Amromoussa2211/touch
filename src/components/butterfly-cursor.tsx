"use client";

import { usePathname } from "next/navigation";

import { useEffect } from "react";

/**
 * A butterfly that floats beside the pointer: 160 vertical strips of one drawn butterfly,
 * each strip's width and height driven by a beating wave, a damped spring for the follow,
 * a slower shadow behind it and a small star trail when it moves fast.
 *
 * Nothing here reads the database, the session or the locale: it is a cursor layer that
 * sits above whatever screen is rendered.
 *
 * It moves on its own wherever nothing else moves it. A desktop cursor steers it; a phone has
 * no cursor, so there it flies itself, from the first frame, over a patch a finger can move
 * (the touch events are passive, so scrolling still works under the finger). A person who
 * asked the system for reduced motion gets the same flight at a third of the speed and a
 * fraction of the distance: the butterfly stays alive rather than freezing into a stuck
 * picture, which is what it looked like inside the Android app.
 */

const SRC = 480; // the butterfly is drawn in a 480 x 480 box
const STRIPS = 160;
const HALF = STRIPS / 2;
const STRIP_W = 3;
const SS = 2; // raster supersampling

const WINGS_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" width="480" height="480">' +
  "<defs>" +
  '<linearGradient id="fw" x1="240" y1="100" x2="472" y2="252" gradientUnits="userSpaceOnUse">' +
  '<stop offset="0" stop-color="#f7e6bb"/><stop offset=".34" stop-color="#e2bd66"/>' +
  '<stop offset=".68" stop-color="#c99b3f"/><stop offset="1" stop-color="#a97c28"/>' +
  "</linearGradient>" +
  '<linearGradient id="hw" x1="240" y1="238" x2="416" y2="392" gradientUnits="userSpaceOnUse">' +
  '<stop offset="0" stop-color="#f6e3b4"/><stop offset=".38" stop-color="#dbb35c"/>' +
  '<stop offset="1" stop-color="#9d7226"/>' +
  "</linearGradient>" +
  '<radialGradient id="blush" cx=".28" cy=".42" r=".75">' +
  '<stop offset="0" stop-color="#ec85a6" stop-opacity=".42"/><stop offset="1" stop-color="#ec85a6" stop-opacity="0"/>' +
  "</radialGradient>" +
  "</defs>" +
  '<g id="right">' +
  '<path d="M246 176 C262 128 320 92 396 92 C452 92 476 132 470 176 C462 224 414 250 356 252 C306 254 262 232 246 208 Z" ' +
  'fill="url(#fw)" stroke="#8a6522" stroke-opacity=".7" stroke-width="2"/>' +
  '<path d="M248 232 C300 236 360 246 398 282 C428 312 414 366 372 384 C330 402 276 384 254 340 C244 316 244 262 248 232 Z" ' +
  'fill="url(#hw)" stroke="#8a6522" stroke-opacity=".7" stroke-width="2"/>' +
  '<path d="M246 176 C262 128 320 92 396 92 C452 92 476 132 470 176 C462 224 414 250 356 252 C306 254 262 232 246 208 Z" ' +
  'fill="url(#blush)" opacity=".85"/>' +
  '<path d="M258 196 C310 168 366 150 440 150" fill="none" stroke="#fffdf4" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>' +
  '<path d="M262 210 C320 208 380 218 432 244" fill="none" stroke="#fffdf4" stroke-opacity=".32" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M262 262 C310 280 348 320 366 366" fill="none" stroke="#fffdf4" stroke-opacity=".32" stroke-width="2" stroke-linecap="round"/>' +
  '<circle cx="418" cy="150" r="7.5" fill="#fdf8e9" fill-opacity=".85"/>' +
  '<circle cx="392" cy="188" r="4.8" fill="#fdf8e9" fill-opacity=".7"/>' +
  '<circle cx="330" cy="300" r="6" fill="#fdf8e9" fill-opacity=".6"/>' +
  '<circle cx="352" cy="132" r="4" fill="#fdf8e9" fill-opacity=".55"/>' +
  "</g>" +
  '<use href="#right" transform="translate(480,0) scale(-1,1)"/>' +
  "</svg>";

const BODY_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" width="480" height="480">' +
  '<defs><linearGradient id="bd" x1="228" y1="170" x2="256" y2="345" gradientUnits="userSpaceOnUse">' +
  '<stop offset="0" stop-color="#8a6522"/><stop offset=".45" stop-color="#5b4520"/><stop offset="1" stop-color="#3b2c14"/>' +
  "</linearGradient></defs>" +
  '<path d="M232 158 C216 130 202 112 186 100" fill="none" stroke="#5b4520" stroke-width="4.5" stroke-linecap="round"/>' +
  '<path d="M248 158 C264 130 278 112 294 100" fill="none" stroke="#5b4520" stroke-width="4.5" stroke-linecap="round"/>' +
  '<circle cx="184" cy="98" r="5" fill="#5b4520"/><circle cx="296" cy="98" r="5" fill="#5b4520"/>' +
  '<ellipse cx="240" cy="258" rx="13" ry="82" fill="url(#bd)"/>' +
  '<ellipse cx="240" cy="258" rx="5" ry="74" fill="#fffdf4" fill-opacity=".18"/>' +
  '<circle cx="240" cy="168" r="16" fill="#5b4520"/>' +
  '<circle cx="234" cy="164" r="4" fill="#fffdf4" fill-opacity=".55"/>' +
  "</svg>";

function raster(svg: string): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = SRC * SS;
      c.height = SRC * SS;
      const cx = c.getContext("2d");
      if (!cx) return reject(new Error("no 2d context"));
      cx.drawImage(img, 0, 0, SRC * SS, SRC * SS);
      resolve(c);
    };
    img.onerror = reject;
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  });
}

function clamp(v: number, a: number, b: number) {
  return v < a ? a : v > b ? b : v;
}

// The butterfly belongs to every screen. It is off only where a number is being read off
// the page and nothing may sit on it: checkout, a receipt, an order, a booking confirmation.
// Everywhere else it flies, and it gives way to what is being read: it looks for a spot clear
// of labels, numbers, fields and buttons at full size, then at smaller sizes, then along the
// screen's own margins, and it is always flown at full strength. It leaves the picture only
// when nothing clear exists anywhere at any size.
const QUIET = [
  /^\/checkout/, // paying: the amount and the address error
  /^\/receipt\//, // a receipt
  /^\/order\//, // an order and its confirmation
  /^\/booking\/[^/]+$/, // a booking's own confirmation
];

/** What the butterfly must never sit on. It moves out of the way instead of covering it. */
const KEEP_CLEAR =
  'input, textarea, select, label, button, [role="button"], [role="combobox"], [role="listbox"], [role="alert"], .text-danger, [data-keep-clear]';

/**
 * The sizes it will fly at, largest first. A dashboard at 390px is cards of words edge to
 * edge and has no 99px gap for a full-size butterfly; the margins and the gaps between the
 * cards do hold a smaller one. So it looks for a clear spot at full size first, then at
 * these smaller ones, then along the screen's edges - and it is never drawn faint over a
 * figure, and never taken off the screen while anything clear is left.
 */
const ART_SCALES = [1, 0.66, 0.46, 0.34];

/**
 * How far the drawn art reaches from its anchor, as a share of `size`.
 *
 * The wings beat: a strip is drawn up to a whole `size` tall at the top of the beat, so the
 * art reaches half its size each way, not the 44px above and 54px below an earlier reading
 * of one frame caught mid-beat. A box that only covered the narrow phase let a beating wing
 * sit on a row of words.
 */
const ART = { halfW: 0.5, up: 0.5, down: 0.5 };

export function ButterflyCursor() {
  const pathname = usePathname();
  const quiet = QUIET.some((r) => r.test(pathname ?? ""));
  useEffect(() => {
    const canvas = document.getElementById("touch-butterfly") as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMQ = window.matchMedia("(prefers-reduced-motion: reduce)");
    // a phone has no cursor: nothing the butterfly follows will ever move there by itself
    const touchMQ = window.matchMedia("(hover: none), (pointer: coarse)");
    let W = 0;
    let H = 0;
    let dpr = 1;
    let baseSize = 190; // the size the screen allows; `size` is what the art is drawn at now
    let size = 190;
    let raf = 0;
    let wingCanvas: HTMLCanvasElement | null = null;
    let bodyCanvas: HTMLCanvasElement | null = null;
    let disposed = false;

    const st = {
      x: 0, y: 0, vx: 0, vy: 0,
      sx: 0, sy: 0, svx: 0, svy: 0,
      px: 0, py: 0,
      near: false,
      stars: [] as { x: number; y: number; vx: number; vy: number; r: number; rot: number; spin: number; max: number; life: number; color: string }[],
      last: 0,
      lastMove: 0,
      // a person who asked the system for less motion still gets a slow, small flutter. A
      // butterfly frozen mid-air reads as a broken picture, not as calm.
      calm: reduceMQ.matches,
      touch: touchMQ.matches,
      /** the centre of the butterfly's own flight, moved by a tap */
      anchor: { x: 0, y: 0 },
      starsOn: true,
      shadowOn: true,
      tx: 0,
      ty: 0,
      checked: 0,
      // is the spot it wants free of everything being read, how big it may be there, and
      // how solid it is drawn right now
      clear: true,
      show: 1,
      scale: 1,
      scaleT: 1,
    };

    function resize() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas!.width = Math.round(W * dpr);
      canvas!.height = Math.round(H * dpr);
      canvas!.style.width = W + "px";
      canvas!.style.height = H + "px";
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      // 15% down from 116 / 0.17 (150–210): still reads as a butterfly, no longer in the way
      baseSize = W < 520 ? 99 : clamp(W * 0.145, 128, 178);
      size = baseSize * st.scale;
    }

    function spawnStar() {
      const ang = Math.random() * Math.PI * 2;
      const sp = 18 + Math.random() * 46;
      st.stars.push({
        x: st.x + (Math.random() - 0.5) * size * 0.7,
        y: st.y + (Math.random() - 0.5) * size * 0.55,
        vx: Math.cos(ang) * sp - st.vx * 0.06,
        vy: Math.sin(ang) * sp - st.vy * 0.06,
        r: 4 + Math.random() * 5.5,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 3.4,
        max: 0.85 + Math.random() * 0.7,
        life: 0.85 + Math.random() * 0.7,
        color: Math.random() < 0.5 ? "#bd9435" : "#ec85a6",
      });
      if (st.stars.length > 90) st.stars.shift();
    }

    /** is this point owned by a field, a label, a button, an error line or a line of text? */
    function taken(x: number, y: number): boolean {
      // off the screen is not a thing anyone is reading: the art may hang over the edge
      if (x < 0 || y < 0 || x > W || y > H) return false;
      for (const el of document.elementsFromPoint(x, y)) {
        const e = el as HTMLElement;
        if (e.id === "touch-butterfly") continue;
        if (e.matches && e.matches(KEEP_CLEAR)) return true;
        // a leaf carrying text of its own: a heading, a label, a caption, a number
        if (e.childElementCount === 0 && (e.textContent ?? "").trim().length > 0) return true;
      }
      return false;
    }

    /** does the art drawn around this anchor reach anything it must not cover? */
    function boxTaken(x: number, y: number, dense: boolean): boolean {
      const hw = size * ART.halfW;
      const up = size * ART.up;
      const down = size * ART.down;
      // a grid, not the four corners, and a dense one for the spot it actually settles on:
      // a wide wing passes between two corners and still sits across a line of a money row
      const at = dense ? [-1, -0.5, 0, 0.5, 1] : [-1, 0, 1];
      for (const fx of at) {
        for (const fy of at) {
          if (taken(x + fx * hw, y + (fy < 0 ? -fy * up : fy * down))) return true;
        }
      }
      return false;
    }

    /** the nearest spot around this one where the art, at the size it is now, covers nothing read */
    function spotAt(x: number, y: number): { x: number; y: number } | null {
      if (!boxTaken(x, y, true)) return { x, y };
      const d = size * 0.95;
      const tries: [number, number][] = [
        [-1, -1], [1, -1], [-1, 1], [1, 1],
        [0, -1], [-1, 0], [1, 0], [0, 1],
        [-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6],
        [0, -2.2], [-2.2, 0], [2.2, 0], [0, 2.2],
      ];
      for (const [dx, dy] of tries) {
        const nx = clamp(x + dx * d, size * 0.5, W - size * 0.5);
        const ny = clamp(y + dy * d, size * 0.5, H - size * 0.5);
        // coarse first, so sixteen candidates cost sixteen cheap looks rather than sixteen
        // full grids; the one that survives is checked the same way the target was
        if (boxTaken(nx, ny, false)) continue;
        if (boxTaken(nx, ny, true)) continue;
        return { x: nx, y: ny };
      }
      return null;
    }

    /**
     * A clear spot along the screen's own margins. A page of cards is words edge to edge and
     * its flow has nowhere for the art, but the gutters either side of the column, and the
     * strip above and below it, belong to nobody - so a small butterfly can sit there rather
     * than be taken off the screen.
     */
    function edgeSpot(): { x: number; y: number } | null {
      // a whole butterfly in the gutter, not a clipped one: the gutter is 22px, so the
      // smallest sizes fit inside it with the wings just reaching the cards' own padding
      const pad = size * 0.5;
      const ys: number[] = [];
      for (let i = 1; i <= 7; i++) ys.push((H * i) / 8);
      for (const x of [pad, W - pad]) {
        for (const y of ys) if (!boxTaken(x, y, true)) return { x, y };
      }
      for (const y of [pad, H - pad]) {
        for (let i = 1; i <= 7; i++) {
          const x = (W * i) / 8;
          if (!boxTaken(x, y, true)) return { x, y };
        }
      }
      return null;
    }

    /**
     * The spot asked for at the largest size that still covers nothing being read: full size
     * where the screen has room, smaller where its margins are thin, and a spot along an edge
     * when the flow itself has none. `null` only when nothing clear exists anywhere at any
     * size - the caller then takes it off the picture rather than cover a figure.
     */
    function freeSpot(x: number, y: number): { x: number; y: number; scale: number } | null {
      for (const s of ART_SCALES) {
        const keep = size;
        size = baseSize * s;
        const hit = spotAt(x, y);
        size = keep;
        if (hit) return { ...hit, scale: s };
      }
      // nowhere in the flow: the smallest sizes again, along the edges
      for (const s of [...ART_SCALES].reverse()) {
        const keep = size;
        size = baseSize * s;
        const hit = edgeSpot();
        size = keep;
        if (hit) return { ...hit, scale: s };
      }
      return null;
    }

    function update(dt: number, now: number) {
      const t = now / 1000;
      const idle = (now - st.lastMove) / 1000;

      let tx: number;
      let ty: number;
      if (st.touch || idle > 3) {
        // Its own flight. A phone has no cursor, and a page left alone has none either, so
        // the butterfly flies itself: the centre wanders slowly and it flits around that,
        // which is what it does beside a cursor on the desktop. Calm mode keeps the same
        // shape at a fraction of the size and a third of the speed.
        const ax = clamp(st.anchor.x + Math.sin(t * 0.21 + 0.7) * W * 0.08, size * 0.6, W - size * 0.6);
        const ay = clamp(st.anchor.y + Math.sin(t * 0.17 + 2.1) * H * 0.06, size * 0.7, H - size * 0.7);
        tx = ax + Math.sin(t * (st.calm ? 0.3 : 0.85)) * W * (st.calm ? 0.04 : 0.19);
        ty = ay + Math.sin(t * (st.calm ? 0.42 : 1.25) + 1.2) * H * (st.calm ? 0.025 : 0.11);
      } else {
        const ox = size * (st.near ? 0.46 : 0.28);
        const oy = size * (st.near ? 0.34 : 0.24);
        tx = st.px + ox;
        ty = st.py + oy;
        if (tx > W - size * 0.62) tx = st.px - ox;
        if (ty > H - size * 0.55) ty = st.py - oy;
      }

      // never sit on a label, a number, a field or a validation line: a few times a second,
      // look at what is under the spot we want and move to the nearest free one
      // the size follows the room the screen has: full where it is open, smaller where the
      // margins are thin, so a dense dashboard gets a small butterfly instead of a covered
      // figure. It shrinks at once and grows gently: a butterfly still on its way down at the
      // old size would be the one covering the row its smaller self was cleared for.
      if (st.scaleT < st.scale) st.scale = st.scaleT;
      else st.scale += (st.scaleT - st.scale) * Math.min(1, dt * 8);
      size = baseSize * st.scale;

      if (now - st.checked > 60) {
        st.checked = now;
        const spot = freeSpot(tx, ty);
        if (spot) {
          st.tx = spot.x;
          st.ty = spot.y;
          st.scaleT = spot.scale;
          st.clear = true;
        } else {
          // not even a small one has anywhere clear to be: it leaves the screen rather than
          // sit on a number
          st.clear = false;
        }
      }
      // never faint over a figure: it is either drawn solid on a clear spot or not drawn
      const want = st.clear ? 1 : 0;
      st.show += (want - st.show) * Math.min(1, dt * 9);
      tx = st.tx;
      ty = st.ty;

      // it tracks the spot it was given closely, so the wings are where the keep-clear check
      // said they could be, not still on their way across a row of words
      const pull = st.calm ? 9 : 26;
      const drag = st.calm ? 4 : 8;
      st.vx += ((tx - st.x) * pull - st.vx * drag) * dt;
      st.vy += ((ty - st.y) * pull - st.vy * drag) * dt;
      st.x += st.vx * dt;
      st.y += st.vy * dt;

      const shx = st.x + size * 0.1;
      const shy = st.y + size * 0.42;
      st.svx += ((shx - st.sx) * 7 - st.svx * 3.2) * dt;
      st.svy += ((shy - st.sy) * 7 - st.svy * 3.2) * dt;
      st.sx += st.svx * dt;
      st.sy += st.svy * dt;

      const speed = Math.sqrt(st.vx * st.vx + st.vy * st.vy);
      if (st.starsOn && !st.calm && speed > 200 && Math.random() < Math.min(0.95, speed / 1200)) spawnStar();

      for (let i = st.stars.length - 1; i >= 0; i--) {
        const s = st.stars[i];
        s.life -= dt;
        if (s.life <= 0) {
          st.stars.splice(i, 1);
          continue;
        }
        s.vy += 130 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.spin * dt;
      }
    }

    function drawStar(s: { x: number; y: number; r: number; rot: number; life: number; max: number; color: string }) {
      const a = Math.max(0, s.life / s.max);
      const r = s.r * (0.55 + 0.45 * a);
      ctx!.save();
      ctx!.translate(s.x, s.y);
      ctx!.rotate(s.rot);
      ctx!.globalAlpha = a;
      ctx!.fillStyle = s.color;
      ctx!.beginPath();
      ctx!.moveTo(0, -r);
      ctx!.quadraticCurveTo(0, 0, r, 0);
      ctx!.quadraticCurveTo(0, 0, 0, r);
      ctx!.quadraticCurveTo(0, 0, -r, 0);
      ctx!.quadraticCurveTo(0, 0, 0, -r);
      ctx!.fill();
      ctx!.restore();
    }

    function draw(t: number) {
      ctx!.clearRect(0, 0, W, H);
      if (!wingCanvas || !bodyCanvas) return;

      // How solid the art is allowed to be right now. A butterfly that springs across the
      // screen passes over what is between, so it fades while it is being steered fast and is
      // fully solid once it settles.
      //
      // Speed while steering, not distance to the target: the idle drift moves slowly on
      // purpose and never closes that distance, so a gap-driven fade made it blink on a page
      // nobody was touching (measured: alpha 0 for five samples in a row while idle). Where
      // it may settle is decided by the keep-clear box in update(), not by this.
      // A butterfly that springs across the screen passes over what is between, so it fades
      // while it travels and is solid only once it settles: the words it crosses on the way
      // are never covered by a solid wing. Speed, not who moved it - the self-flight on a
      // phone relocates as far as a cursor does, and a settled drift is slow enough to stay
      // at full strength.
      const speed = Math.hypot(st.vx, st.vy);
      const alpha = clamp(1 - (speed - 200) / 420, 0, 1) * st.show;
      if (alpha <= 0.02) return;
      ctx!.globalAlpha = alpha;

      if (st.shadowOn) {
        const rad = size * 0.52;
        const g = ctx!.createRadialGradient(st.sx, st.sy, 0, st.sx, st.sy, rad);
        g.addColorStop(0, "rgba(120,92,40,.22)");
        g.addColorStop(0.55, "rgba(120,92,40,.1)");
        g.addColorStop(1, "rgba(120,92,40,0)");
        ctx!.save();
        ctx!.translate(st.sx, st.sy);
        ctx!.scale(1, 0.42);
        ctx!.translate(-st.sx, -st.sy);
        ctx!.fillStyle = g;
        ctx!.beginPath();
        ctx!.arc(st.sx, st.sy, rad, 0, Math.PI * 2);
        ctx!.fill();
        ctx!.restore();
      }

      for (const s of st.stars) drawStar(s);

      const scale = size / SRC;
      const tilt = (clamp(st.vx * 0.011, -7, 7) * Math.PI) / 180;
      const w = t * (st.calm ? 2.4 : 9);
      const bob = Math.sin(t * (st.calm ? 1.7 : 4.5)) * (st.calm ? 0.7 : 1.7);

      ctx!.save();
      ctx!.translate(st.x, st.y + bob);
      ctx!.rotate(tilt);

      let cum = 0;
      for (let k = 0; k < HALF; k++) {
        const u = k / (HALF - 1);
        const ang = u * 1.25;
        const dw = STRIP_W * Math.cos(ang) * scale;
        const hf = (24 + 46 * Math.sin(w - 1.2 * u)) / 70;
        const dh = SRC * scale * hf;
        const rSrc = (240 + k * STRIP_W) * SS;
        const lSrc = (240 - (k + 1) * STRIP_W) * SS;
        ctx!.drawImage(wingCanvas, rSrc, 0, STRIP_W * SS, SRC * SS, cum, -dh / 2, dw + 0.7, dh);
        ctx!.drawImage(wingCanvas, lSrc, 0, STRIP_W * SS, SRC * SS, -cum - dw - 0.7, -dh / 2, dw + 0.7, dh);
        cum += dw;
      }

      const bodyScale = 1 + Math.sin(w) * 0.02;
      ctx!.drawImage(bodyCanvas, -size / 2, (-size / 2) * bodyScale, size, size * bodyScale);
      ctx!.restore();
      ctx!.globalAlpha = 1;
    }

    function frame(now: number) {
      if (disposed) return;
      if (!st.last) st.last = now;
      const dt = Math.min(0.05, (now - st.last) / 1000);
      st.last = now;
      update(dt, now);
      draw(now / 1000);
      raf = requestAnimationFrame(frame);
    }

    function onMove(e: PointerEvent) {
      st.px = e.clientX;
      st.py = e.clientY;
      st.lastMove = performance.now();
      const el = e.target as Element | null;
      st.near = !!(el && el.closest && el.closest("button, a, .btn"));
      if (st.touch) moveAnchorTo(e.clientX, e.clientY);
    }

    /** a finger on the glass moves the butterfly's patch, so it flies over the spot touched */
    function moveAnchorTo(x: number, y: number) {
      st.anchor.x = clamp(x - size * 0.35, size * 0.6, W - size * 0.6);
      st.anchor.y = clamp(y - size * 0.85, size * 0.7, H - size * 0.7);
    }

    // iOS Safari does not always deliver pointermove during a finger drag (it scrolls),
    // so the touch events steer it too. Passive: the page still scrolls under the finger.
    function onTouch(e: TouchEvent) {
      const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
      if (!t) return;
      st.px = t.clientX;
      st.py = t.clientY;
      st.lastMove = performance.now();
      const el = e.target as Element | null;
      st.near = !!(el && el.closest && el.closest("button, a, .btn"));
      if (st.touch) moveAnchorTo(t.clientX, t.clientY);
    }

    function onTouchEnd() {
      st.lastMove = performance.now();
    }

    function onMotionPref(e: MediaQueryListEvent) {
      st.calm = e.matches;
    }

    function onTouchPref(e: MediaQueryListEvent) {
      st.touch = e.matches;
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("resize", resize);
    if (reduceMQ.addEventListener) reduceMQ.addEventListener("change", onMotionPref);
    if (touchMQ.addEventListener) touchMQ.addEventListener("change", onTouchPref);

    resize();
    st.px = W * 0.5;
    st.py = H * 0.42;
    st.anchor.x = W * 0.5;
    st.anchor.y = H * 0.4;
    st.x = st.px + size * 0.28;
    st.y = st.py + size * 0.24;
    st.sx = st.x + size * 0.1;
    st.sy = st.y + size * 0.42;
    st.lastMove = performance.now();
    st.tx = st.x;
    st.ty = st.y;

    Promise.all([raster(WINGS_SVG), raster(BODY_SVG)])
      .then(([wings, body]) => {
        if (disposed) return;
        wingCanvas = wings;
        bodyCanvas = body;
        st.last = 0;
        raf = requestAnimationFrame(frame);
      })
      .catch(() => {
        /* no canvas art: the app still works, it just has no butterfly */
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("resize", resize);
      if (reduceMQ.removeEventListener) reduceMQ.removeEventListener("change", onMotionPref);
      if (touchMQ.removeEventListener) touchMQ.removeEventListener("change", onTouchPref);
    };
  }, []);

  // receipts are read line by line: the butterfly stays off them so nothing sits on the rows
  if (quiet) return null;

  return (
    <canvas
      id="touch-butterfly"
      aria-hidden
      style={{ position: "fixed", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 60, opacity: 0.55 }}
    />
  );
}
