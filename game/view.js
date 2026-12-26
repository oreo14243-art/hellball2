const T = THREE,
  PI = Math.PI;
let renderer;
try {
  renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
} catch (error) {
  document.body.innerHTML =
    "<p>立体描画を開始できません。WebGLを有効にして再読み込みしてください。</p>";
  throw error;
}
const worldEl = document.querySelector("#world");
const backdrop = document.createElement("canvas");
worldEl.append(backdrop, renderer.domElement);
const gpu = renderer.getContext(),
  debugGPU = gpu.getExtension("WEBGL_debug_renderer_info");
const soft =
  debugGPU &&
  /swiftshader|llvmpipe/i.test(
    gpu.getParameter(debugGPU.UNMASKED_RENDERER_WEBGL),
  );
let dirty = true;
T.DefaultLoadingManager.onLoad = () => {
  dirty = true;
};
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(27, 1, 0.2, 100);
scene.background = new T.Color(0x100b17);
scene.fog = new T.FogExp2(0x160b19, 0.008);
const loader = new T.TextureLoader();
function texture(name, n = 1) {
  const tex = loader.load("art/art-pack/textures/" + name + ".jpg");
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(n, n);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
const iron = texture("iron-dark", 2),
  stone = texture("stone-tomb", 3),
  lava = texture("lava-field", 3),
  steel = texture("steel-chased");
function metal(color, map, shine = 36) {
  return new T.MeshPhongMaterial({
    color,
    map: map || null,
    bumpMap: map || null,
    bumpScale: 0.065,
    shininess: shine,
    specular: 0x514135,
  });
}
const flat = (color) => new T.MeshBasicMaterial({ color });
const brass = metal(0xe69c45, steel),
  gold = metal(0xffcd73),
  black = metal(0x42364b, iron),
  rock = metal(0x53485e, stone),
  ruby = metal(0xaf3040, iron),
  feather = metal(0x48578a, iron),
  bone = metal(0xffdeae, stone);
const fire = flat(0xff6124),
  light = flat(0xffdf88),
  ice = flat(0x5affff),
  white = flat(0xf5ffff),
  ink = flat(0x13091a),
  purple = flat(0xeb74ff);
function place(p, m, x = 0, y = 0, z = 0) {
  p.add(m);
  m.position.set(x, y, z);
  return m;
}
const group = (p, ...a) => place(p, new T.Group(), ...a);
function mesh(p, g, m, ...a) {
  return place(p, new T.Mesh(g, m), ...a);
}
const unit = new T.SphereGeometry(1, soft ? 12 : 22, soft ? 8 : 14),
  cube = new T.BoxGeometry();
function orb(p, m, x, y, z, w, h = w, d = w) {
  const a = mesh(p, unit, m, x, y, z);
  a.scale.set(w, h, d);
  return a;
}
function box(p, m, x, y, z, w, h, d) {
  const a = mesh(p, cube, m, x, y, z);
  a.scale.set(w, h, d);
  return a;
}
function cyl(p, m, x, y, z, r, h, top = r, n = 24) {
  const a = mesh(p, new T.CylinderGeometry(top, r, h, n), m, x, y, z);
  a.rotation.x = PI / 2;
  return a;
}
function ring(p, m, x, y, z, r, t, n = soft ? 28 : 64) {
  return mesh(p, new T.TorusGeometry(r, t, 6, n), m, x, y, z);
}
function spike(p, m, start, end, r, tip = 0.005, n = 10) {
  const a = new T.Vector3(...start),
    b = new T.Vector3(...end),
    dir = b.clone().sub(a);
  const o = mesh(
    p,
    new T.CylinderGeometry(tip, r, dir.length(), n),
    m,
    ...a.lerp(b, 0.5).toArray(),
  );
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
  return o;
}
function path(p, m, pts, r) {
  return mesh(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v))),
      24,
      r,
      7,
    ),
    m,
  );
}
// 固定部の同じ材質をまとめ、スマホの描画呼び出しを抑える。
function batch(p) {
  p.updateWorldMatrix(true, true);
  const inv = p.matrixWorld.clone().invert(),
    sets = new Map();
  p.traverse((o) => {
    if (o.isMesh) {
      if (!sets.has(o.material)) sets.set(o.material, []);
      sets.get(o.material).push(o);
    }
  });
  for (const [mat, list] of sets) {
    const parts = list.map((o) =>
      o.geometry
        .clone()
        .applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)),
    );
    const g = new T.BufferGeometry(),
      ix = [];
    for (const name of ["position", "normal", "uv"]) {
      const data = new Float32Array(
        parts.reduce((n, a) => n + a.attributes[name].array.length, 0),
      );
      let k = 0;
      for (const a of parts) {
        data.set(a.attributes[name].array, k);
        k += a.attributes[name].array.length;
      }
      g.setAttribute(name, new T.BufferAttribute(data, name === "uv" ? 2 : 3));
    }
    let offset = 0;
    for (const a of parts) {
      for (let i = 0; i < (a.index?.count ?? a.attributes.position.count); i++)
        ix.push(offset + (a.index ? a.index.array[i] : i));
      offset += a.attributes.position.count;
    }
    g.setIndex(ix);
    list.forEach((o) => o.removeFromParent());
    mesh(p, g, mat);
  }
}
function radial() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const k = c.getContext("2d"),
    r = k.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "white");
  r.addColorStop(0.25, "#ffffff88");
  r.addColorStop(1, "#ffffff00");
  k.fillStyle = r;
  k.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
