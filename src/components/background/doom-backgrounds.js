/* Two animated backgrounds for a dark green "doom" theme.
   "sanctum": a Gothic screen with slow living light behind it and a wet stone floor (hero sections).
   "aether":  dark-magic smoke with faint rune rings (content pages).
   mountDoomBackground(element, options) fills the element and returns a function that removes it. */

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

const COMMON = `precision highp float;
uniform vec2 uRes; uniform float uTime, uI, uFloor, uLight;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
`;

const SANCTUM = COMMON + `
vec3 wall(vec2 uv){
  float asp=uRes.x/uRes.y, t=uTime;
  vec2 p=vec2((uv.x-uLight)*max(asp,1.), uv.y-.70);
  float breathe=.9+.1*sin(t*.55)+.04*sin(t*1.3+2.);
  float core=exp(-dot(p*vec2(1.55,1.85),p*vec2(1.55,1.85)))*breathe;
  float warp=fbm(vec2(uv.x*asp*3.,uv.y*1.6-t*.05));
  float glass=fbm(vec2(uv.x*asp*16.+warp*3.,uv.y*2.4-t*.11));          /* rippled glass, slowly pouring */
  float fog=fbm(vec2(p.x*1.7+t*.035,p.y*2.2-t*.03)+warp);
  float hot=exp(-dot(p*vec2(3.3,2.9),p*vec2(3.3,2.9)))*breathe;
  float L=.5*fog*glass+core*(.16+1.2*glass*fog*1.7)+hot*(.3+.55*glass);
  vec3 c=mix(vec3(.004,.013,.008),vec3(.012,.13,.065),smoothstep(.03,.33,L));
  c=mix(c,vec3(.09,.45,.2),smoothstep(.28,.72,L));
  c=mix(c,vec3(.48,.8,.52),smoothstep(.7,1.35,L));
  return c;
}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float asp=uRes.x/uRes.y, t=uTime; vec3 c;
  if(uv.y>uFloor){ c=wall(uv); }
  else{
    float d=(uFloor-uv.y)/uFloor;
    float ripple=noise(vec2(uv.x*asp*30.,uv.y*220.+t*.45))-.5;
    vec2 r=vec2(uv.x+ripple*.014*(.3+d), uFloor+(uFloor-uv.y)*1.7);
    float wet=.45+1.1*noise(vec2(uv.x*asp*14.,uv.y*70.));
    c=wall(r)*(1.-d)*.42*wet+vec3(.002,.008,.005);
  }
  float m=fbm(vec2(uv.x*asp*2.3-t*.06,uv.y*8.+t*.025));
  c+=vec3(.015,.11,.06)*m*m*2.*exp(-pow((uv.y-uFloor)*10.,2.));         /* mist along the floor */
  float v=smoothstep(1.15,.25,length((uv-vec2(uLight,.55))*vec2(1.25,1.05)));
  c*=mix(.3,1.,v)*uI*mix(.8,1.,smoothstep(.5,1.4,asp));
  vec2 k=(uv-vec2(uLight,.47))*vec2(2.4,5.5); c*=1.-.34*exp(-dot(k,k));       /* quieter where text goes */
  gl_FragColor=vec4(c+(hash(gl_FragCoord.xy+fract(t))-.5)/255.,1.);
}`;

const AETHER = COMMON + `
float soft(vec2 p){float v=0.,a=.56;for(int i=0;i<3;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes; float asp=uRes.x/uRes.y, t=uTime;
  vec2 p=vec2((uv.x-.5)*asp,uv.y-.5);
  vec2 q=vec2(soft(p*1.5+vec2(0.,t*.045)),soft(p*1.5+vec2(5.2,-t*.038)));
  vec2 r=vec2(soft(p*1.5+q*2.+vec2(1.7,9.2)+t*.055),soft(p*1.5+q*2.+vec2(8.3,2.8)-t*.045));
  float f=fbm(p*1.3+r*1.9-vec2(0.,t*.05));
  float m=smoothstep(.55,-.55,p.y)*.85+smoothstep(.35,1.,abs(uv.x-.5)*2.)*.4+.08;  /* calm in the middle for text */
  vec3 c=vec3(.004,.011,.008);
  c+=vec3(.012,.2,.105)*pow(f,2.3)*m*3.;
  c+=vec3(.16,.7,.36)*pow(max(0.,1.-abs(f-.52)*5.),3.)*m*(.12+.3*q.x);             /* thin threads */
  c+=vec3(.35,.95,.55)*pow(max(0.,f-.6)*2.6,2.)*m*.35;
  c*=(.9+.1*sin(t*.5))*uI;
  c*=mix(.45,1.,smoothstep(1.3,.3,length(p*vec2(.8,1.1))));
  gl_FragColor=vec4(c+(hash(gl_FragCoord.xy+fract(t))-.5)/255.,1.);
}`;

