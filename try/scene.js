/* GK Gallery, trial version: the opening scene (white canvas → colours run down over it → the painting → the wall above the sofa), smooth scrolling and small touches.
   The scene runs by itself once when the page opens. It waits while it is out of view. */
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

/* ---------- the scene: a white canvas, her colours run down over it from above and leave the painting on it, then it goes up on the wall above the sofa ---------- */
const sec = $("#story"), stage = $("#stage"), cv = $("#scene");
if (sec && cv){
  const g = cv.getContext("2d"), T = [...document.querySelectorAll("#story [data-from]")];
  const im = {}, load = (k, src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { im[k] = i; ok(); }; i.onerror = no; i.src = "/try/" + src; });
  let W = 0, H = 0, D = 1, phone = false, flip = false, S, E, room, t = .3, bare = 0, bareTo = 0, bareD = 1, hung = false, tl = 0, seen = true, dirty = true;
  const narrow = matchMedia("(max-width:759px),(max-aspect-ratio:9/11)");   /* the same line as in try.css */
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const AW = 880, AH = 528, art = mk(AW, AH), ag = art.getContext("2d"), tmp = mk(AW, AH), tg = tmp.getContext("2d");
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /* seconds: the wave, the painting settles out of it, the way up to the wall, the end */
  const C0 = .45, C1 = 3.9, H0 = 3.7, H1 = 5.1, END = 5.1, PACE = 1.3;   /* PACE: how much faster than these seconds it plays; slow enough to read the words */
  /* the paint: a small WebGL picture. x runs across the canvas (0 to 1), y down it (0 = its top edge, below 0 = the air above it). Four streams in the shop's colours */
  const gc = document.createElement("canvas"), gl = gc.getContext("webgl", {alpha: true, premultipliedAlpha: true, antialias: false}); let U = null;
  const FRAG = `precision highp float;varying vec2 v;uniform sampler2D A;uniform vec4 box;uniform vec2 res;uniform float t,hd,tl,sp,cm,out1;
  float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float ns(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h1(i),h1(i+vec2(1,0)),q.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),q.x),q.y);}
  float fb(vec2 p){return ns(p)*.55+ns(p*2.1+3.7)*.3+ns(p*4.3+9.1)*.15;}
  float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
  const float R=1.6667;
  /* x, width, how late it starts */
  vec3 st(int i){return i==0?vec3(.17,.034,.16):i==1?vec3(.40,.024,.0):i==2?vec3(.61,.040,.09):vec3(.85,.022,.26);}
  vec3 col(int i){return i==0?vec3(.47,.33,.22):i==1?vec3(.96,.90,.80):i==2?vec3(.80,.60,.29):vec3(.70,.58,.45);}
  float cx(int i,float y){vec3 s=st(i);float k=float(i);return s.x*R+.010*sin(y*4.+t*1.7+k*2.)+smoothstep(0.,1.,y)*.07*sin(y*3.4+k*1.9+t*.5);}
  float one(int i,vec2 p){vec3 s=st(i);float k=float(i),X=p.x*R-cx(i,p.y),up=smoothstep(.02,-.05,p.y),hh=hd-s.z;
    float w=s.y*(1.+.16*sin(p.y*11.-t*9.+k*2.));
    float fan=sp*(.10+.62*smoothstep(-.03,.10,p.y))*(1.-up)+sp*.05*exp(-max(-p.y,0.)*22.);
    float b=w+fan+(1.-up)*.05*(ns(vec2(p.y*5.+k*7.,t*.8))-.5)*min(1.,sp*3.);
    float f=hh-p.y-smoothstep(0.,.45,abs(X))*.34*(1.-sp*.55);
    float d=sm(b-abs(X),f,.05);vec2 g=vec2(X,(p.y-hh+.045)*.72);d=-sm(-d,length(g)-(s.y*1.55+.01),.05);
    return sm(d,p.y-min(tl-s.z*1.4,0.)+smoothstep(-.012,.02,p.y)*.4,.05);}
  float dist(vec2 p){float d=-1.;for(int i=0;i<4;i++){d=-sm(-d,-one(i,p),.05);}return d;}
  float str(vec2 p){vec2 w=vec2(p.x*R*5.2,p.y*1.5-t*.95);w.x+=1.5*(fb(vec2(p.x*R*2.,p.y*1.4-t*.5))-.5)+.35*sin(p.y*6.-t*2.4);return fb(w);}
  float hgt(vec2 p){float on=smoothstep(-.04,.10,p.y),ew=mix(.036,.12,on),e=clamp(dist(p)/ew,0.,1.);float b=ew*.62*sqrt(max(0.,1.-(1.-e)*(1.-e)));
    return b+e*(1.-cm)*mix(.010,.066,on)*(str(p)-.5);}
  void main(){
    vec2 px=vec2(v.x,1.-v.y)*res,p=(px-box.xy)/box.zw;float an=1.5/box.w;
    float inx=max(-p.x,p.x-1.)*R,clip=p.y<0.?1.:smoothstep(an,-an,max(inx,p.y-1.));
    float d=dist(p),a=smoothstep(0.,an*1.6,d)*clip;
    vec2 so=vec2(-.018,-.030);float sh=smoothstep(-.04,.04,dist(p+so))*(p.y+so.y<0.?.5:smoothstep(.03,-.03,max(max(-p.x-so.x,p.x+so.x-1.)*R,p.y+so.y-1.)))*.28*(1.-cm);
    if(a<=0.){gl_FragColor=vec4(vec3(.23,.15,.09)*sh,sh)*out1;return;}
    float n=str(p),n2=fb(vec2(p.x*R*8.+n*3.,p.y*2.2-t*.8)),on=smoothstep(-.06,.25,p.y);
    /* each stream keeps its colour in the air; on the canvas they run into each other */
    vec3 c0=vec3(0.);float ws=0.;for(int i=0;i<4;i++){float w=exp(-abs(p.x*R-cx(i,p.y)+(n-.5)*.34*on)*mix(26.,9.,on));c0+=col(i)*w;ws+=w;}c0/=max(ws,1e-5);
    float gy=abs(fract(p.y*.32-t*.10+.25*n)*2.-1.);vec3 sea=texture2D(A,vec2(clamp(p.x+(n-.5)*.22,.01,.99),gy),.8).rgb;sea=mix(sea,sea*sea*1.10,.18);
    sea=mix(c0,sea,.42*on);sea=mix(sea,vec3(.99,.965,.92),smoothstep(.60,.74,n2)*.6*on);sea=mix(sea,vec3(.84,.64,.30),smoothstep(.035,.0,abs(n-.47))*.55*on);
    /* the painting settles out of it, first at the top */
    float m=smoothstep(0.,1.,cm*1.9-clamp(p.y,0.,1.)*.45-n*.45);vec2 w=(vec2(n2,n)-.5)*vec2(.22,.50)*(1.-m);
    vec3 c=mix(sea,texture2D(A,clamp(p+w,.002,.998),1.5*(1.-m)-.6).rgb,smoothstep(.15,.85,m));float wet=1.-m;
    float e=.006,h0=hgt(p);vec3 N=normalize(vec3(-(hgt(p+vec2(e/R,0.))-h0)/e,-(hgt(p+vec2(0.,e))-h0)/e,1.));
    vec3 L=normalize(vec3(-.46,-.60,.64));float df=dot(N,L)/L.z;
    c*=mix(vec3(1.),mix(vec3(.66,.53,.42),vec3(1.06),clamp((df-.2)/.8,0.,1.)),wet);
    vec3 H=normalize(L+vec3(0.,0.,1.));c+=pow(max(dot(N,H),0.),80.)*.6*wet*vec3(1.,.96,.86);
    gl_FragColor=vec4(c*a+vec3(.23,.15,.09)*sh*(1.-a),a+sh*(1.-a))*out1;}`;
  function setupGL(){
    if (!gl) return;
    const sh = (k, src) => { const o = gl.createShader(k); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}")); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const pot = mk(1024, 512), pg = pot.getContext("2d"); pg.imageSmoothingQuality = "high"; pg.drawImage(im.art, 0, 0, 1024, 512);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pot); gl.generateMipmap(gl.TEXTURE_2D);
    U = {}; for (const n of ["box", "res", "t", "hd", "tl", "sp", "cm", "out1"]) U[n] = gl.getUniformLocation(pr, n);
    gc.addEventListener("webglcontextlost", () => { U = null; });
  }
  function pour(L, Y, w, ah){
    const y0 = -Y / ah, k = phone ? 1.3 : Math.min(1, 1000 / W), gw = Math.round(W * k), gh = Math.round(H * k);
    if (gc.width !== gw || gc.height !== gh){ gc.width = gw; gc.height = gh; }
    const a = seg(t, C0, 1.25), run = seg(t, 1.15, 2.7);   /* it falls, then runs down the canvas more slowly */
    gl.viewport(0, 0, gw, gh); gl.uniform4f(U.box, L, Y, w, ah); gl.uniform2f(U.res, W, H); gl.uniform1f(U.t, t);
    gl.uniform1f(U.hd, lerp(y0 - .1, .22, a * a * .6 + a * .4) + lerp(0, 1.75, run)); gl.uniform1f(U.tl, lerp(y0 - .5, .42, io(seg(t, 1.8, 2.95)))); gl.uniform1f(U.sp, io(seg(t, 1.05, 2.5)));
    gl.uniform1f(U.cm, io(seg(t, 2.45, 3.6))); gl.uniform1f(U.out1, 1 - io(seg(t, 3.5, C1)));
    gl.drawArrays(gl.TRIANGLES, 0, 3); g.drawImage(gc, 0, 0, W, H);
  }

  /* where there is no WebGL: the same idea, simpler. The colours run down over the canvas */
  const MW = 330, MH = 198, when = new Float32Array(MW * MH), mc = mk(MW, MH), mg = mc.getContext("2d"), px = mg.createImageData(MW, MH); let wet, white;
  function plan(){ for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++){ const v = x / MW; when[y * MW + x] = cl(y / MH * .82 + .09 + .06 * Math.sin(v * 13) + .03 * Math.sin(v * 31 + 2)); } }
  function spread(img, q, soft){
    if (q <= 0) return; const d = px.data; for (let i = 0; i < when.length; i++) d[i * 4 + 3] = Math.max(0, Math.min(255, (q - when[i]) / soft * 255));
    mg.putImageData(px, 0, 0); tg.globalCompositeOperation = "source-over"; tg.clearRect(0, 0, AW, AH); tg.drawImage(img, 0, 0, AW, AH); tg.globalCompositeOperation = "destination-in"; tg.imageSmoothingQuality = "high"; tg.drawImage(mc, 0, 0, AW, AH); ag.drawImage(tmp, 0, 0);
  }
  function paint(){
    const q = seg(t, C0, C1); if (q >= 1 || (U && t > 3.4)) return ag.drawImage(im.art, 0, 0, AW, AH);
    ag.drawImage(white, 0, 0); if (!U){ spread(wet, q * 1.5, .07); spread(im.art, q * 1.75 - .45, .3); }
  }

  /* the frame closes around the painting as it goes up on the wall: four mitred sides (top, right, bottom, left) and the dark gap inside */
  function frame4(F, x, y, w, h, b){
    if (b < .3) return; const X = x + w, Y = y + h, q = [[x, y, X, y, X + b, y - b, x - b, y - b], [X, y, X, Y, X + b, Y + b, X + b, y - b], [x, Y, X, Y, X + b, Y + b, x - b, Y + b], [x, y, x, Y, x - b, Y + b, x - b, y - b]];
    g.save(); g.globalAlpha = 1 - bare; q.forEach((p, i) => { g.fillStyle = flip && i % 2 ? F[4 - i] : F[i]; g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < 8; k += 2) g.lineTo(p[k], p[k + 1]); g.closePath(); g.fill(); });
    const d = Math.max(1, b * .28); g.strokeStyle = "#17120d"; g.lineWidth = d; g.strokeRect(x + d / 2, y + d / 2, w - d, h - d); g.restore();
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
    if (bare >= 1) return; const gone = io(bare);
    const hop = Math.sin(Math.PI * h) * H * .035, w = lerp(S.w, E.w, h) * (1 - .24 * gone), x = lerp(S.x, E.x, h) - bareD * gone * E.w * .62, y = lerp(S.y, E.y, h) - hop, ah = w * .6, L = x - w / 2, Y = y - ah / 2;
    paint(); g.save(); g.globalAlpha = 1 - bare;
    g.save(); g.shadowColor = `rgba(45,28,14,${lerp(.34, .5, h)})`; g.shadowBlur = lerp(38, 20, h) * D; g.shadowOffsetX = (flip ? -1 : 1) * lerp(6, 9, h) * D; g.shadowOffsetY = lerp(22, 12, h) * D; g.fillStyle = "#cdbfa8"; g.fillRect(L, Y, w, ah); g.restore();
    g.drawImage(art, L, Y, w, ah);
    g.strokeStyle = "rgba(255,250,240,.35)"; g.lineWidth = 1; g.strokeRect(L + .5, Y + .5, w - 1, ah - 1); g.restore();
    const F = stage.gkFrame; if (F) frame4(F, L, Y, w, ah, Math.max(2.5, w * 2.8 / 150) * io(seg(t, 3.45, 4.3)));
    if (U && t > C0 && t < C1) pour(L, Y, w, ah);
  }

  function text(){ for (const el of T) el.classList.toggle("on", t >= +el.dataset.from && t <= +el.dataset.to); }
  const asked = {}, roomNow = () => (phone ? im.roomP : im.room) || im.room || im.roomP;
  function size(){
    W = stage.clientWidth; H = stage.clientHeight; phone = narrow.matches; D = Math.min(devicePixelRatio || 1, 2); flip = !phone && document.documentElement.dir === "rtl";
    cv.width = W * D; cv.height = H * D;
    const want = phone ? "roomP" : "room"; if (!im[want] && !asked[want]){ asked[want] = 1; load(want, want === "room" ? "room.webp" : "room-p.webp").then(size); }
    const R = roomNow(), k = Math.max(W / R.naturalWidth, H / R.naturalHeight), rw = R.naturalWidth * k, rh = R.naturalHeight * k;
    room = {w: rw, h: rh, x: (W - rw) / 2, y: phone ? Math.max(H - rh, Math.min(0, H * .7 - rh * .745)) : (H - rh) * .55};   /* phone: the whole sofa sits at the bottom of the square */
    const ex = room.x + rw * (phone ? .5 : .505);
    /* S: the canvas at the start, E: on the wall */
    E = {x: flip ? W - ex : ex, y: room.y + rh * (phone ? .5 : .38), w: rw * (phone ? .58 : .36)};
    S = phone ? {w: Math.min(W * .7, H * .72), x: W / 2, y: H * .36} : {w: Math.min(W * .41, H * .95), x: W * (flip ? .37 : .63), y: H * .48};
    stage.style.setProperty("--tt", S.y + S.w * .3 + H * .06 + "px");
    /* where the other paintings hang, and how big a centimetre is there */
    const f = room.y + rh * (phone ? .72 : .625);
    const sofa = room.y + rh * .745, words = 100; if (phone){ E.w = Math.min(rw * .56, (sofa - words - 34) / .6); E.y = (words + sofa) / 2; }   /* phone: halfway between the words and the sofa */
    stage.gkWall = {x: E.x, y: E.y, cm: E.w / 150, floor: f, top: phone ? 108 : 18, maxW: phone ? W * .8 : W * .42};
    stage.dispatchEvent(new Event("gk-wall")); dirty = true;
  }
  function done(){ if (hung) return; hung = true; setTimeout(() => { stage.classList.add("hung"); if (stage.ongkhung) stage.ongkhung(); }, RM ? 0 : 2000); }
  /* the first painting slides away to the side, or comes back in from it */
  stage.addEventListener("gk-bare", e => { const o = e.detail; if (o.to !== bareTo) bareD = o.to ? o.d : -o.d; bareTo = o.to; });
  function frame(now){
    requestAnimationFrame(frame); const dt = Math.min(60, now - tl); tl = now; if (!seen) return;
    const live = t < END || bare !== bareTo; if (t < END){ t += dt / 1000 * PACE; if (t >= END){ t = END; done(); } }
    if (bare !== bareTo) bare = RM ? bareTo : bareTo > bare ? Math.min(bareTo, bare + dt / 620) : Math.max(bareTo, bare - dt / 620);
    if (live || dirty){ dirty = false; draw(); text(); }
  }
  Promise.all([load("art", "art.webp"), narrow.matches ? load("roomP", "room-p.webp") : load("room", "room.webp")]).then(() => {
    const s = mk(13, 8); s.getContext("2d").drawImage(im.art, 0, 0, 13, 8); wet = mk(AW, AH); const wg = wet.getContext("2d"); wg.imageSmoothingQuality = "high"; wg.drawImage(s, 0, 0, AW, AH); wg.fillStyle = "rgba(255,240,214,.2)"; wg.fillRect(0, 0, AW, AH);
    white = mk(AW, AH); const lg = white.getContext("2d"); lg.fillStyle = "#fbf9f5"; lg.fillRect(0, 0, AW, AH);
    for (let y = 0; y < AH; y += 3){ lg.fillStyle = `rgba(120,105,85,${.015 + rnd() * .03})`; lg.fillRect(0, y, AW, 1); } for (let x = 0; x < AW; x += 3){ lg.fillStyle = `rgba(120,105,85,${.015 + rnd() * .03})`; lg.fillRect(x, 0, 1, AH); }
    plan(); setupGL(); size(); if (RM){ t = END; done(); }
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