const haze = radial();
function glow(p, c, x, y, z, size, opacity = 0.7) {
  let a = place(
    p,
    new T.Sprite(
      new T.SpriteMaterial({
        map: haze,
        color: c,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity,
      }),
    ),
    x,
    y,
    z,
  );
  a.scale.setScalar(size);
  return a;
}
function shadow(p, x, y, w, h = w) {
  const a = mesh(
    p,
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: haze,
      color: 0,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
    x,
    y,
    0.035,
  );
  return a;
}
const base = group(scene),
  hall = group(base),
  hallLights = group(base);
scene.add(new T.HemisphereLight(0xffe1b2, 0x744a99, 1.25));
place(scene, new T.DirectionalLight(0xffdfaa, 2.25), -6, -4, 10);
place(scene, new T.DirectionalLight(0x659eff, 1.85), 4, 7, 5);
const rim = place(base, new T.PointLight(0xff3c0c, 98, 14), 0, 6, 4);
const gleam = place(base, new T.PointLight(0x48ffff, 5, 4));
const floorMat = metal(0x333950, stone, 14);
box(hall, floorMat, 0, 0, -0.31, 10.15, 14.75, 0.6);
const pit = metal(0xff6134, lava);
pit.emissive.set(0xeb3007);
pit.emissiveMap = lava;
pit.emissiveIntensity = 1.45;
box(hall, pit, 0, 0, -4, 60, 50, 1);
for (let i = 0; i < 3; i++)
  box(hall, i === 1 ? fire : black, 0, -7.48 - i * 0.12, -0.09, 10, 0.12, 0.28);
