/* GK Gallery, trial version: the opening scene (white canvas → a wave of colour → the painting → the wall above the sofa), smooth scrolling and small touches.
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

/* ---------- the scene: a white canvas, a wave of colour comes in from the side and leaves the painting on it, then it goes up on the wall above the sofa ---------- */
const sec = $("#story"), stage = $("#stage"), cv = $("#scene");
if (sec && cv){
  const g = cv.getContext("2d"), T = [...document.querySelectorAll("#story [data-from]")];
  const im = {}, load = (k, src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { im[k] = i; ok(); }; i.onerror = no; i.src = "/try/" + src; });
  let W = 0, H = 0, D = 1, phone = false, flip = false, S, E, room, t = .3, bare = 0, bareTo = 0, hung = false, tl = 0, seen = true, dirty = true;
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const AW = 880, AH = 528, art = mk(AW, AH), ag = art.getContext("2d"), tmp = mk(AW, AH), tg = tmp.getContext("2d");
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /* seconds: the wave, the painting settles out of it, the way up to the wall, the end */
  const C0 = .45, C1 = 3.9, H0 = 3.7, H1 = 5.1, END = 5.1, PACE = 1.75;   /* PACE: how much faster than these seconds it plays; the painting is up in under 3 s */
  const BAND = [.62, .30];   /* where the gold in the painting meets its left and right edges: the wave comes in there */

  /* the wave: a small WebGL picture in the painting's own colours. x runs from the edge where it comes in (0) to the far edge (1), y from top (0) to bottom (1) */
  const gc = document.createElement("canvas"), gl = gc.getContext("webgl", {alpha: true, premultipliedAlpha: true, antialias: false}); let U = null;
  const FRAG = `precision highp float;varying vec2 v;uniform sampler2D A;uniform vec4 box;uniform vec2 res;uniform float t,hd,tl,ov,cm,x0,ce,dir,out1;
  float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float ns(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h1(i),h1(i+vec2(1,0)),q.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),q.x),q.y);}
  float fb(vec2 p){return ns(p)*.55+ns(p*2.1+3.7)*.3+ns(p*4.3+9.1)*.15;}
  float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
  const float R=1.6667;
  float mid(float x){return ce+(.5-ce)*smoothstep(0.,.7,x)*.6+.09*sin(x*4.6+t*2.6)*(1.-smoothstep(.2,.9,x));}
  float front(vec2 p){float y=p.y-mid(p.x);return hd-p.x+.26*(ns(vec2(p.y*2.4+1.3,t*.9))-.5)+.04*(ns(vec2(p.y*6.,t*1.4+4.))-.5)-.30*y*y;}
  float dist(vec2 p){
    float y=p.y-mid(p.x),b=.45+.07*sin(p.x*7.+t*3.1)+.05*(ns(vec2(p.x*5.-t*1.5,y>0.?2.:7.))-.5)+smoothstep(-.12,.55,p.x)*1.7+(1.-ov)*2.2*smoothstep(-.12,.12,p.x);
    float d=sm(front(p)*R,b-abs(y),.16),e=1.-smoothstep(0.,.55,p.x);
    if(ov>0.)d=sm(d,.17*ov*e+max(0.,.06-p.x)*max(0.,.06-p.x)*9.-max(-p.y,p.y-1.)+(1.-e*ov)*.05,.012+.16*e*ov);
    /* drops thrown ahead of the wave */
    for(int i=0;i<7;i++){float k=float(i),r=h1(vec2(k,2.7)),r2=h1(vec2(k,6.1));vec2 c=vec2(hd-.10+(.05+.20*r)*(1.+.5*sin(t*2.+k)),ce+.16+(r2-.5)*1.05+.05*sin(t*3.+k*2.));
      vec2 g=(p-c)*vec2(R,1.);g.x*=.72;float w=(.012+.022*h1(vec2(k,9.3)))*(1.-smoothstep(.85,1.2,hd));d=-sm(-d,length(g)-w,.05);}
    return p.x>0.?d:sm(d,(p.x-tl-.10*(ns(vec2(p.y*3.,t+8.))-.5)-1.3*y*y)*R,.12);}
  float str(vec2 p){float y=p.y-mid(p.x);vec2 w=vec2(p.x*1.15-t*.85,y*4.6);w.y+=1.3*(fb(vec2(p.x*1.8-t*.55,y*2.2))-.5)+.5*sin(p.x*6.-t*2.4);return fb(w);}
  float hgt(vec2 p){float e=clamp(dist(p)/.13,0.,1.);float b=.075*sqrt(max(0.,1.-(1.-e)*(1.-e)));
    return b+e*(1.-cm)*(.072*(str(p)-.5)+.014*sin(p.x*7.-t*3.4+p.y*2.5));}
  void main(){
    vec2 px=vec2(v.x,1.-v.y)*res,q=(px-box.xy)/box.zw;vec2 p=vec2(dir>0.?1.-q.x:q.x,q.y);
    float an=1.5/box.w,over=max(-p.y,p.y-1.)-.30*ov*(1.-smoothstep(.0,.6,p.x)),far=p.x-1.;
    float clip=p.x<0.?1.:smoothstep(an,-an,max(over,far*R));
    float d=dist(p),a=smoothstep(0.,an*1.6,d)*clip;
    vec2 so=vec2(-.030,-.045);float sh=smoothstep(-.05,.05,dist(p+so))*(p.x+so.x<0.?1.:smoothstep(.04,-.04,max(max(-p.y-so.y,p.y+so.y-1.)-.30*ov*(1.-smoothstep(0.,.6,p.x)),far*R)))*.30*(1.-cm);
    if(a<=0.){gl_FragColor=vec4(vec3(.23,.15,.09)*sh,sh)*out1;return;}
    float y=p.y-mid(p.x),n=str(p),n2=fb(vec2(p.x*2.6-t*.8,y*9.+n*3.));
    /* the sea: the painting's gold, brown and cream pulled out along the flow */
    float gx=p.x*.42-t*.13+.25*n,gu=abs(fract(gx*.5+.35)*2.-1.),gy=mix(.62,.30,gu)+y*.42+(n-.5)*.62;
    vec3 sea=texture2D(A,vec2(gu,gy),.8).rgb;sea=mix(sea,sea*sea*1.12,.18);
    sea=mix(sea,vec3(.99,.965,.92),smoothstep(.60,.74,n2)*.75);sea=mix(sea,vec3(.80,.60,.27),smoothstep(.035,.0,abs(n-.47))*.55);
    /* the painting settles out of it, first where the wave came in */
    float m=smoothstep(0.,1.,cm*1.9-clamp(p.x,0.,1.)*.45-n*.45);vec2 w=(vec2(n,n2)-.5)*vec2(.30,.42)*(1.-m);
    vec3 c=mix(sea,texture2D(A,clamp(q+w,.002,.998),1.5*(1.-m)-.6).rgb,smoothstep(.15,.85,m));float wet=1.-m;
    /* foam on the leading edge */
    float f=front(p)*R,wv=fb(vec2(f*3.2-t*.6+n*1.6,p.y*2.6+n*2.));
    float lines=pow(1.-abs(sin((f*7.+n*5.+wv*4.)-t*.8)),5.)*exp(-max(f,0.)*1.5),rim=smoothstep(.075,.0,d);
    float fo=max(lines*.85,rim*(p.x<0.?.55:exp(-max(f,0.)*4.)));fo=max(fo,.5*smoothstep(.58,.74,n2));c=mix(c,vec3(1.,.988,.96),clamp(fo,0.,1.)*wet*.92);
    float e=.006,h0=hgt(p);vec3 N=normalize(vec3(-(hgt(p+vec2(e/R,0.))-h0)/e,-(hgt(p+vec2(0.,e))-h0)/e,1.));
    vec3 L=normalize(vec3(.42,-.66,.62));float df=dot(N,L)/L.z;
    c*=mix(vec3(1.),mix(vec3(.70,.57,.45),vec3(1.05),clamp((df-.25)/.75,0.,1.)),wet);
    vec3 H=normalize(L+vec3(0.,0.,1.));c+=pow(max(dot(N,H),0.),90.)*.55*wet*vec3(1.,.96,.86);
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
    U = {}; for (const n of ["box", "res", "t", "hd", "tl", "ov", "cm", "x0", "ce", "dir", "out1"]) U[n] = gl.getUniformLocation(pr, n);
    gc.addEventListener("webglcontextlost", () => { U = null; });
  }
  function wave(L, Y, w, ah){
    const right = !flip, x0 = -(right ? W - L - w : L) / w, k = phone ? 1.3 : Math.min(1, 1000 / W), gw = Math.round(W * k), gh = Math.round(H * k);
    if (gc.width !== gw || gc.height !== gh){ gc.width = gw; gc.height = gh; }
    const a = seg(t, C0, 2.6), b = seg(t, 1.75, 3.05), c = io(seg(t, 2.35, 3.55));
    gl.viewport(0, 0, gw, gh); gl.uniform4f(U.box, L, Y, w, ah); gl.uniform2f(U.res, W, H); gl.uniform1f(U.t, t); gl.uniform1f(U.x0, x0);
    gl.uniform1f(U.hd, lerp(x0 - .25, 1.55, lerp(a, io(a), .55))); gl.uniform1f(U.tl, lerp(x0 - .7, .14, io(b))); gl.uniform1f(U.ov, 1 - io(seg(t, 1.5, 2.25))); gl.uniform1f(U.cm, c);
    gl.uniform1f(U.ce, BAND[right ? 1 : 0]); gl.uniform1f(U.dir, right ? 1 : -1); gl.uniform1f(U.out1, 1 - io(seg(t, 3.5, C1)));
    gl.drawArrays(gl.TRIANGLES, 0, 3); g.drawImage(gc, 0, 0, W, H);
  }

  /* where there is no WebGL: the same idea, simpler. The colours wash over the canvas from the side */
  const MW = 330, MH = 198, when = new Float32Array(MW * MH), mc = mk(MW, MH), mg = mc.getContext("2d"), px = mg.createImageData(MW, MH); let wet, white;
  function plan(){ for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++){ const v = y / MH; when[y * MW + x] = cl((1 - x / MW) * .82 + .09 + .06 * Math.sin(v * 7) + .03 * Math.sin(v * 19 + 2)); } }
  function spread(img, q, soft){
    if (q <= 0) return; const d = px.data; for (let i = 0; i < when.length; i++) d[i * 4 + 3] = Math.max(0, Math.min(255, (q - when[i]) / soft * 255));
    mg.putImageData(px, 0, 0); tg.globalCompositeOperation = "source-over"; tg.clearRect(0, 0, AW, AH); tg.drawImage(img, 0, 0, AW, AH); tg.globalCompositeOperation = "destination-in"; tg.imageSmoothingQuality = "high"; tg.drawImage(mc, 0, 0, AW, AH); ag.drawImage(tmp, 0, 0);
  }
  function paint(){
    const q = seg(t, C0, C1); if (q >= 1 || (U && t > 3.4)) return ag.drawImage(im.art, 0, 0, AW, AH);
    ag.drawImage(white, 0, 0); if (!U){ spread(wet, q * 1.5, .07); spread(im.art, q * 1.75 - .45, .3); }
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
    if (U && t > C0 && t < C1) wave(L, Y, w, ah);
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
    S = phone ? {w: Math.min(W * .7, H * .72), x: W / 2, y: H * .38} : {w: Math.min(W * .41, H * .95), x: W * (flip ? .37 : .63), y: H * .48};
    stage.style.setProperty("--tt", S.y + S.w * .3 + H * .06 + "px");
    /* where the other paintings hang, and how big a centimetre is there */
    const f = room.y + rh * (phone ? .655 : .625);
    if (phone) E.y = Math.max(E.y, Math.max(H * .3, 178) + E.w * .3);   /* clear of the button above it */
    stage.gkWall = {x: E.x, y: E.y, cm: E.w / 150, floor: f, top: phone ? Math.max(H * .3, 178) : 18, maxW: phone ? W * .8 : W * .42};
    stage.dispatchEvent(new Event("gk-wall")); dirty = true;
  }
  function done(){ if (hung) return; hung = true; setTimeout(() => { stage.classList.add("hung"); if (stage.ongkhung) stage.ongkhung(); }, RM ? 0 : 1500); }
  stage.addEventListener("gk-bare", e => { bareTo = e.detail; });
  function frame(now){
    requestAnimationFrame(frame); const dt = Math.min(60, now - tl); tl = now; if (!seen) return;
    const live = t < END || bare !== bareTo; if (t < END){ t += dt / 1000 * PACE; if (t >= END){ t = END; done(); } }
    if (bare !== bareTo) bare = RM ? bareTo : bareTo > bare ? Math.min(bareTo, bare + dt / 420) : Math.max(bareTo, bare - dt / 420);
    if (live || dirty){ dirty = false; draw(); text(); }
  }
  Promise.all([load("art", "art.webp"), innerWidth < 760 || innerWidth / innerHeight < .9 ? load("roomP", "room-p.webp") : load("room", "room.webp")]).then(() => {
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
