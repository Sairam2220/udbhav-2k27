/* The UDBHAV 2k27 3D title. It is drawn in 3D once, while the screen is still black, into one image per
   letter; the reveal then only moves and fades those images, which the browser does without stuttering.
   Letter outlines: Anton font (SIL Open Font License). */
window.createDoomTitle = (host, options) => {
if (!window.THREE) return null;
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }
renderer.setClearColor(0x000000, 0);
renderer.setScissorTest(true);
const GLYPHS = {"2":{"a":5.75,"p":[["M",5.54,0],["L",0.352,0],["L",0.352,0.477],["Q",0.352,1.222,0.582,1.815],["Q",0.813,2.409,1.176,2.918],["Q",1.54,3.426,1.943,3.915],["L",1.943,3.915],["Q",2.335,4.392,2.69,4.895],["Q",3.045,5.398,3.27,5.986],["Q",3.494,6.574,3.494,7.307],["L",3.494,7.307],["Q",3.494,7.659,3.389,7.912],["Q",3.284,8.165,2.955,8.165],["L",2.955,8.165],["Q",2.455,8.165,2.455,7.273],["L",2.455,7.273],["L",2.455,6.051],["L",0.352,6.051],["Q",0.347,6.182,0.338,6.347],["Q",0.33,6.511,0.33,6.665],["L",0.33,6.665],["Q",0.33,7.744,0.557,8.497],["Q",0.784,9.25,1.361,9.645],["Q",1.938,10.04,2.983,10.04],["L",2.983,10.04],["Q",4.227,10.04,4.918,9.341],["Q",5.608,8.642,5.608,7.347],["L",5.608,7.347],["Q",5.608,6.466,5.381,5.804],["Q",5.153,5.142,4.778,4.599],["Q",4.403,4.057,3.955,3.517],["L",3.955,3.517],["Q",3.636,3.136,3.338,2.739],["Q",3.04,2.341,2.813,1.886],["L",2.813,1.886],["L",5.54,1.886],["L",5.54,0],["Z"]]},"7":{"a":5.75,"p":[["M",3.085,0.006],["L",0.824,0.006],["Q",0.915,1.403,1.216,2.619],["Q",1.517,3.835,1.909,4.884],["Q",2.301,5.932,2.665,6.807],["L",2.665,6.807],["L",3.222,8.153],["L",0.398,8.153],["L",0.398,10.006],["L",5.443,10.006],["L",5.443,8.915],["Q",5.443,8.313,5.244,7.699],["Q",5.045,7.085,4.722,6.347],["L",4.722,6.347],["Q",4.017,4.744,3.599,3.156],["Q",3.182,1.568,3.085,0.006],["L",3.085,0.006],["Z"]]},"U":{"a":5.511,"p":[["M",2.756,-0.091],["L",2.756,-0.091],["Q",1.506,-0.091,0.915,0.611],["Q",0.324,1.313,0.324,2.676],["L",0.324,2.676],["L",0.324,10],["L",2.267,10],["L",2.267,2.756],["Q",2.267,2.506,2.295,2.276],["Q",2.324,2.045,2.426,1.898],["Q",2.528,1.75,2.756,1.75],["L",2.756,1.75],["Q",2.989,1.75,3.091,1.895],["Q",3.193,2.04,3.219,2.273],["Q",3.244,2.506,3.244,2.756],["L",3.244,2.756],["L",3.244,10],["L",5.188,10],["L",5.188,2.676],["Q",5.188,1.313,4.597,0.611],["Q",4.006,-0.091,2.756,-0.091],["Z"]]},"D":{"a":5.739,"p":[["M",3.125,0],["L",0.443,0],["L",0.443,10],["L",3.193,10],["Q",4.273,10,4.818,9.401],["Q",5.364,8.801,5.364,7.648],["L",5.364,7.648],["L",5.364,2.966],["Q",5.364,1.545,4.866,0.773],["Q",4.369,0,3.125,0],["L",3.125,0],["Z"],["M",2.455,8.25],["L",2.455,1.767],["L",2.801,1.767],["Q",3.352,1.767,3.352,2.301],["L",3.352,2.301],["L",3.352,7.46],["Q",3.352,7.96,3.219,8.105],["Q",3.085,8.25,2.676,8.25],["L",2.676,8.25],["L",2.455,8.25],["Z"]]},"H":{"a":5.807,"p":[["M",2.432,0],["L",0.443,0],["L",0.443,10],["L",2.432,10],["L",2.432,6.426],["L",3.375,6.426],["L",3.375,10],["L",5.364,10],["L",5.364,0],["L",3.375,0],["L",3.375,4.534],["L",2.432,4.534],["L",2.432,0],["Z"]]},"B":{"a":5.568,"p":[["M",3.153,0],["L",0.443,0],["L",0.443,10],["L",3.153,10],["Q",4.244,10,4.741,9.469],["Q",5.239,8.938,5.239,7.716],["L",5.239,7.716],["L",5.239,7.278],["Q",5.239,6.574,4.986,6.136],["Q",4.733,5.699,4.216,5.563],["L",4.216,5.563],["Q",4.892,5.392,5.122,4.764],["Q",5.352,4.136,5.352,3.233],["L",5.352,3.233],["Q",5.352,2.261,5.17,1.534],["Q",4.989,0.807,4.511,0.403],["Q",4.034,0,3.153,0],["L",3.153,0],["Z"],["M",2.398,8.455],["L",2.398,6.233],["L",2.807,6.233],["Q",3.085,6.233,3.165,6.449],["Q",3.244,6.665,3.244,6.966],["L",3.244,6.966],["L",3.244,7.972],["Q",3.244,8.455,2.818,8.455],["L",2.818,8.455],["L",2.398,8.455],["Z"],["M",2.597,1.761],["L",2.597,1.761],["Q",3.375,1.761,3.375,2.5],["L",3.375,2.5],["L",3.375,3.75],["Q",3.375,4.176,3.247,4.423],["Q",3.119,4.67,2.767,4.67],["L",2.767,4.67],["L",2.398,4.67],["L",2.398,1.773],["Q",2.523,1.761,2.597,1.761],["Z"]]},"A":{"a":5.648,"p":[["M",2.114,0],["L",0.17,0],["L",1.136,10],["L",4.528,10],["L",5.477,0],["L",3.585,0],["L",3.443,1.614],["L",2.239,1.614],["L",2.114,0],["Z"],["M",2.761,8.295],["L",2.381,3.21],["L",3.29,3.21],["L",2.852,8.295],["L",2.761,8.295],["Z"]]},"V":{"a":5.46,"p":[["M",4.091,0],["L",1.364,0],["L",0.131,10.006],["L",2.034,10.006],["L",2.767,3.199],["L",3.42,10.006],["L",5.324,10.006],["L",4.091,0],["Z"]]},"k":{"a":5.71,"p":[["M",2.42,0],["L",0.409,0],["L",0.409,10],["L",2.42,10],["L",2.42,5.585],["L",3.398,8.523],["L",5.506,8.523],["L",4.227,4.818],["L",5.852,0],["L",3.688,0],["L",2.42,4.017],["L",2.42,0],["Z"]]},"N":{"a":5.795,"p":[["M",2.398,0],["L",0.443,0],["L",0.443,10],["L",2.5,10],["L",3.42,5.21],["L",3.42,10],["L",5.352,10],["L",5.352,0],["L",3.398,0],["L",2.398,5],["L",2.398,0],["Z"]]},"T":{"a":4.602,"p":[["M",3.301,0],["L",1.301,0],["L",1.301,8.08],["L",0.114,8.08],["L",0.114,10],["L",4.489,10],["L",4.489,8.08],["L",3.301,8.08],["L",3.301,0],["Z"]]},"I":{"a":2.636,"p":[["M",2.284,0],["L",0.352,0],["L",0.352,10],["L",2.284,10],["L",2.284,0],["Z"]]},"O":{"a":5.659,"p":[["M",2.83,-0.091],["L",2.83,-0.091],["Q",1.631,-0.091,0.997,0.634],["Q",0.364,1.358,0.364,2.727],["L",0.364,2.727],["L",0.364,7.477],["Q",0.364,8.761,0.991,9.426],["Q",1.619,10.091,2.83,10.091],["L",2.83,10.091],["Q",4.04,10.091,4.668,9.426],["Q",5.295,8.761,5.295,7.477],["L",5.295,7.477],["L",5.295,2.727],["Q",5.295,1.358,4.662,0.634],["Q",4.028,-0.091,2.83,-0.091],["Z"],["M",2.847,1.75],["L",2.847,1.75],["Q",3.301,1.75,3.301,2.631],["L",3.301,2.631],["L",3.301,7.511],["Q",3.301,8.25,2.858,8.25],["L",2.858,8.25],["Q",2.358,8.25,2.358,7.494],["L",2.358,7.494],["L",2.358,2.619],["Q",2.358,2.153,2.472,1.952],["Q",2.585,1.75,2.847,1.75],["Z"]]},"L":{"a":4.625,"p":[["M",4.5,0],["L",0.443,0],["L",0.443,10],["L",2.443,10],["L",2.443,1.705],["L",4.5,1.705],["L",4.5,0],["Z"]]},"E":{"a":4.79,"p":[["M",4.574,0],["L",0.443,0],["L",0.443,10],["L",4.443,10],["L",4.443,8.068],["L",2.477,8.068],["L",2.477,6.119],["L",4.364,6.119],["L",4.364,4.239],["L",2.477,4.239],["L",2.477,1.949],["L",4.574,1.949],["L",4.574,0],["Z"]]},"C":{"a":5.517,"p":[["M",2.773,-0.091],["L",2.773,-0.091],["Q",1.688,-0.091,1.026,0.585],["Q",0.364,1.261,0.364,2.477],["L",0.364,2.477],["L",0.364,7.091],["Q",0.364,8.545,0.94,9.318],["Q",1.517,10.091,2.818,10.091],["L",2.818,10.091],["Q",3.528,10.091,4.082,9.83],["Q",4.636,9.568,4.955,9.048],["Q",5.273,8.528,5.273,7.739],["L",5.273,7.739],["L",5.273,6.011],["L",3.284,6.011],["L",3.284,7.489],["Q",3.284,7.938,3.17,8.094],["Q",3.057,8.25,2.818,8.25],["L",2.818,8.25],["Q",2.54,8.25,2.443,8.048],["Q",2.347,7.847,2.347,7.511],["L",2.347,7.511],["L",2.347,2.506],["Q",2.347,2.091,2.469,1.92],["Q",2.591,1.75,2.818,1.75],["L",2.818,1.75],["Q",3.074,1.75,3.179,1.96],["Q",3.284,2.17,3.284,2.506],["L",3.284,2.506],["L",3.284,4.307],["L",5.295,4.307],["L",5.295,2.415],["Q",5.295,1.097,4.631,0.503],["Q",3.966,-0.091,2.773,-0.091],["Z"]]},"K":{"a":5.494,"p":[["M",2.432,0],["L",0.443,0],["L",0.443,10],["L",2.42,10],["L",2.42,5.994],["L",3.352,10],["L",5.364,10],["L",4.244,5.42],["L",5.597,0],["L",3.523,0],["L",2.432,4.841],["L",2.432,0],["Z"]]}};
const TITLE = ["UDBHAV", "2k27"], TAG = "NATIONAL LEVEL HACKATHON", SKEW = .17, RING_LEFT = 7.54, SETTLED = 3.2, DISTANCE = 130;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const clamp = v => Math.max(0, Math.min(1, v));
const out = p => 1 - Math.pow(1 - p, 3);
const back = p => 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);
const V = THREE.Vector3;