for (const d of [-1, 1]) {
  for (let i = 0; i < 9; i++) {
    let y = i * 2.55 - 10;
    for (let k = 0; k < 2; k++) {
      let x = d * (6.45 + k * 5.8 + Math.sin(i) * 0.48);
      cyl(hall, rock, x, y, -1, 1.08, 6.7, 0.72, 9);
      for (let z of [1.8, 2.2, 2.4])
        cyl(hall, z === 2.2 ? brass : black, x, y, z, 0.88, 0.18, 0.88, 10);
      cyl(hall, black, x, y, 3, 0.63, 1, 0.15, 8);
      spike(hall, brass, [x, y, 3.5], [x, y, 4.6], 0.16);
    }
  }
  for (let i = 0; i < 11; i++) {
    const y = i * 1.44 - 7.2,
      x = d * 5.21;
    box(hall, black, x, y, 0.12, 0.46, 1.42, 0.62);
    box(hall, brass, x, y, 0.46, 0.5, 0.09, 0.13);
    cyl(hall, gold, x, y, 0.52, 0.11, 0.09, 0.05, 6);
    if (i % 2 === 0) {
      cyl(hall, brass, d * 5.63, y, 0.55, 0.19, 0.8, 0.39);
      orb(hall, fire, d * 5.63, y, 1.18, 0.2, 0.2, 0.55);
      orb(hall, light, d * 5.63, y - 0.11, 1.12, 0.12, 0.13, 0.38);
      glow(hallLights, 0xff5214, d * 5.63, y, 1.4, 2.7);
    }
  }
  for (let x of [5.02, 5.44])
    box(hall, gold, d * x, 0, 0.42, 0.055, 14.9, 0.06);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 29; i++) {
      let a = ring(
        hall,
        j ? black : brass,
        d * (5.8 + i * 0.18),
        7 - j * 10 - i * 0.34,
        3 - Math.sin(i * 0.13) * 2,
        0.21,
        0.053,
        12,
      );
      a.scale.y = 1.6;
      a.rotation.z = d * 0.44;
      a.rotation.y = i % 2 ? 1 : 0;
    }
}
for (let i = -9; i <= 9; i++) {
  const x = i * 1.02,
    h = 2 + Math.abs(i % 5) * 0.65;
  box(hall, rock, x, 8.65, -1, 0.95, 1, 3.2);
  box(hall, brass, x, 8.25, 0.61, 0.97, 0.2, 0.14);
  cyl(hall, brass, x, 8.5, h / 2, 0.34, h, 0.33);
  cyl(hall, gold, x, 8.5, h, 0.45, 0.18);
  cyl(hall, ink, x, 8.5, h + 0.11, 0.31, 0.06);
}
const etched = metal(0x855035),
  dial = group(hall, 0, 0.18, 0.016);
for (const r of [1.15, 1.29, 2.7, 3.03, 4.16, 4.32])
  ring(dial, etched, 0, 0, 0, r, 0.019);
for (let i = 0; i < 60; i++) {
  const a = (i * PI) / 30,
    c = Math.cos(a),
    s = Math.sin(a);
  box(
    dial,
    i % 5 ? etched : brass,
    c * 2.86,
    s * 2.86,
    0.01,
    i % 5 ? 0.12 : 0.3,
    0.037,
    0.02,
  ).rotation.z = a;
  if (i % 5 === 0) {
    ring(dial, etched, c * 2.06, s * 2.06, 0, 0.94, 0.018);
    box(dial, brass, c * 3.66, s * 3.66, 0.01, 0.15, 0.15, 0.026).rotation.z =
      PI / 4;
  }
}
for (let d of [-1, 1])
  for (let i = 0; i < 4; i++)
    box(hall, etched, d * (4.59 + i * 0.08), 0, 0.01, 0.02, 14.6, 0.02);