const FALLBACK = {
  sanctum: "radial-gradient(ellipse 45% 55% at 50% 38%,#1d6b3a,#06200f 55%,#010503 90%)",
  aether: "radial-gradient(ellipse 90% 60% at 50% 110%,#0b3f26,#03120b 55%,#010503 90%)"
};

function makeCanvas(host, extra) {
  const c = document.createElement("canvas");
  c.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:block;" + (extra || "");
  host.appendChild(c);
  return c;
}

function makeShader(canvas, source) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, source));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = name => gl.getUniformLocation(program, name);
  const res = u("uRes"), time = u("uTime"), intensity = u("uI"), floor = u("uFloor"), light = u("uLight");
  return {
    draw(t, o) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(res, canvas.width, canvas.height);
      gl.uniform1f(time, t);
      gl.uniform1f(intensity, o.intensity);
      gl.uniform1f(floor, o.floor);
      gl.uniform1f(light, o.lightX);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    lose() { const e = gl.getExtension("WEBGL_lose_context"); if (e) e.loseContext(); }
  };
}

/* the Gothic screen and floor joints: drawn once, never redrawn until the size changes */
function drawScreen(canvas, W, H, o) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const g = canvas.getContext("2d");
  g.scale(dpr, dpr);
  const base = H * (1 - o.floor);
  const bay = Math.max(84, Math.min(176, H * .17));
  const cx0 = W * o.lightX, first = -Math.ceil(cx0 / bay) - 1, last = Math.ceil((W - cx0) / bay) + 1;

  function paint() {
    const line = (w, pts) => { g.lineWidth = Math.max(.8, bay * w); g.beginPath(); pts(); g.stroke(); };
    const bar = (w, x, y0, y1) => line(w, () => { g.moveTo(x, y0); g.lineTo(x, y1); });
    const arch = (x, spring, half, rise, w) => line(w, () => {
      g.moveTo(x - half, spring);
      g.bezierCurveTo(x - half, spring - rise * .55, x - half * .35, spring - rise * .82, x, spring - rise);
      g.bezierCurveTo(x + half * .35, spring - rise * .82, x + half, spring - rise * .55, x + half, spring);
    });
    const ring = (x, y, r, w) => line(w, () => g.arc(x, y, r, 0, Math.PI * 2));
    const thorn = (x, y, len, up) => {
      g.beginPath(); g.moveTo(x - bay * .035, y); g.lineTo(x, y - len * up); g.lineTo(x + bay * .035, y); g.closePath(); g.fill();
    };
    for (let i = first; i <= last; i++) {
      const x = cx0 + i * bay, edge = x + bay / 2;
      bar(.062, edge, 0, base);
      bar(.02, edge - bay * .11, 0, base); bar(.02, edge + bay * .11, 0, base);
      bar(.016, x, base * .2, base);
      bar(.012, x - bay * .2, base * .28, base * .93); bar(.012, x + bay * .2, base * .28, base * .93);
      for (const [y, rise] of [[.17, .85], [.42, .9], [.86, .62]]) {
        arch(x, base * y, bay * .5, bay * rise, .034);
        arch(x, base * y, bay * .32, bay * rise * .66, .018);
        ring(x, base * y - bay * rise * .34, bay * .11, .018);
        thorn(x, base * y - bay * rise, bay * .24, 1);
        thorn(edge, base * y, bay * .3, 1); thorn(edge, base * y, bay * .3, -1);
        ring(edge, base * y, bay * .11, .022);
      }
      for (let k = 0; k < 9; k++) {                            /* barbs and pointed eyes down the iron */
        const y = base * (.1 + k * .105);
        for (const side of [-1, 1]) {
          line(.012, () => { g.moveTo(edge + side * bay * .11, y + bay * .16); g.quadraticCurveTo(edge + side * bay * .25, y + bay * .03, edge + side * bay * .17, y - bay * .14); });
          line(.01, () => { g.moveTo(edge, y - bay * .13); g.quadraticCurveTo(edge + side * bay * .085, y, edge, y + bay * .13); });
          if (k % 2) line(.009, () => { g.moveTo(x, y); g.quadraticCurveTo(x + side * bay * .06, y - bay * .2, x + side * bay * .2, y - bay * .24); });
        }
      }
      const mid = base * .6;                                   /* tracery band */
      ring(x, mid, bay * .25, .03);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ring(x + dx * bay * .12, mid + dy * bay * .12, bay * .11, .016);
      arch(x, mid + bay * .25, bay * .5, -bay * .42, .022);
      arch(x, mid - bay * .25, bay * .5, bay * .42, .022);
      thorn(x, mid - bay * .25, bay * .2, 1); thorn(x, mid + bay * .25, bay * .2, -1);
      line(.016, () => { g.moveTo(x - bay * .5, base * .25); g.lineTo(x, base * .32); g.lineTo(x + bay * .5, base * .25); });
    }
    for (const [y, w] of [[.255, .022], [.275, .012], [.72, .024], [.74, .012], [.945, .04], [.99, .1]])
      line(w, () => { g.moveTo(0, base * y); g.lineTo(W, base * y); });
  }

  /* a faint green edge first, then the dark iron over it */
  g.save(); g.translate(1.1, .6); g.strokeStyle = g.fillStyle = "rgba(70,190,110,.2)"; paint(); g.restore();
  g.strokeStyle = g.fillStyle = "#010503"; paint();

  const shade = g.createLinearGradient(0, 0, 0, base);
  shade.addColorStop(0, "rgba(1,5,3,.92)"); shade.addColorStop(.28, "rgba(1,5,3,0)");
  g.fillStyle = shade; g.fillRect(0, 0, W, base);

  g.strokeStyle = "rgba(0,3,1,.6)"; g.lineWidth = 1.2;
  g.beginPath();
  for (let y = base + 9, step = 9; y < H; y += step, step *= 1.38) { g.moveTo(0, y); g.lineTo(W, y); }
  for (let i = -14; i <= 14; i++) { g.moveTo(cx0 + i * bay * .75, base); g.lineTo(cx0 + i * bay * 2.4, H); }
  g.stroke();
}