const scene = new THREE.Scene();

/* ---------- textures drawn in code ---------- */
function tex(w, h, paint) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  paint(c.getContext("2d"), w, h);
  return new THREE.CanvasTexture(c);
}
const dot = tex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "#fff"); r.addColorStop(.25, "rgba(150,255,190,.8)"); r.addColorStop(1, "rgba(0,255,100,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const runeTex = tex(1024, 1024, g => {
  g.translate(512, 512); g.strokeStyle = "#35ff90"; g.lineCap = "round";
  const ring = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
  ring(500, 6); ring(478, 2); ring(400, 3); ring(388, 8); ring(250, 3);
  g.lineWidth = 4;
  for (let i = 0; i < 40; i++) { g.save(); g.rotate(i / 40 * 6.283); g.translate(0, -440); g.beginPath();
    for (let k = 0; k < 4; k++) { const x = () => Math.round(rnd() * 2 - 1) * 15, y = () => Math.round(rnd() * 2 - 1) * 24; g.moveTo(x(), y()); g.lineTo(x(), y()); }
    g.stroke(); g.restore(); }
  g.lineWidth = 3;
  for (const o of [0, Math.PI / 3]) { g.beginPath(); for (let i = 0; i <= 3; i++) { const a = o + i * 2.094; g[i ? "lineTo" : "moveTo"](Math.cos(a) * 388, Math.sin(a) * 388); } g.stroke(); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047; g.beginPath(); g.arc(Math.cos(a) * 320, Math.sin(a) * 320, 34, 0, 7); g.stroke(); }
});
/* worn metal for the faces, and glowing magic veins */
function faceMaps() {
  const stone = tex(512, 512, g => { g.fillStyle = "#c9cfcc"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) { const v = 130 + rnd() * 125 | 0; g.fillStyle = `rgba(${v},${v},${v},.22)`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 1 + rnd() * rnd() * 22, 0, 7); g.fill(); } });
  const veins = tex(512, 512, g => { g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512); g.shadowColor = "#0f7"; g.shadowBlur = 8;
    for (let i = 0; i < 34; i++) { let x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.28; g.strokeStyle = "#3dff94"; g.lineWidth = .6 + rnd() * 1.8; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 9; k++) { a += (rnd() - .5) * 1.5; x += Math.cos(a) * 15; y += Math.sin(a) * 15; g.lineTo(x, y); } g.stroke(); } });
  for (const t of [stone, veins]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 19, 1 / 19); }
  return { stone, veins };
}
const { stone, veins } = faceMaps();