// 星図の羅針盤と奥の格子
for (let i = 0; i < 16; i++) {
  const a = (i * PI) / 8,
    r = i % 2 ? 0.64 : 1.08;
  spike(
    dial,
    etched,
    [0, 0, 0.01],
    [r * Math.cos(a), r * Math.sin(a), 0.01],
    0.122,
    0.001,
    4,
  ).scale.z = 0.26;
}
for (let i = -16; i <= 16; i++) {
  const x = i * 0.31;
  box(hall, brass, x, 7.37, 0.14, 0.045, 0.19, 0.47);
  spike(hall, gold, [x, 7.37, 0.35], [x, 7.37, 0.72], 0.092);
}
for (const d of [-1, 1]) {
  for (let j = 0; j < 7; j++) {
    const x = d * (0.42 + j * 0.64);
    box(hall, brass, x, -7.28, 0.05, 0.082, 0.32, 0.04).rotation.z = d * 0.55;
  }
}
batch(hall);
const bellModels = [-1, 0, 1].map((d, i) => {
  const x = d * 3.2,
    y = d ? 1.7 : 3.65,
    p = group(base, x, y);
  shadow(base, x, y - 0.18, 2.6);
  cyl(p, black, 0, 0, 0.12, 0.82, 0.23, 0.81);
  ring(p, light, 0, 0, 0.25, 0.75, 0.045);
  const bell = group(p, 0, 0, 0.95);
  const points = [
    [0.01, 0.62],
    [0.28, 0.55],
    [0.42, 0.39],
    [0.46, 0.01],
    [0.55, -0.22],
    [0.69, -0.35],
    [0.69, -0.43],
    [0.5, -0.42],
    [0.01, -0.31],
  ];
  const body = mesh(
    bell,
    new T.LatheGeometry(
      points.map((a) => new T.Vector2(...a)),
      32,
    ),
    brass,
  );
  bell.rotation.x = 1.06;
  for (let h of [-0.37, -0.23, 0.22])
    ring(
      bell,
      gold,
      0,
      h,
      0,
      h < -0.3 ? 0.68 : h < 0 ? 0.55 : 0.45,
      0.037,
    ).rotation.x = PI / 2;
  orb(bell, light, 0, -0.52, 0, 0.155);
  ring(bell, gold, 0, 0.66, 0, 0.16, 0.064);
  return p;
});
const bumpModels = [-1, 1].map((d) => {
  const p = group(base, d * 3.32, -1.85);
  shadow(base, d * 3.32, -2, 2.3);
  cyl(p, black, 0, 0, 0.16, 0.78, 0.31, 0.59, 12);
  cyl(p, brass, 0, 0, 0.39, 0.57, 0.25, 0.64, 12);
  ring(p, fire, 0, 0, 0.55, 0.51, 0.05);
  cyl(p, ruby, 0, 0, 0.59, 0.47, 0.18, 0.29, 8);
  for (let i = 0; i < 8; i++)
    box(
      p,
      gold,
      0.32 * Math.cos((i * PI) / 4),
      0.32 * Math.sin((i * PI) / 4),
      0.72,
      0.12,
      0.12,
      0.04,
    );
  orb(p, light, 0, 0, 0.68, 0.14);
  return p;
});
box(base, black, 0, -5.75, 0.01, 9.9, 0.19, 0.055);
for (let y of [-5.85, -5.65]) box(base, brass, 0, y, 0.038, 9.9, 0.03, 0.02);
const batModels = [1, -1].map((d) => {
  const p = group(base);
  spike(p, brass, [0, 0, 0.33], [2.08 * d, 0, 0.33], 0.305, 0.176, 24);
  spike(p, ice, [0, 0, 0.435], [2.08 * d, 0, 0.435], 0.245, 0.14, 24);
  spike(p, white, [0, 0, 0.6], [2.08 * d, 0, 0.53], 0.074, 0.038);
  orb(p, ice, 2.08 * d, 0, 0.36, 0.17);
  cyl(p, black, 0, 0, 0.29, 0.41, 0.49, 0.36, 10);
  ring(p, gold, 0, 0, 0.56, 0.32, 0.062);
  cyl(p, ice, 0, 0, 0.62, 0.19, 0.17, 0.1, 6);
  return p;
});
// 星喰いの大梟。翼は肩ごと動かし、目と冠を別々に制御する。
const owl = group(base, 0, 4.5, 1),
  head = group(owl, 0, 0, 0.95),
  mask = group(head),
  wings = [],
  pupils = [];
