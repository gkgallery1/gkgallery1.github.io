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

/* ---------- the scene ---------- */
const sec = $("#story"), stage = $("#stage"), cv = $("#scene");
if (sec && cv){
  const g = cv.getContext("2d"), T = [...document.querySelectorAll("#story [data-from]")];
  const im = {}, load = (k, src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { im[k] = i; ok(); }; i.onerror = no; i.src = "/try/" + src; });
  let W = 0, H = 0, D = 1, phone = false, flip = false, O, S, E, room, p = 0, run = 0, bare = 0, bareTo = 0, hung = false, tl = 0, seen = true, dirty = true;
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const AW = 880, AH = 528, art = mk(AW, AH), ag = art.getContext("2d"), m1 = mk(AW / 2, AH / 2), m2 = mk(AW / 2, AH / 2), tmp = mk(AW, AH), tg = tmp.getContext("2d");
  let wet, linen;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* the wet paint: a small WebGL picture. Colours are the painting's own, pulled down into streaks; the brush then gathers them into the painting */
  const HIT = .52, gc = mk(AW, AH), gl = gc.getContext("webgl", {alpha: true, premultipliedAlpha: true, antialias: false}); let U = null, texs = [];
  const FRAG = `precision highp float;varying vec2 u;uniform sampler2D A,M,K;uniform float f,t,l,d;
  float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float ns(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h1(i),h1(i+vec2(1,0)),q.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),q.x),q.y);}
  float fb(vec2 p){return ns(p)*.55+ns(p*2.1+3.7)*.3+ns(p*4.3+9.1)*.15;}
  float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
  const float R=1.6667;
  float sd(vec2 q){
    float x0=${HIT}*R,D=abs(q.x-x0)/R;
    float s=q.y-(-.09+.17*smoothstep(0.,.35,f*1.25-D*1.15)+max(0.,f*1.15-.42-D*.35)*1.35+(ns(vec2(q.x*3.4,2.))-.5)*.13*smoothstep(.1,.5,f));
    for(int i=0;i<13;i++){float n=float(i),r=h1(vec2(n,3.1)),r2=h1(vec2(n,8.7));float c=(n+.5+(r-.5)*.7)/13.;if(i==6)c=${HIT};
      float e=abs(c-${HIT}),k=clamp((f-e*.95)/.95,0.,1.);k=1.-pow(1.-k,1.7);if(k<=0.)continue;
      float len=k*(i==6?1.35:(.35+r2*.95))-.05,w=(i==6?.034:.009+r*.021)*smoothstep(0.,.12,k);
      float y=q.y-len;w*=1.+.38*exp(-y*y/.0022)+.9*exp(-max(q.y,0.)*13.);
      s=sm(s,length(vec2(q.x-c*R-(ns(vec2(q.y*3.,n))-.5)*.012,max(y,0.)))-w,.05);}
    return s;}
  float hgt(vec2 q){float i=-sd(q),e=clamp(i/.05,0.,1.);float h=.032*sqrt(max(0.,1.-(1.-e)*(1.-e)));
    vec2 v=q/vec2(R,1.);float m=texture2D(M,v).a,k=texture2D(K,v).a;
    h+=.022*e*(1.-m)*(fb(vec2(q.x*7.+fb(q*2.)*1.2,q.y*1.5-f*2.4-t*.10))-.5);
    vec2 g=vec2(q.x*.97-q.y*.22,q.y+q.x*.13);
    h+=m*(1.-.7*k)*(.0036*(ns(vec2(g.x*3.,g.y*95.))-.5)+.0022*(ns(vec2(g.x*5.+4.,g.y*210.))-.5))+.012*m*(1.-m);
    h+=.010*m*dot(texture2D(A,v,1.).rgb,vec3(.3,.5,.2));
    return h;}
  void main(){
    vec2 q=vec2(u.x*R,u.y);float s=sd(q),a=smoothstep(.002,-.003,s);
    float sh=smoothstep(.028,-.012,sd(q-vec2(.010*l,.016)))*.34;
    if(a<=0.){gl_FragColor=vec4(vec3(.23,.15,.09)*sh,sh);return;}
    float m=texture2D(M,u).a,k=texture2D(K,u).a;
    vec2 w=vec2(fb(vec2(q.x*2.6,q.y*1.3-f*.9-t*.03)),fb(vec2(q.x*2.9+7.,q.y*.9-f*.7)))-.5;
    vec3 st=texture2D(A,vec2(u.x+w.x*.20,.50+(u.y-.5)*.22+w.y*.85),1.1).rgb;
    float ve=smoothstep(.55,.9,sin((q.x+w.x*.55)*46.+w.y*9.)*.5+.5);
    vec3 be=mix(vec3(.835,.70,.545),vec3(.72,.52,.24),ve*.75);be=mix(be,vec3(.93,.84,.72),smoothstep(.1,.35,w.y));
    st=mix(be,st,smoothstep(.05,.34,abs(u.x-${HIT})+u.y*.16+w.x*.25+max(0.,f-.8)*.45-.04));
    vec3 ar=texture2D(A,u+w*.13*(1.-k)*vec2(1.,1.3),2.*(1.-k)).rgb;
    vec3 c=mix(st,ar,m);
    float e=.0032,h0=hgt(q);vec3 N=normalize(vec3(-(hgt(q+vec2(e,0.))-h0)/e,-(hgt(q+vec2(0.,e))-h0)/e,1.));
    vec3 L=normalize(vec3(-.52*l,-.62,.62));float wet=1.-.72*k;
    float df=dot(N,L)/L.z;float sd2=clamp(df,.45,1.4);c*=mix(vec3(1.),mix(vec3(.80,.66,.52),vec3(1.),clamp((sd2-.45)/.55,0.,1.))*max(1.,1.+(sd2-1.)*.55),.85);
    float gd=smoothstep(.16,.42,c.r-c.b);
    vec3 H=normalize(L+vec3(0.,0.,1.));float sp=pow(max(dot(N,H),0.),70.);
    vec3 r=reflect(vec3(0.,0.,-1.),N);vec2 b=abs(r.xy-vec2(-.42*l,-.46))-vec2(.16,.2);float win=smoothstep(.12,-.06,max(b.x,b.y));
    c+=(sp*.55+win*.34)*wet*mix(vec3(1.,.985,.95),vec3(1.,.86,.55),gd);
    c+=gd*vec3(.16,.11,.03)*max(0.,df-.95)*wet;
    c*=mix(vec3(1.),vec3(.86,.76,.64),pow(1.-N.z,2.));
    c=mix(c,texture2D(A,u,-1.).rgb,d);
    gl_FragColor=vec4(c*a+vec3(.23,.15,.09)*sh*(1.-a),a+sh*(1.-a));}`;
  function setupGL(){
    if (!gl) return;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}")); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    texs = ["A", "M", "K"].map((n, i) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, i ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); gl.uniform1i(gl.getUniformLocation(pr, n), i); return x; });
    const pot = mk(1024, 512), pg = pot.getContext("2d"); pg.imageSmoothingQuality = "high"; pg.drawImage(im.art, 0, 0, 1024, 512);
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pot); gl.generateMipmap(gl.TEXTURE_2D);
    U = {}; for (const n of ["f", "t", "l", "d"]) U[n] = gl.getUniformLocation(pr, n);
    gc.addEventListener("webglcontextlost", () => { U = null; });
  }
  let blank = false;
  function wetPaint(f, time, q, dry){
    if (!U){ ag.save(); ag.globalAlpha = cl(f); ag.drawImage(wet, 0, 0); ag.restore(); if (q > 0){ mask(m2, q); layer(im.art, m2); } return; }
    const gw = phone ? 660 : AW, gh = phone ? 396 : AH; if (gc.width !== gw){ gc.width = gw; gc.height = gh; }
    if (q > 0 || !blank){ mask(m1, q); mask(m2, q - .2); [m1, m2].forEach((m, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m); }); blank = q <= 0; }
    gl.viewport(0, 0, gw, gh); gl.uniform1f(U.f, f); gl.uniform1f(U.t, time % 600); gl.uniform1f(U.l, flip ? -1 : 1); gl.uniform1f(U.d, dry);
    gl.drawArrays(gl.TRIANGLES, 0, 3); ag.drawImage(gc, 0, 0, AW, AH);
  }

  /* the brush goes left and right down the canvas; every row is a bundle of bristles with ragged ends */
  const ROWS = 5, BR = [];
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < 40; i++){ const o = (i + .5) / 40 * 2 - 1; BR.push({r, o: o * .86 + (rnd() - .5) * .05, w: Math.abs(o) > .8 ? 1.4 + rnd() * 2 : 3.4 + rnd() * 3.6, a: rnd() * .07, b: rnd() * .06, f: rnd() * 6}); }
  const rowY = (r, u) => lerp(-.04, 1.04, (r + .5) / ROWS) - (u - .5) * .2 + Math.sin(u * 5.2 + .6) * .045;   /* the strokes follow the sweep of the painting */
  function brushAt(q){ const k = cl(q) * ROWS, r = Math.min(ROWS - 1, k | 0), f = io(k - r), u = lerp(-.1, 1.1, r % 2 ? 1 - f : f), nx = r + 1 < ROWS ? rowY(r + 1, r % 2 ? 0 : 1) : 0, e = seg(k - r, .86, 1); return {u, y: r + 1 < ROWS ? lerp(rowY(r, u), nx, e * e * .5) : rowY(r, u), dir: r % 2 ? -1 : 1}; }
  function mask(c, q){
    const x = c.getContext("2d"), w = c.width, h = c.height; x.clearRect(0, 0, w, h); if (q <= 0) return;
    x.strokeStyle = "#000"; x.lineCap = "round"; const k = q * ROWS;
    for (const b of BR){
      const f = io(cl(k - b.r)); if (f <= 0) continue;
      const a = -.1 + b.a, z = Math.min(1.1 - b.b * .3, lerp(-.1, 1.1, f) - b.b * (f < 1 ? 1 : 0)); if (z <= a) continue;
      x.lineWidth = b.w * h / 264; x.beginPath();
      for (let i = 0; i <= 10; i++){ const s = lerp(a, z, i / 10), u = b.r % 2 ? 1 - s : s, y = (rowY(b.r, u) + b.o / ROWS * .98 + Math.sin(u * 9 + b.f) * .004) * h; i ? x.lineTo(u * w, y) : x.moveTo(u * w, y); }
      x.stroke();
    }
    const full = seg(q, .93, 1.05); if (full > 0){ x.globalAlpha = full; x.fillRect(0, 0, w, h); x.globalAlpha = 1; }
  }
  function layer(img, m){ tg.globalCompositeOperation = "source-over"; tg.clearRect(0, 0, AW, AH); tg.drawImage(img, 0, 0, AW, AH); tg.globalCompositeOperation = "destination-in"; tg.drawImage(m, 0, 0, AW, AH); ag.drawImage(tmp, 0, 0); }
  function paintArt(p, time){
    const q = seg(p, .45, .73) * 1.26, dry = io(seg(p, .72, .79));
    if (dry >= 1) ag.drawImage(im.art, 0, 0, AW, AH);
    else { ag.drawImage(linen, 0, 0); const f = seg(p, .062, .43) * 1.5; if (f > 0) wetPaint(f, time, q, dry); }
    const s = seg(p, .74, .82); if (s > 0 && s < 1){ const x = lerp(-.4, 1.4, s) * AW, l = ag.createLinearGradient(x - 160, 0, x + 160, 90); l.addColorStop(0, "rgba(255,248,230,0)"); l.addColorStop(.5, "rgba(255,248,230,.3)"); l.addColorStop(1, "rgba(255,248,230,0)"); ag.fillStyle = l; ag.fillRect(0, 0, AW, AH); }
  }

  /* the can and the ribbon of paint are one photo. The ribbon is drawn row by row, so it can flow, sway, start and thin out */
  const LIP = 492, LAND = 780, AX = 200, RB = 664, edge = [];
  function ribbonEdges(){
    const w = im.can.naturalWidth, h = im.can.naturalHeight, c = mk(w, h), x = c.getContext("2d", {willReadFrequently: true}); x.drawImage(im.can, 0, 0); const d = x.getImageData(0, 0, w, h).data;
    for (let y = LIP - 4; y < h; y++){ let l = -1, r = -1; for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 110){ if (l < 0) l = i; r = i; } edge[y] = l < 0 ? edge[y - 1] : [l, r + 1]; }
  }
  function ribbon(k, head, tail, time){
    const end = lerp(LIP, LAND + 14, head), step = 2.5;
    for (let pass = 0; pass < 2; pass++){
      const ph = (time * .55 + pass * .5) % 1, al = pass ? 1 - Math.abs(ph * 2 - 1) : 1;
      for (let y = LIP - 2; y < end; y += step){
        const n = (y - LIP) / (LAND - LIP), ry = lerp(LIP, RB, cl(n)), sy = cl(ry - (ph - .5) * 60 * cl(n * 3), LIP, RB), e = edge[ry | 0], o = edge[sy | 0];
        let hw = Math.max((e[1] - e[0]) / 2, 16 + Math.sin(y * .03 - time * 3) * 1.6); const cx = (e[0] + e[1]) / 2 + Math.sin(time * 2.1 - y * .011) * 4 * n * n;
        if (head < 1) hw *= Math.sqrt(cl((end - y) / 46));
        hw *= cl(1.25 - tail * (1.9 - n * .6)); if (hw < .8) continue;
        g.globalAlpha = al * cl((LAND + 14 - y) / 16);
        g.drawImage(im.can, o[0] + 1, sy, o[1] - o[0] - 2, 1.5, (cx - hw) * k, y * k, hw * 2 * k, step * k + .8);
      }
    }
    g.globalAlpha = 1;
  }

  function draw(time){
    g.setTransform(D, 0, 0, D, 0, 0);
    const h = io(seg(p, .81, .95)), cam = io(seg(p, .37, .48)), lift = 1 - h, z = lerp(1.16, 1, h);
    /* the wall; the home comes up from below as the painting goes up on it */
    const rw = room.w * z, rh = room.h * z, rx = room.x - (rw - room.w) * .5, ry = room.y + lift * H * (phone ? .5 : .4), R = roomNow();
    g.save(); if (flip){ g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(R, rx, ry, rw, rh);
    if (ry > 0){ g.save(); g.translate(0, ry + 1); g.scale(1, -1); g.drawImage(R, rx, 0, rw, rh); g.restore(); }
    g.restore();
    if (lift > 0){ const v = g.createRadialGradient(S.x, H * .42, S.w * .1, S.x, H * .42, Math.max(W, H) * .85); v.addColorStop(0, `rgba(250,238,219,${.56 * lift})`); v.addColorStop(1, "rgba(244,230,208,0)"); g.fillStyle = v; g.fillRect(0, 0, W, H); }

    /* the painting */
    const hop = Math.sin(Math.PI * h) * H * .035, drop = Math.sin(seg(p, .945, .995) * Math.PI) * 3;
    const aw = lerp(O.w, S.w, cam), w = lerp(aw, E.w, h), x = lerp(lerp(O.x, S.x, cam), E.x, h), y = lerp(lerp(O.y, S.y, cam), E.y, h) - hop + drop, ah = w * .6, L = x - w / 2, Y = y - ah / 2;
    if (bare < 1) paintArt(p, time);
    /* the other brushes, waiting behind the canvas */
    const up = out(seg(p, .03, .1)) * (1 - io(seg(p, .37, .44)));
    if (up > 0){ const m = flip ? -1 : 1, tw = w * (phone ? .33 : .29), th = tw * im.brushes.naturalHeight / 556, tx = x - m * w * (phone ? .31 : .3);
      g.save(); g.translate(tx, Y - th * .8 * up + th * .06); g.rotate(m * .05); g.shadowColor = "rgba(45,28,14,.3)"; g.shadowBlur = 14 * D; g.shadowOffsetX = 9 * D * m; g.shadowOffsetY = 10 * D; g.drawImage(im.brushes, -tw / 2, 0, tw, th); g.restore(); }
    if (bare < 1){ g.save(); g.globalAlpha = 1 - bare; const by = bare * -10;
    g.save(); g.shadowColor = `rgba(45,28,14,${lerp(.34, .5, h)})`; g.shadowBlur = lerp(38, 20, h) * D; g.shadowOffsetX = (flip ? -1 : 1) * lerp(6, 9, h) * D; g.shadowOffsetY = lerp(22, 12, h) * D; g.fillStyle = "#cdbfa8"; g.fillRect(L, Y + by, w, ah); g.restore();
    g.drawImage(art, L, Y + by, w, ah);
    g.strokeStyle = "rgba(255,250,240,.35)"; g.lineWidth = 1; g.strokeRect(L + .5, Y + by + .5, w - 1, ah - 1);
    g.restore(); }

    /* the can */
    const s = flip ? -1 : 1, inn = out(seg(p, 0, .035)), leave = io(seg(p, .37, .47));
    if (leave < 1){
      const hx = x + (HIT - .5) * w * s, k = (O.y - O.w * .3 - 6) / (LAND - 18), ly = Y + 5 - LAND * k - (1 - inn) * H * .7 - leave * H, head = Math.pow(seg(p, .03, .066), 1.6), tail = seg(p, .315, .385);
      g.save(); g.translate(hx, ly); g.scale(s, 1); g.translate(-AX * k, 0);
      const can = shadow => { g.save(); g.translate(AX * k, LIP * k); g.rotate(-leave * .35); g.translate(-AX * k, -LIP * k);
        if (shadow) g.shadowColor = "rgba(45,28,14,.34)"; g.shadowBlur = 34 * D; g.shadowOffsetX = 14 * D * s; g.shadowOffsetY = 26 * D;
      g.drawImage(im.can, 0, 0, im.can.naturalWidth, LIP, 0, 0, im.can.naturalWidth * k, LIP * k);
        g.shadowColor = "transparent"; g.translate(398 * k, 238 * k); g.scale(s, 1); g.rotate(-.426 * s); g.globalCompositeOperation = "multiply"; g.drawImage(im.logo, -62 * k, -51 * k, 124 * k, 103 * k); g.restore(); };   /* her logo on the label, never mirrored */
      can(true); if (head > 0 && tail < 1){ ribbon(k, head, tail, time); can(false); } g.restore();
    }
    /* the brush */
    const bi = out(seg(p, .4, .455)), bo = io(seg(p, .725, .8));
    if (bi > 0 && bo < 1){
      const b = brushAt(seg(p, .45, .73) * 1.26), bl = S.w * .8, bk = bl / im.brush.naturalHeight, sx = L + (flip ? 1 - b.u : b.u) * w, sy = Y + cl(b.y, 0, 1) * ah;
      const ax = lerp(W * (flip ? -.2 : 1.2), sx, bi) + s * bo * W * .4, ay = lerp(H * .1, sy, bi) - bo * H * .6;
      g.save(); g.translate(ax, ay); g.scale(s, 1); g.rotate(b.dir * s * .13 + Math.sin(p * 90) * .015); g.shadowColor = "rgba(45,28,14,.32)"; g.shadowBlur = 16 * D; g.shadowOffsetX = 8 * D * s; g.shadowOffsetY = 18 * D; g.rotate(Math.PI + .62); g.drawImage(im.brush, -54 * bk, -10 * bk, 108 * bk, bl); g.restore();
    }
  }

  function text(){ for (const el of T) el.classList.toggle("on", p >= +el.dataset.from && p <= +el.dataset.to); }
  const asked = {}, roomNow = () => (phone ? im.roomP : im.room) || im.room || im.roomP;
  function size(){
    W = stage.clientWidth; H = stage.clientHeight; phone = W < 760 || W / H < .9; D = Math.min(devicePixelRatio || 1, 2); flip = !phone && document.documentElement.dir === "rtl";
    cv.width = W * D; cv.height = H * D;
    const want = phone ? "roomP" : "room"; if (!im[want] && !asked[want]){ asked[want] = 1; load(want, want === "room" ? "room.webp" : "room-p.webp").then(size); }
    const R = roomNow(), k = Math.max(W / R.naturalWidth, H / R.naturalHeight), rw = R.naturalWidth * k, rh = R.naturalHeight * k;
    room = {w: rw, h: rh, x: (W - rw) / 2, y: (H - rh) * (phone ? .5 : .55)};
    const ex = room.x + rw * (phone ? .5 : .505);
    E = {x: flip ? W - ex : ex, y: room.y + rh * (phone ? .5 : .38), w: rw * (phone ? .58 : .36)};
    /* O: while the paint pours (closer), S: while the brush paints, E: on the wall */
    const ot = phone ? H * (H < 620 ? .365 : .395) : H * .53, ow = phone ? Math.min(W * .87, H * .56, (H - 196 - ot) / .6) : Math.min(W * .5, H * .95);   /* on a phone the words keep their own strip under the canvas */
    O = {w: ow, x: phone ? W / 2 : W * (flip ? .34 : .66), y: ot + ow * .3};
    S = phone ? {w: Math.min(W * .88, H * .56), x: W / 2, y: H * .45} : {w: Math.min(W * .5, H * .98), x: W * (flip ? .345 : .655), y: H * .55};
    /* where the other paintings hang, and how big a centimetre is there */
    const f = room.y + rh * (phone ? .655 : .625);
    stage.gkWall = {x: E.x, y: E.y, cm: E.w / 150, floor: f, top: phone ? H * .3 : 18, maxW: phone ? W * .8 : W * .42};
    stage.style.setProperty("--py", (phone ? 0 : E.y) + "px"); stage.dispatchEvent(new Event("gk-wall"));
    dirty = true;
  }
  /* seconds → p: the pour, the brush, then the wall */
  const PLAY = [[0, 0], [3.8, .43], [6.7, .8], [8.2, 1]], END = 8.2;
  const at = t => { for (let i = 1; i < PLAY.length; i++) if (t < PLAY[i][0]) return lerp(PLAY[i - 1][1], PLAY[i][1], (t - PLAY[i - 1][0]) / (PLAY[i][0] - PLAY[i - 1][0])); return 1; };
  function done(){ if (hung) return; hung = true; setTimeout(() => { stage.classList.add("hung"); if (stage.ongkhung) stage.ongkhung(); }, RM ? 0 : 1500); }
  stage.addEventListener("gk-bare", e => { bareTo = e.detail; });
  function frame(now){
    requestAnimationFrame(frame); const dt = Math.min(60, now - tl); tl = now; if (!seen) return;
    const live = run < END || bare !== bareTo; if (run < END){ run += dt / 1000; p = at(run); if (run >= END){ p = 1; done(); } }
    if (bare !== bareTo) bare = RM ? bareTo : bareTo > bare ? Math.min(bareTo, bare + dt / 420) : Math.max(bareTo, bare - dt / 420);
    if (live || dirty){ dirty = false; draw(now / 1000); text(); }
  }
  Promise.all([load("can", "can.webp?v=3"), load("brush", "brush.webp?v=3"), load("brushes", "brushes.webp"), load("logo", "../images/logo-mark.png"), load("art", "art.webp"), innerWidth < 760 || innerWidth / innerHeight < .9 ? load("roomP", "room-p.webp") : load("room", "room.webp")]).then(() => {
    wet = mk(AW, AH); const s = mk(26, 16); s.getContext("2d").drawImage(im.art, 0, 0, 26, 16); const wg = wet.getContext("2d"); wg.imageSmoothingQuality = "high"; wg.drawImage(s, 0, 0, AW, AH);
    for (let i = 0; i < 900; i++){ wg.fillStyle = rnd() > .5 ? "rgba(255,248,232,.07)" : "rgba(70,45,25,.06)"; wg.fillRect(rnd() * AW - 60, rnd() * AH, 90 + rnd() * 220, 1 + rnd() * 1.6); }
    linen = mk(AW, AH); const lg = linen.getContext("2d"); lg.fillStyle = "#f0e9dc"; lg.fillRect(0, 0, AW, AH);
    for (let y = 0; y < AH; y += 3){ lg.fillStyle = `rgba(120,95,65,${.03 + rnd() * .05})`; lg.fillRect(0, y, AW, 1); } for (let x = 0; x < AW; x += 3){ lg.fillStyle = `rgba(120,95,65,${.03 + rnd() * .05})`; lg.fillRect(x, 0, 1, AH); }
    ribbonEdges(); setupGL(); size(); if (RM){ p = 1; run = END; done(); }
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