function runeRing(size, seed) {
  const c = document.createElement("canvas"); c.width = c.height = 900;
  const g = c.getContext("2d"), rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.translate(450, 450); g.strokeStyle = "#48e58c"; g.lineCap = "round";
  const circle = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
  circle(440, 3); circle(424, 1.2); circle(352, 1.6); circle(342, 4); circle(214, 1.6);
  g.lineWidth = 2.4;
  for (let i = 0; i < 44; i++) {
    g.save(); g.rotate(i / 44 * Math.PI * 2); g.translate(0, -388); g.beginPath();
    for (let k = 0; k < 3; k++) { const x = () => Math.round(rnd() * 2 - 1) * 11, y = () => Math.round(rnd() * 2 - 1) * 20; g.moveTo(x(), y()); g.lineTo(x(), y()); }
    g.stroke(); g.restore();
  }
  g.lineWidth = 1.6;
  for (const offset of [0, Math.PI / 4]) {
    g.beginPath();
    for (let i = 0; i <= 4; i++) { const a = offset + i * Math.PI / 2; g[i ? "lineTo" : "moveTo"](Math.cos(a) * 342, Math.sin(a) * 342); }
    g.stroke();
  }
  c.style.cssText = `position:absolute;width:${size}px;height:${size}px;`;
  return c;
}