const halo = group(owl, 0, 0.85, -0.6);
for (const r of [2.25, 2.36, 2.78]) ring(halo, brass, 0, 0, 0, r, 0.049);
for (let i = 0; i < 32; i++) {
  const a = (i * PI) / 16,
    x = Math.cos(a),
    y = Math.sin(a);
  spike(
    halo,
    i % 4 ? brass : gold,
    [2.37 * x, 2.37 * y, 0],
    [x * (i % 4 ? 2.85 : 3.45), y * (i % 4 ? 2.85 : 3.45), 0],
    0.095,
  );
  orb(halo, light, x * 2.32, y * 2.32, 0.08, 0.057);
}
batch(halo);
orb(mask, black, 0, 0, 0, 1.84, 1.49, 0.9);
for (let d of [-1, 1]) {
  const wing = group(owl, 1.23 * d, 0.4, 0.1);
  wings.push(wing);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 10 - j * 2; i++) {
      const t = i / (9 - 2 * j),
        x = d * (1.35 + j * 0.12),
        y = 1.4 - j * 0.34;
      const pt = [
        d * (5.8 - t * 4 - j * 0.55),
        2.65 - t * 6 + j * 0.57,
        0.5 + Math.sin(t * PI) * 0.55 + j * 0.14,
      ];
      const root = [x, y - t * 1.32, j * 0.19];
      const quill = spike(
        wing,
        [black, feather, ruby][j],
        root,
        pt,
        0.52 - j * 0.06,
        0.015,
        12,
      );
      quill.scale.z = 0.54;
      spike(
        wing,
        j === 2 ? gold : brass,
        [x, y - t * 1.32, j * 0.19 + 0.34],
        [pt[0], pt[1], pt[2] + 0.02],
        0.045,
      );
    }
  path(
    wing,
    brass,
    [
      [0, 0, 0.58],
      [d, 1.55, 0.64],
      [d * 2.15, 1.86, 0.69],
      [d * 4.88, 2.36, 0.6],
    ],
    0.14,
  );
  for (let i = 0; i < 5; i++)
    spike(
      wing,
      bone,
      [d * (1.3 + i * 0.51), 1.6 + i * 0.12, 0.6],
      [d * (1.65 + i * 0.6), 2.57 + i * 0.1, 0.63],
      0.18,
    );
  batch(wing);
  for (let i = 0; i < 3; i++) {
    const x = d * (1.1 + i * 0.27),
      y = -1.24 + i * 0.08;
    path(
      mask,
      gold,
      [
        [x, y, 0],
        [x, y - 0.4, 0.41],
        [x, y - 0.6, 0.38],
        [x - d * 0.08, y - 0.7, 0.02],
      ],
      0.108,
    );
    spike(
      mask,
      bone,
      [x, y - 0.64, 0.23],
      [x - 0.14 * d, y - 0.81, -0.06],
      0.1,
    );
  }
  for (let i = 0; i < 14; i++) {
    let a = i * 0.224 - 0.48;
    let x = d * (0.76 + 0.72 * Math.cos(a)),
      y = 0.76 * Math.sin(a);
    spike(
      mask,
      i % 2 ? bone : brass,
      [x, y, 0.54],
      [x + d * (0.25 + 0.24 * Math.cos(a)), y + 0.82 * Math.sin(a), 0.18],
      0.23,
    );
  }
  for (let i = 0; i < 6; i++)
    spike(
      mask,
      i % 2 ? feather : black,
      [d * (0.3 + i * 0.23), -0.45, 0.37],
      [d * (0.18 + i * 0.25), -1.83 + i * 0.14, 0.01],
      0.31,
    );
  let x = d * 0.771;
  orb(mask, ink, x, 0, 0.66, 0.76, 0.76, 0.37);
  for (let r of [0.74, 0.64])
    ring(mask, r > 0.7 ? gold : brass, x, 0, 0.86, r, 0.057);
  orb(mask, fire, x, 0, 1, 0.54, 0.54, 0.18);
  ring(mask, light, x, 0, 1.14, 0.38, 0.045);
  orb(mask, light, x, 0, 1.13, 0.31, 0.31, 0.09);
  const pupil = orb(head, ink, x, 0, 1.22, 0.126, 0.36, 0.033);
  pupils.push(pupil);
  orb(mask, white, x - 0.15, 0.2, 1.27, 0.065);
  for (let i = 0; i < 3; i++)
    spike(
      mask,
      i ? brass : gold,
      [d * 0.19, 0.3 + i * 0.2, 1.11],
      [d * (2.25 - i * 0.26), 1.61 + i * 0.47, 0.32],
      0.22,
    );
  // 層状の角
  for (let j = 0; j < 8; j++) {
    const point = (k) => [
      d * (1.26 + k * 0.235 - k * k * 0.018),
      0.72 + 0.155 * k + 0.012 * k * k,
      0.45 - 0.045 * k,
    ];
    spike(
      mask,
      j % 2 ? brass : bone,
      point(j),
      point(j + 1),
      0.36 - j * 0.041,
      0.28 - j * 0.035,
    );
  }
}
spike(mask, gold, [0, -0.25, 1.05], [0, -0.97, 1.45], 0.36, 0.086, 6);
spike(mask, brass, [0, -0.97, 1.45], [0, -1.32, 0.9], 0.13);
for (let i = -2; i <= 2; i++)
  spike(
    mask,
    gold,
    [i * 0.29, 1.03, 0.58],
    [i * 0.44, 2.53 - Math.abs(i) * 0.39, 0.54],
    0.24,
  );
