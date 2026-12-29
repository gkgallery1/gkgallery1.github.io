/* GK Gallery, trial version: the opening scene (paint can → brush → painting → home), smooth scrolling and small touches.
   Everything on the canvas is drawn from one number, p (0 to 1), which runs by itself when the page opens. It waits while it is out of view. */
(() => {
"use strict";
const $ = s => document.querySelector(s), RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => cl((p - a) / (b - a)), io = t => t * t * (3 - 2 * t), out = t => 1 - Math.pow(1 - t, 3);

/* ---------- smooth scrolling (Lenis) ---------- */
let lenis = null;
if (!RM && window.Lenis){
  lenis = new Lenis({autoRaf: true, lerp: .15, prevent: n => !!(n.closest && n.closest(".modal,.drawer,.sheet,.tw,.scrim,dialog"))});
  const lock = () => document.body.style.overflow === "hidden" ? lenis.stop() : lenis.start();
  new MutationObserver(lock).observe(document.body, {attributes: true, attributeFilter: ["style"]});
}
/* the sections open through this: straight there when the page has just loaded, smoothly after that */
/* things above the target can grow on the way (photos loading, a section unfolding), so look again on arrival */
const goTo = (el, opt, again = 3) => { const id = ++goTo.n; requestAnimationFrame(() => lenis.scrollTo(el, {...opt, onComplete: () => { const off = el.getBoundingClientRect().top - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0); if (again && id === goTo.n && Math.abs(off) > 4) goTo(el, {duration: .6, force: true}, again - 1); }})); }; goTo.n = 0;
["wheel", "touchstart"].forEach(t => addEventListener(t, () => goTo.n++, {passive: true}));
window.GKScroll = el => { const now = performance.now() < 5000;
  if (lenis) goTo(el, {duration: 1.3, immediate: now, force: true}); else el.scrollIntoView({behavior: "auto"}); };
window.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented) return;
  const id = a.getAttribute("href").slice(1), t = id && document.getElementById(id); if (!t || a.hasAttribute("data-policy")) return;
  e.preventDefault();
  if (id === "top") return lenis ? lenis.scrollTo(0, {duration: 1.2}) : scrollTo(0, 0);
  lenis ? goTo(t, {duration: 1.5}) : t.scrollIntoView();   /* both leave room for the header (scroll-margin-top) */
});