/* reflections for the metal */
const envSrc = tex(512, 256, g => { const l = g.createLinearGradient(0, 0, 0, 256);
  l.addColorStop(0, "#dfeee6"); l.addColorStop(.38, "#c3d8cd"); l.addColorStop(.56, "#3d6a53"); l.addColorStop(.8, "#0f9a55"); l.addColorStop(1, "#021008");
  g.fillStyle = l; g.fillRect(0, 0, 512, 256);
  for (const [x, c] of [[60, "#fff"], [200, "#3dff96"], [330, "#fff"], [450, "#18c46c"]]) { g.fillStyle = c; g.fillRect(x, 20, 22, 110); } });
envSrc.mapping = THREE.EquirectangularReflectionMapping;
const env = new THREE.PMREMGenerator(renderer).fromEquirectangular(envSrc).texture;

scene.add(new THREE.AmbientLight(0x2c5a43, .35));
const key = new THREE.DirectionalLight(0xf2fff7, .62); key.position.set(-15, 28, 40); scene.add(key);
const under = new THREE.PointLight(0x00e040, .9, 70); scene.add(under);
const sweep = new THREE.PointLight(0x7dffb0, .35, 24); scene.add(sweep);

/* ---------- 3D letters ---------- */
function shapes(ch) {
  const path = new THREE.ShapePath(), k = (x, y) => [x + y * SKEW, y];
  for (const [t, ...n] of GLYPHS[ch].p) {
    if (t === "M") path.moveTo(...k(n[0], n[1]));
    if (t === "L") path.lineTo(...k(n[0], n[1]));
    if (t === "Q") path.quadraticCurveTo(...k(n[0], n[1]), ...k(n[2], n[3]));
    if (t === "C") path.bezierCurveTo(...k(n[0], n[1]), ...k(n[2], n[3]), ...k(n[4], n[5]));
  }
  return path.toShapes(false);
}
/* silver at the top fading to emerald at the bottom */
function tint(geo, low, high, h) {
  const p = geo.attributes.position, col = [], a = new THREE.Color(low), b = new THREE.Color(high), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, clamp((p.getY(i) - h * .08) / (h * .72))); col.push(c.r, c.g, c.b); }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