orb(mask, ruby, 0, 1.08, 0.94, 0.29, 0.44, 0.2);
orb(mask, light, 0, 1.18, 1.13, 0.1, 0.2, 0.06);
for (let d of [-1, 1])
  for (let i = 0; i < 5; i++) {
    const x = d * (0.24 + i * 0.18);
    spike(
      mask,
      i % 2 ? brass : feather,
      [x, -0.61, 0.72],
      [x + d * 0.1, -1.51 + Math.abs(x) * 0.39, 0.91],
      0.23,
      0.009,
    );
  }
const jewel = orb(mask, ruby, 0, -1.14, 0.98, 0.23, 0.32, 0.15);
ring(mask, brass, 0, -1.14, 1.04, 0.26, 0.046);
batch(mask);
const scars = group(head);
for (const d of [-1, 1]) {
  path(
    scars,
    fire,
    [
      [d * 0.3, 0.71, 1.12],
      [d * 0.42, 0.39, 1.24],
      [d * 0.25, 0.26, 1.29],
      [d * 0.54, -0.11, 1.3],
    ],
    0.038,
  );
  path(
    scars,
    fire,
    [
      [d * 0.84, -0.44, 1.1],
      [d * 0.73, -0.69, 1.03],
      [d * 0.9, -0.78, 1.06],
      [d * 0.72, -1.1, 1],
    ],
    0.034,
  );
}
const owlShade = shadow(base, 0, 4, 6, 4);

const core = group(base);
orb(core, fire, 0, 0, 0, 0.69);
ring(core, gold, 0, 0, 0, 0.78, 0.085);
orb(core, light, 0, 0, 0.51, 0.46, 0.46, 0.22);
orb(core, ink, 0, 0, 0.72, 0.12, 0.39, 0.06);
glow(core, 0xff3300, 0, 0, 0.4, 3.5);
const ballModel = group(base),
  ballGlow = glow(ballModel, 0x5fffff, 0, 0, 0.1, 1.38);
orb(ballModel, white, 0, 0, 0, 0.252);
ring(ballModel, ice, 0, 0, 0, 0.285, 0.03);
// 空中の敵の陰に入っても球の芯が隠れないように描く。
for (const o of ballModel.children) {
  o.renderOrder = 8;
  o.material = o.material.clone();
  o.material.depthTest = false;
}
const blob = shadow(base, 0, 0, 1.08);
const trail = Array.from({ length: 11 }, (_, i) =>
  orb(base, ice, 0, 0, 0, 0.17 - i * 0.014),
);
const missiles = Array.from({ length: 6 }, () => {
  const p = group(base);
  orb(p, fire, 0, 0, 0, 0.26);
  orb(p, light, 0, -0.07, 0.14, 0.15);
  spike(p, fire, [0, 0.06, 0], [0, 0.78, 0], 0.235);
  glow(p, 0xff3500, 0, 0, 0.24, 1.75);
  return p;
});
const marks = [0, 1, 2].map(() => box(base, fire, 0, 0, 0.07, 0.048, 1, 0.03));
const dustGeo = new T.BufferGeometry(),
  dustPositions = [];
for (let i = 0; i < 380; i++)
  dustPositions.push(
    (Math.random() - 0.5) * 38,
    (Math.random() - 0.5) * 24,
    Math.random() * 6,
  );