export function mountDoomBackground(host, options = {}) {
  const o = Object.assign({ variant: "sanctum", intensity: 1, lightX: .5, floor: .24, embers: true }, options);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  root.style.cssText = `position:absolute;inset:0;overflow:hidden;pointer-events:none;background:${FALLBACK[o.variant]};`;
  if (getComputedStyle(host).position === "static") host.style.position = "relative";
  host.appendChild(root);

  const glCanvas = makeCanvas(root);
  const shader = makeShader(glCanvas, o.variant === "aether" ? AETHER : SANCTUM);
  if (!shader) glCanvas.remove();

  const screen = o.variant === "sanctum" ? makeCanvas(root) : null;
  const rings = [];
  const spins = [];
  const sparks = o.embers ? makeCanvas(root) : null;

  const sprite = document.createElement("canvas"); sprite.width = sprite.height = 32;
  { const g = sprite.getContext("2d"), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "rgba(215,255,225,1)"); r.addColorStop(.2, "rgba(90,235,140,.7)"); r.addColorStop(1, "rgba(30,200,100,0)");
    g.fillStyle = r; g.fillRect(0, 0, 32, 32); }

  let W = 0, H = 0, motes = [], step = 0, resized = false;
  function resize() {
    W = root.clientWidth; H = root.clientHeight;
    if (!W || !H) return;
    /* light and smoke are soft, so they are drawn small and stretched: that keeps it smooth */
    const scale = Math.min(.42, Math.sqrt((o.variant === "aether" ? 2.2e5 : 2.4e5) / (W * H)));   /* smoke can be smaller still */
    glCanvas.width = Math.max(2, Math.round(W * scale)); glCanvas.height = Math.max(2, Math.round(H * scale));
    if (screen) drawScreen(screen, W, H, o);
    if (o.variant === "aether") {
      rings.splice(0).forEach(r => r.remove()); spins.splice(0).forEach(a => a.cancel());
      const big = Math.max(W, H) * .62;
      [[big, W * .86, H * .2, .11, 140000, 1, 7], [big * .55, W * .08, H * .9, .09, 90000, -1, 29]].forEach(([size, x, y, alpha, ms, way, seed]) => {
        const c = runeRing(size, seed);
        c.style.left = x - size / 2 + "px"; c.style.top = y - size / 2 + "px"; c.style.opacity = alpha * o.intensity;
        root.insertBefore(c, sparks); rings.push(c);
        if (!calm) spins.push(c.animate([{ transform: "rotate(0deg)" }, { transform: `rotate(${360 * way}deg)` }], { duration: ms, iterations: Infinity }));
      });
    }
    if (sparks) {
      sparks.width = W; sparks.height = H;
      const count = Math.round(Math.min(46, W * H / 30000));
      motes = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), s: 3 + Math.random() * Math.random() * 9, v: .008 + Math.random() * .022, ph: Math.random() * 6.28 }));
    }
    resized = true;
    paint(clock);
  }

  function paint(t) {
    /* the light moves very slowly, so it is redrawn on every third frame; the embers on all of them */
    if (shader && (calm || resized || step++ % 3 === 0)) shader.draw(t, o);
    resized = false;
    if (!sparks) return;
    const g = sparks.getContext("2d");
    g.clearRect(0, 0, W, H);
    for (const m of motes) {
      const y = (((m.y - t * m.v) % 1) + 1) % 1;
      const x = m.x * W + Math.sin(t * .35 + m.ph) * 18;
      g.globalAlpha = Math.max(0, Math.sin(y * Math.PI)) * (.35 + .35 * Math.sin(t * 1.4 + m.ph * 3)) * o.intensity;
      g.drawImage(sprite, x - m.s / 2, y * H - m.s / 2, m.s, m.s);
    }
    g.globalAlpha = 1;
  }

  let clock = 14, last = 0, raf = 0, visible = true;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!visible || now - last < 32) return;          /* 30 frames a second is plenty for slow motion */
    clock += Math.min(.1, (now - (last || now)) / 1000);
    last = now;
    paint(clock);
  }

  const sizes = new ResizeObserver(() => { if (root.clientWidth !== W || root.clientHeight !== H) resize(); });
  sizes.observe(root);
  const seen = new IntersectionObserver(e => { visible = e[0].isIntersecting; });
  seen.observe(root);
  resize();
  if (!calm) raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf); sizes.disconnect(); seen.disconnect(); spins.forEach(a => a.cancel());
    if (shader) shader.lose();
    root.remove();
  };
}