const faceMat = () => new THREE.MeshStandardMaterial({ transparent: true, vertexColors: true, map: stone, metalness: .66, roughness: .42, envMap: env, envMapIntensity: .82,
  emissive: 0x22ff85, emissiveMap: veins, emissiveIntensity: .5 });
const sideMat = () => new THREE.MeshStandardMaterial({ transparent: true, color: 0x12804a, metalness: .9, roughness: .25, envMap: env, envMapIntensity: .7, emissive: 0x022413 });
function solid(shape, depth, bevel, h) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .7, bevelSegments: 3, curveSegments: 10 });
  return tint(geo, 0x0fae5c, 0xdde6e2, h);
}

const camera = new THREE.PerspectiveCamera(30, 1, 1, 900);
const world = new THREE.Group(); scene.add(world);
const rimMat = new THREE.LineBasicMaterial({ color: 0xb9ffd8, transparent: true });

/* ---------- the model ---------- */
let model = null;
function build(tall) {
  world.children.slice().forEach(o => { world.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); [].concat(m.material || []).forEach(x => x.dispose()); }); });
  const letters = [], tags = [], bars = [];
  const lines = tall ? TITLE : [TITLE.join(" ")];
  const width = s => [...s].reduce((w, c) => w + (c === " " ? 3.2 : GLYPHS[c].a + .25), -.25);
  let y = tall ? 6 : 0, maxW = 0, half = 0, uAt;
  lines.forEach((line, row) => {
    maxW = Math.max(maxW, width(line));
    let x = 0;
    const first = letters.length;
    for (const c of line) {
      if (c === " ") { x += 3.2; continue; }
      const geo = solid(shapes(c), 2.1, .26, 10); geo.computeBoundingBox();
      const bb = geo.boundingBox, mid = new V((bb.min.x + bb.max.x) / 2, 5, 1);
      geo.translate(-mid.x, -mid.y, -mid.z);
      const mesh = new THREE.Mesh(geo, [faceMat(), sideMat()]);
      mesh.position.set(x + mid.x, y + 5, c === "U" && !uAt ? .5 : 0);
      if (c === "U" && !uAt) uAt = mesh.position.clone();
      const rim = rimMat.clone(); /* mint edge around the front face */
      for (const shape of shapes(c)) for (const path of [shape, ...shape.holes]) {
        const edge = new THREE.BufferGeometry().setFromPoints(path.getPoints(10).map(p => new V(p.x - mid.x, p.y - mid.y, 2.1 + .27 - mid.z)));
        mesh.add(new THREE.LineLoop(edge, rim));
      }
      world.add(mesh); letters.push(mesh);
      x += GLYPHS[c].a + .25;
    }
    /* centre each line by what is really drawn, ring included */
    const drawn = letters.slice(first);
    let min = Math.min(...drawn.map(m => m.position.x + m.geometry.boundingBox.min.x));
    const max = Math.max(...drawn.map(m => m.position.x + m.geometry.boundingBox.max.x));
    if (row === 0) min = Math.min(min, uAt.x - RING_LEFT);
    const shift = -(min + max) / 2;
    drawn.forEach(m => { m.position.x += shift; });
    if (row === 0) uAt.x += shift;
    half = Math.max(half, (max - min) / 2);
    y -= 12.4;
  });
  const bottom = tall ? -6.4 : 0;

  /* the ring around the U, open on the right */
  const at = new V(uAt.x - .1, uAt.y, -.7), arc = new THREE.Shape();
  arc.absarc(0, 0, 7.3, 1.62, 5.57, false); arc.absarc(0, 0, 5.95, 5.57, 1.62, true);
  const ringGeo = new THREE.ExtrudeGeometry(arc, { depth: 1.3, bevelEnabled: true, bevelThickness: .2, bevelSize: .14, bevelSegments: 2, curveSegments: 64 });
  ringGeo.translate(0, 5, 0); tint(ringGeo, 0x0fae5c, 0xdde6e2, 10); ringGeo.translate(0, -5, 0);
  const ring = new THREE.Mesh(ringGeo, [faceMat(), sideMat()]); ring.position.copy(at); world.add(ring);

  /* glowing blades and the tagline */
  const tagW = width(TAG), lineW = tall ? maxW * 1.12 : maxW * .82, ts = Math.min(.34, lineW * .94 / tagW), ty = bottom - 2.3 - ts * 10;
  for (const by of [bottom - 1.35, ty - 1]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(lineW, .16, .3), new THREE.MeshBasicMaterial({ color: 0x1fd874 }));
    bar.position.set(0, by, .5); world.add(bar); bars.push(bar);
  }
  let x = 0;
  for (const c of TAG) {
    if (c === " ") { x += 3.2 * ts; continue; }
    const geo = new THREE.ExtrudeGeometry(shapes(c), { depth: 1.4, bevelEnabled: false, curveSegments: 6 });
    geo.scale(ts, ts, ts); geo.computeBoundingBox();
    const bb = geo.boundingBox, cx = (bb.min.x + bb.max.x) / 2;
    geo.translate(-cx, -5 * ts, 0);
    const mesh = new THREE.Mesh(geo, [new THREE.MeshBasicMaterial({ color: 0x8fd9ae }), new THREE.MeshBasicMaterial({ color: 0x0b6e3c })]);
    mesh.position.set(x + cx, ty + 5 * ts, .4); world.add(mesh); tags.push(mesh);
    x += (GLYPHS[c].a + .25) * ts;
  }
  const reach = (m, side) => { m.geometry.computeBoundingBox(); return m.position.x + m.geometry.boundingBox[side].x; };
  const centre = (Math.min(...tags.map(m => reach(m, "min"))) + Math.max(...tags.map(m => reach(m, "max")))) / 2;
  tags.forEach(m => { m.position.x -= centre; });

  const top = tall ? 18.5 : 12.5, low = ty - 2;
  return { tall, letters, ring, bars, tags, uAt, at, w: half * 2 + 4, h: top - low, cy: (top + low) / 2 };
}