dustGeo.setAttribute(
  "position",
  new T.Float32BufferAttribute(dustPositions, 3),
);
const embers = place(
  base,
  new T.Points(
    dustGeo,
    new T.PointsMaterial({
      color: 0xff9d4b,
      size: 0.053,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  ),
);
const grit = Array.from({ length: 90 }, (_, i) => ({
  m: mesh(base, new T.OctahedronGeometry(0.063), i % 3 ? fire : light),
  ttl: 0,
}));
let particle = 0,
  jolt = 0,
  death = 0;
function spray(p, n, m) {
  for (let i = 0; i < n; i++) {
    const a = grit[particle++ % grit.length];
    a.m.material = i % 3 ? m : light;
    a.m.position.set(p.x, p.y, 0.8);
    a.v = new T.Vector3(
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random(),
    ).multiplyScalar(n > 35 ? 14 : 8);
    a.ttl = 0.28 + Math.random() * 0.46;
  }
}
let roll = 0,
  firstPlay = true;
function draw(g, t, dt, ready) {
  const pos = dustGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, ((pos.getY(i) + 12 + dt * (0.38 + (i % 7) * 0.15)) % 24) - 12);
    pos.setX(i, pos.getX(i) + Math.sin(i + t) * dt * 0.22);
  }
  pos.needsUpdate = true;
  const b = g.ball,
    boss = g.boss,
    rage = boss.hp <= 36;
  if (g.stage === "won") death += dt;
  else death = 0;
  const narrow = innerWidth < innerHeight * 0.99;
  const aspect =
    renderer.domElement.clientWidth / renderer.domElement.clientHeight;
  cam.aspect = aspect;
  cam.position.set(0, -16, 34);
  cam.lookAt(0, 0.38, 0);
  cam.zoom = Math.min(1.035, aspect * (narrow ? 1.36 : 1.26));
  cam.updateProjectionMatrix();
  roll += (g.lean * 0.107 - roll) * Math.min(1, dt * 6);
  base.rotation.z = -roll;
  base.position.x = Math.sin(t * 140) * jolt;
  jolt = Math.max(0, jolt - dt);
  blob.position.set(b.x, b.y - 0.12, 0.035);
  ballModel.position.set(b.x, b.y, 0.32);
  gleam.position.set(b.x, b.y, 0.67);
  ballGlow.material.color.set(b.hot > 0 ? 0xffc02e : 0x24ffff);
  for (let i = trail.length - 1; i >= 0; i--) {
    const a = trail[i];
    a.visible = b.wait <= 0 && distance(a.position, b) < 2.3;
    a.material = b.hot > 0 ? light : ice;
    a.position.lerpVectors(
      ballModel.position,
      i ? trail[i - 1].position : ballModel.position,
      Math.min(1, 0.016 / Math.max(dt, 0.001)),
    );
  }
  g.bats.forEach((f, i) => {
    const a = batModels[i];
    a.position.set(f.x, f.y, 0);
    a.rotation.z = (0.43 - f.lift * 1.02) * f.d;
  });
  g.bells.forEach((a, i) => {
    const p = bellModels[i];
    p.position.z += ((a.on ? 0 : -2) - p.position.z) * dt * 9;
    p.visible = p.position.z > -1.8;
    p.scale.setScalar(Math.max(0.01, 1 + p.position.z * 0.5));
  });
  g.bumpers.forEach((a, i) => (bumpModels[i].scale.z = a.lit > g.t ? 1.38 : 1));
  const sleeping = g.stage === "bells" && !ready;
  owl.visible = death < 1.4 && !sleeping;
  scars.visible = rage;
  owlShade.visible = owl.visible;
  owlShade.position.x = boss.x;
  const s = sleeping
    ? 0.001
    : g.stage === "eye"
      ? 0.62
      : ready
        ? 1
        : clamp(1 - g.wake / 0.85, 0.02, 1);
  owl.scale.setScalar(s);
  owl.position.set(
    boss.x,
    boss.y +
      (sleeping ? 4 : 0) +
      (g.stage === "eye" ? 1.56 : 0) +
      Math.sin(t * 2.5) * 0.085 -
      death * 3,
    0.94 + boss.flash * 2 - death * 3,
  );
  halo.rotation.z = t * 0.13;
  head.rotation.z = Math.sin(t * 1.7) * 0.08 + death * 2;
  head.rotation.y = clamp((b.x - boss.x) * 0.053, -0.2, 0.2);
  pupils.forEach((o, i) => {
    o.position.x = (i ? 1 : -1) * 0.771 + head.rotation.y * 0.48;
    o.scale.x = rage ? 0.069 : 0.126;
  });
  wings.forEach((o, i) => {
    const d = i ? 1 : -1;
    o.rotation.z =
      d *
      (0.04 +
        Math.sin(t * (rage ? 5 : 2.4)) * 0.098 +
        (g.attack < 0.75 ? 0.19 : 0) -
        death);
    o.rotation.y = d * (Math.sin(t * 2) * 0.11 + 0.15);
  });
  rim.color.set(boss.flash > 0 ? 0xfffdda : rage ? 0xed1040 : 0xff4a12);
  rim.intensity = boss.flash > 0 ? 300 : 88 + Math.sin(t * 6) * 13;
  core.visible = g.stage === "eye";
  core.position.set(boss.x, boss.y, 1);
  missiles.forEach((o, i) => {
    const p = g.shots[i];
    o.visible = !!p;
    if (p) {
      o.position.set(p.x, p.y, 0.42);
      o.rotation.z = Math.atan2(p.vx, -p.vy);
      o.children[0].material = o.children[2].material = p.back ? ice : fire;
      o.children[3].material.color.set(p.back ? 0x00ffff : 0xff3300);
    }
  });
  marks.forEach((a, i) => {
    a.visible =
      g.stage === "fight" &&
      g.attack <= 0.75 &&
      !(g.round % 2) &&
      (rage || i < 2);
    if (a.visible) {
      const dx = g.mark + (rage ? (i - 1) * 2.6 : (i - 0.5) * 2.3) - boss.x,
        dy = -5.7 - boss.y;
      a.position.set(boss.x + dx / 2, boss.y + dy / 2, 0.07);
      a.rotation.z = -Math.atan2(dx, dy);
      a.scale.y = Math.hypot(dx, dy);
      a.scale.x = 0.047 + 0.019 * Math.sin(t * 26);
    }
  });
  for (const a of grit) {
    a.m.visible = a.ttl > 0;
    if (a.ttl > 0) {
      a.ttl -= dt;
      a.v.z -= 15 * dt;
      a.m.position.addScaledVector(a.v, dt);
      a.m.scale.setScalar(Math.max(0, a.ttl * 2));
    }
  }
  // 無加速環境は動かない建築を一度描き、前景だけを更新する。
  if (soft) {
    if (dirty) {
      const prev = base.children.map((c) => c.visible);
      base.children.forEach(
        (c) =>
          (c.visible =
            c === hall || c === hallLights || (!!c.isLight && c !== gleam)),
      );
      base.rotation.z = 0;
      base.position.x = 0;
      scene.background = new T.Color(0x100b17);
      renderer.setPixelRatio(1);
      renderer.render(scene, cam);
      backdrop.width = renderer.domElement.width;
      backdrop.height = renderer.domElement.height;
      backdrop.getContext("2d").drawImage(renderer.domElement, 0, 0);
      base.children.forEach((c, i) => (c.visible = prev[i]));
      hall.visible = hallLights.visible = false;
      scene.background = null;
      dirty = false;
      renderer.setPixelRatio(
        Math.min(1.25, (ready ? 1080 : 660) / worldEl.clientWidth),
      );
    }
    if (!ready && firstPlay) {
      renderer.setPixelRatio(Math.min(1.1, 650 / worldEl.clientWidth));
      firstPlay = false;
    }
    worldEl.style.transform =
      "rotate(" + roll + "rad) translateX(" + base.position.x * 3 + "%)";
    base.rotation.z = 0;
    base.position.x = 0;
  }
  renderer.render(scene, cam);
  dirty = false;
}
function resize() {
  dirty = true;
  const el = document.querySelector("#world");
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setSize(el.clientWidth, el.clientHeight);
}
window.addEventListener("resize", resize);
resize();