/* ---------- the scene: a white canvas, colour spreads over it until it is the painting, then it goes up on the wall above the sofa ---------- */
const sec = $("#story"), stage = $("#stage"), cv = $("#scene");
if (sec && cv){
  const g = cv.getContext("2d"), T = [...document.querySelectorAll("#story [data-from]")];
  const im = {}, load = (k, src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { im[k] = i; ok(); }; i.onerror = no; i.src = "/try/" + src; });
  let W = 0, H = 0, D = 1, phone = false, flip = false, S, E, room, t = 0, bare = 0, bareTo = 0, hung = false, tl = 0, seen = true, dirty = true;
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const AW = 880, AH = 528, art = mk(AW, AH), ag = art.getContext("2d"), tmp = mk(AW, AH), tg = tmp.getContext("2d");
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /* seconds: the colour, the way up to the wall, the end */
  const C0 = .7, C1 = 4.2, H0 = 4.5, H1 = 6.1, END = 6.2;

  /* when each spot of the canvas gets its colour: near one of the first drops early, far from them late, with an uneven, watery edge */
  const MW = 330, MH = 198, when = new Float32Array(MW * MH), mc = mk(MW, MH), mg = mc.getContext("2d"), px = mg.createImageData(MW, MH); let wet, white;
  function plan(){
    const G = 64, gr = Array.from({length: G * G}, rnd), at = (x, y) => gr[(y & 63) * G + (x & 63)];
    const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v); };
    const drops = [[.2, .62, 0], [.74, .3, .1], [.46, .5, .2], [.9, .72, .26], [.08, .18, .3], [.56, .9, .34], [.38, .1, .38]]; let hi = 0;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++){
      const u = x / MW, v = y / MH, n = ns(u * 6, v * 4) * .55 + ns(u * 15 + 9, v * 9 + 3) * .3 + ns(u * 36, v * 22 + 7) * .15; let m = 9;
      for (const d of drops) m = Math.min(m, d[2] + Math.hypot((u - d[0]) * 1.67, v - d[1]) * 1.25);
      m += (n - .5) * .5; when[y * MW + x] = m; if (m > hi) hi = m;
    }
    for (let i = 0; i < when.length; i++) when[i] = Math.max(0, when[i]) / hi;
  }
  function spread(img, q, soft){
    if (q <= 0) return; const d = px.data; for (let i = 0; i < when.length; i++) d[i * 4 + 3] = Math.max(0, Math.min(255, (q - when[i]) / soft * 255));
    mg.putImageData(px, 0, 0); tg.globalCompositeOperation = "source-over"; tg.clearRect(0, 0, AW, AH); tg.drawImage(img, 0, 0, AW, AH); tg.globalCompositeOperation = "destination-in"; tg.imageSmoothingQuality = "high"; tg.drawImage(mc, 0, 0, AW, AH); ag.drawImage(tmp, 0, 0);
  }
  function paint(){
    const q = seg(t, C0, C1); if (q >= 1) return ag.drawImage(im.art, 0, 0, AW, AH);
    ag.drawImage(white, 0, 0); spread(wet, q * 1.5, .05); spread(im.art, q * 1.75 - .45, .3);
  }

  function draw(){
    g.setTransform(D, 0, 0, D, 0, 0);
    const h = io(seg(t, H0, H1)), lift = 1 - h, z = lerp(1.16, 1, h);
    /* the wall; the home comes up from below as the painting goes up on it */
    const rw = room.w * z, rh = room.h * z, rx = room.x - (rw - room.w) * .5, ry = room.y + lift * H * (phone ? .5 : .4), R = roomNow();
    g.save(); if (flip){ g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(R, rx, ry, rw, rh);
    if (ry > 0){ g.save(); g.translate(0, ry + 1); g.scale(1, -1); g.drawImage(R, rx, 0, rw, rh); g.restore(); }
    g.restore();
    if (lift > 0){ const v = g.createRadialGradient(S.x, H * .42, S.w * .1, S.x, H * .42, Math.max(W, H) * .85); v.addColorStop(0, `rgba(250,238,219,${.56 * lift})`); v.addColorStop(1, "rgba(244,230,208,0)"); g.fillStyle = v; g.fillRect(0, 0, W, H); }
    if (bare >= 1) return;
    const hop = Math.sin(Math.PI * h) * H * .035, w = lerp(S.w, E.w, h), x = lerp(S.x, E.x, h), y = lerp(S.y, E.y, h) - hop, ah = w * .6, L = x - w / 2, Y = y - ah / 2 - bare * 10;
    paint(); g.save(); g.globalAlpha = 1 - bare;
    g.save(); g.shadowColor = `rgba(45,28,14,${lerp(.34, .5, h)})`; g.shadowBlur = lerp(38, 20, h) * D; g.shadowOffsetX = (flip ? -1 : 1) * lerp(6, 9, h) * D; g.shadowOffsetY = lerp(22, 12, h) * D; g.fillStyle = "#cdbfa8"; g.fillRect(L, Y, w, ah); g.restore();
    g.drawImage(art, L, Y, w, ah);
    g.strokeStyle = "rgba(255,250,240,.35)"; g.lineWidth = 1; g.strokeRect(L + .5, Y + .5, w - 1, ah - 1); g.restore();
  }

  function text(){ for (const el of T) el.classList.toggle("on", t >= +el.dataset.from && t <= +el.dataset.to); }
  const asked = {}, roomNow = () => (phone ? im.roomP : im.room) || im.room || im.roomP;
  function size(){
    W = stage.clientWidth; H = stage.clientHeight; phone = W < 760 || W / H < .9; D = Math.min(devicePixelRatio || 1, 2); flip = !phone && document.documentElement.dir === "rtl";
    cv.width = W * D; cv.height = H * D;
    const want = phone ? "roomP" : "room"; if (!im[want] && !asked[want]){ asked[want] = 1; load(want, want === "room" ? "room.webp" : "room-p.webp").then(size); }
    const R = roomNow(), k = Math.max(W / R.naturalWidth, H / R.naturalHeight), rw = R.naturalWidth * k, rh = R.naturalHeight * k;
    room = {w: rw, h: rh, x: (W - rw) / 2, y: (H - rh) * (phone ? .5 : .55)};
    const ex = room.x + rw * (phone ? .5 : .505);
    /* S: the canvas at the start, E: on the wall */
    E = {x: flip ? W - ex : ex, y: room.y + rh * (phone ? .5 : .38), w: rw * (phone ? .58 : .36)};
    S = phone ? {w: Math.min(W * .88, H * .62), x: W / 2, y: H * .4} : {w: Math.min(W * .5, H * 1.15), x: W * (flip ? .345 : .655), y: H * .49};
    stage.style.setProperty("--tt", S.y + S.w * .3 + H * .06 + "px");
    /* where the other paintings hang, and how big a centimetre is there */
    const f = room.y + rh * (phone ? .655 : .625);
    stage.gkWall = {x: E.x, y: E.y, cm: E.w / 150, floor: f, top: phone ? H * .3 : 18, maxW: phone ? W * .8 : W * .42};
    stage.dispatchEvent(new Event("gk-wall")); dirty = true;
  }
  function done(){ if (hung) return; hung = true; setTimeout(() => { stage.classList.add("hung"); if (stage.ongkhung) stage.ongkhung(); }, RM ? 0 : 1300); }
  stage.addEventListener("gk-bare", e => { bareTo = e.detail; });
  function frame(now){
    requestAnimationFrame(frame); const dt = Math.min(60, now - tl); tl = now; if (!seen) return;
    const live = t < END || bare !== bareTo; if (t < END){ t += dt / 1000; if (t >= END){ t = END; done(); } }
    if (bare !== bareTo) bare = RM ? bareTo : bareTo > bare ? Math.min(bareTo, bare + dt / 420) : Math.max(bareTo, bare - dt / 420);
    if (live || dirty){ dirty = false; draw(); text(); }
  }
  Promise.all([load("art", "art.webp"), innerWidth < 760 || innerWidth / innerHeight < .9 ? load("roomP", "room-p.webp") : load("room", "room.webp")]).then(() => {
    const s = mk(13, 8); s.getContext("2d").drawImage(im.art, 0, 0, 13, 8); wet = mk(AW, AH); const wg = wet.getContext("2d"); wg.imageSmoothingQuality = "high"; wg.drawImage(s, 0, 0, AW, AH); wg.fillStyle = "rgba(255,240,214,.2)"; wg.fillRect(0, 0, AW, AH);
    white = mk(AW, AH); const lg = white.getContext("2d"); lg.fillStyle = "#fbf9f5"; lg.fillRect(0, 0, AW, AH);
    for (let y = 0; y < AH; y += 3){ lg.fillStyle = `rgba(120,105,85,${.015 + rnd() * .03})`; lg.fillRect(0, y, AW, 1); } for (let x = 0; x < AW; x += 3){ lg.fillStyle = `rgba(120,105,85,${.015 + rnd() * .03})`; lg.fillRect(x, 0, 1, AH); }
    plan(); size(); if (RM){ t = END; done(); }
    new ResizeObserver(size).observe(stage); new MutationObserver(size).observe(document.documentElement, {attributes: true, attributeFilter: ["dir"]});
    new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; }).observe(sec);
    sec.classList.add("ready"); requestAnimationFrame(frame);
  }).catch(() => sec.classList.add("plain"));
}

/* ---------- headings are written in once, the first time they come into view ---------- */
if (!RM && "IntersectionObserver" in window){
  const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting){ o.unobserve(e.target); e.target.classList.add("in"); } }), {rootMargin: "0px 0px -8% 0px"});
  document.querySelectorAll("main section:not(#story) h2[data-i18n]").forEach(h => { h.classList.add("ink"); o.observe(h); });
}
/* ---------- buttons: the colour spreads from where you touch ---------- */
document.addEventListener("pointerover", e => { const b = e.target.closest && e.target.closest(".btn"); if (!b || b.contains(e.relatedTarget)) return; const r = b.getBoundingClientRect(); b.style.setProperty("--bx", e.clientX - r.left + "px"); b.style.setProperty("--by", e.clientY - r.top + "px"); });
})();