/* ---------- drawing each piece into its own image ---------- */
const group = document.createElement("div"); group.className = "t-group"; host.prepend(group);
let pieces = null, baked = 0;
const el = (parent, cls) => { const d = document.createElement("div"); d.className = cls; parent.append(d); return d; };

function bake(ppu) {
  const dpr = Math.min(devicePixelRatio || 1, 2), wide = model.w + 6, high = model.h + 6;
  const s = Math.min(ppu * dpr, Math.sqrt(3.5e6 / (wide * high)));       /* image pixels per unit, capped */
  const W = Math.round(wide * s), H = Math.round(high * s), px = s / ppu; /* image pixels per screen pixel */
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.fov = 2 * Math.atan(high / 2 / DISTANCE) * 180 / Math.PI;
  camera.position.set(0, model.cy - Math.sin(.05) * DISTANCE, Math.cos(.05) * DISTANCE);
  camera.lookAt(0, model.cy, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  scene.updateMatrixWorld();

  const box = new THREE.Box3(), corner = new V();
  function snap(objects, parent, originX, originY) {
    world.children.forEach(o => { o.visible = objects.includes(o); });
    box.makeEmpty(); objects.forEach(o => box.expandByObject(o));
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      const x = (corner.x + 1) / 2 * W, y = (1 - corner.y) / 2 * H;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    x0 = Math.max(0, Math.floor(x0) - 3); y0 = Math.max(0, Math.floor(y0) - 3);
    x1 = Math.min(W, Math.ceil(x1) + 3); y1 = Math.min(H, Math.ceil(y1) + 3);
    renderer.setScissor(x0, H - y1, x1 - x0, y1 - y0);
    renderer.render(scene, camera);
    const c = document.createElement("canvas"); c.width = x1 - x0; c.height = y1 - y0;
    c.getContext("2d").drawImage(renderer.domElement, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
    Object.assign(c.style, { left: (x0 - W / 2) / px - originX + "px", top: (y0 - H / 2) / px - originY + "px", width: c.width / px + "px", height: c.height / px + "px" });
    parent.append(c);
    return c;
  }
  const place = v => { corner.copy(v).project(camera); return [(corner.x * W / 2) / px, (-corner.y * H / 2) / px]; };
  const spot = (cls, x, y) => { const d = el(group, cls); d.style.left = x + "px"; d.style.top = y + "px"; return d; };
  const rune = (parent, units, strength, extra) => {
    const c = document.createElement("canvas"), size = units * ppu; c.width = c.height = 1024;
    c.getContext("2d").drawImage(runeTex.image, 0, 0); c.className = "t-spin " + extra;
    Object.assign(c.style, { width: size + "px", height: size + "px", left: -size / 2 + "px", top: -size / 2 + "px", opacity: strength });
    parent.append(c);
  };

  group.textContent = "";
  const circle = spot("t-at", 0, 0); rune(circle, 52, options.rings, "");
  const [ux, uy] = place(model.uAt);
  const runeU = spot("t-at", ux, uy); rune(runeU, 22, options.rings * 1.6, "t-rev");
  const [rx, ry] = place(model.at);
  const ring = spot("t-at", rx, ry); snap([model.ring], ring, rx, ry);
  const letters = model.letters.map(mesh => {
    const [x, y] = place(mesh.position), wrap = spot("t-at", x, y);
    snap([mesh], wrap, x, y);
    const [face, side] = mesh.material, glow = face.emissiveIntensity, deep = side.emissive.clone();
    face.emissiveIntensity = 1.9; side.emissive.setRGB(.1, .75, .3);      /* the lit-up version */
    const lit = snap([mesh], wrap, x, y);
    face.emissiveIntensity = glow; side.emissive.copy(deep); lit.style.opacity = "0";
    return { wrap, lit };
  });
  const bars = model.bars.map(bar => { const [x, y] = place(bar.position), wrap = spot("t-at", x, y); snap([bar], wrap, x, y); return wrap; });
  const tag = spot("t-at", 0, 0); snap(model.tags, tag, 0, 0);
  const shine = makeShine([ring, ...letters.map(l => l.wrap)], px, ppu);
  const flare = spot("t-flare", 0, place(new V(0, model.cy + 1.5, 0))[1]);
  pieces = { circle, runeU, ring, letters, bars, tag, shine, flare, ppu };
  baked = ppu;
}

/* the glow that strikes across the title: a moving light, clipped to the outline of the ring and letters */
function makeShine(wraps, px, ppu) {
  const parts = wraps.map(wrap => {
    const c = wrap.firstChild;
    return { c, x: parseFloat(wrap.style.left) + parseFloat(c.style.left), y: parseFloat(wrap.style.top) + parseFloat(c.style.top) };
  });
  const x0 = Math.min(...parts.map(p => p.x)), y0 = Math.min(...parts.map(p => p.y));
  const width = Math.max(...parts.map(p => p.x + p.c.width / px)) - x0, height = Math.max(...parts.map(p => p.y + p.c.height / px)) - y0;
  const mask = document.createElement("canvas"); mask.width = Math.round(width * px); mask.height = Math.round(height * px);
  parts.forEach(p => mask.getContext("2d").drawImage(p.c, (p.x - x0) * px, (p.y - y0) * px));
  const box = el(group, "t-shine"), url = `url(${mask.toDataURL()})`, size = 11 * ppu;
  Object.assign(box.style, { left: x0 + "px", top: y0 + "px", width: width + "px", height: height + "px", webkitMaskImage: url, maskImage: url });
  const glow = el(box, "t-glow");
  Object.assign(glow.style, { width: size + "px", left: -size + "px" }); /* waits just outside the title */
  return { glow, travel: width + size };
}

let ppu = 1, playing = [], doneTimer = 0, striking = false;
const stop = () => { playing.forEach(a => a.cancel()); playing = []; }; /* jumps to the finished title */
/* one 2 s pass as the reveal finishes, then again every 8 s; it adds nothing to the length of the sequence */
function strike() {
  const { glow, travel } = pieces.shine, end = `translate3d(${travel}px, 0, 0)`;
  playing.push(glow.animate([{ transform: "translate3d(0, 0, 0)", easing: "ease-in-out" }, { transform: end, offset: .25 }, { transform: end }],
    { delay: 1600 * 1.5 / options.speed, duration: 8000, iterations: Infinity }));
}

/* place the title: cy = vertical centre, maxW and maxH = shares of the screen */
function layout({ cy, maxW, maxH, tall }) {
  const W = host.clientWidth, H = host.clientHeight;
  const changed = !model || model.tall !== tall;
  if (changed) model = build(tall);
  ppu = Math.min(W * maxW / model.w, H * maxH / model.h);
  if (changed || ppu > baked * 1.15 || ppu < baked * .6) { stop(); bake(ppu); if (striking) strike(); }
  group.style.top = cy * H + "px";
  group.style.transform = `scale(${ppu / baked})`;
  return { top: cy * H - model.h * ppu / 2, bottom: cy * H + model.h * ppu / 2 };
}

/* the reveal: only transform and opacity, so it stays smooth even on a busy phone */
function play(onSettled) {
  stop(); clearTimeout(doneTimer);
  const k = 1.5 / options.speed, u = pieces.ppu, p = pieces;
  const go = (node, frames, delay, duration, easing = "cubic-bezier(.22,.7,.25,1)") =>
    playing.push(node.animate(frames, { delay: delay * k * 1000, duration: duration * k * 1000, easing, fill: "both" }));
  go(p.circle, [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1)" }], 0, 2.2);
  p.letters.forEach(({ wrap, lit }, i) => {
    go(wrap, [{ opacity: 0, transform: `translate3d(0, ${1.8 * u}px, 0) scale(1.07)` }, { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" }], .05 + i * .11, 1);
    go(lit, [{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], .05 + i * .11, 1.3, "linear");
  });
  go(p.flare, [{ opacity: 0, transform: `translate3d(${-model.w * u * .55}px, 0, 0)` }, { opacity: 1, offset: .5 }, { opacity: 0, transform: `translate3d(${model.w * u * .55}px, 0, 0)` }], 0, 2.2, "ease-in-out");
  go(p.ring, [{ opacity: 0, transform: "rotate(-120deg) scale(.82)" }, { opacity: 1, transform: "rotate(0deg) scale(1)" }], 1.25, 1);
  go(p.runeU, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }], 1.3, 1);
  p.bars.forEach(bar => go(bar, [{ opacity: 0, transform: "scaleX(0)" }, { opacity: 1, transform: "scaleX(1)" }], 1.9, .8));
  go(p.tag, [{ opacity: 0, transform: `translate3d(0, ${.9 * u}px, 0)` }, { opacity: 1, transform: "translate3d(0, 0, 0)" }], 2.1, 1);
  striking = true;
  strike();
  doneTimer = setTimeout(onSettled, SETTLED * k * 1000);
}

return {
  layout,
  play,
  showFinal() { striking = false; stop(); },
  destroy() { stop(); clearTimeout(doneTimer); renderer.dispose(); }
};
};
