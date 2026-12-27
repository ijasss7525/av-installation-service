import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
{
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches,
    cv = document.getElementById("gl");
  gsap.registerPlugin(ScrollTrigger);
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.15;
  const S = new T.Scene();
  S.background = new T.Color("#140205");
  S.fog = new T.Fog("#1c0307", 22, 52);
  const C = new T.PerspectiveCamera(40, 1, 0.1, 90);
  const M = (c, r = 0.8, m = 0, o = {}) =>
    new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const add = (g, m, x = 0, y = 0, z = 0, p = S) => {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  const box = (w, h, d, r = 0.04) => new RoundedBoxGeometry(w, h, d, 2, r);
  const black = M("#17090c", 0.55, 0.3),
    steel = M("#6d5a5c", 0.35, 0.9);
  // shell
  add(new T.PlaneGeometry(40, 60), M("#2a060d", 0.95), 0, -0.02, 18).rotation.x = -Math.PI / 2;
  add(new T.PlaneGeometry(40, 16), M("#3a0812", 1), 0, 7, -3.4);
  add(new T.BoxGeometry(23, 1, 7), M("#5b2418", 0.32, 0.1), 0, 0.5, -0.2);
  const lip = add(
    new T.BoxGeometry(23, 0.05, 0.05),
    new T.MeshBasicMaterial({ color: new T.Color("#ffb98a").multiplyScalar(2) }),
    0,
    0.94,
    3.33,
  );
  // curtains
  for (const s of [-1, 1]) {
    const g = new T.PlaneGeometry(5.5, 11, 140, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setZ(i, Math.sin(p.getX(i) * 8.5) * 0.2 + Math.sin(p.getX(i) * 3.1) * 0.12);
    g.computeVertexNormals();
    add(g, M("#a3122b", 0.75, 0, { side: 2 }), s * 10.6, 6, -1.5);
  }
  {
    const g = new T.PlaneGeometry(27, 1.9, 300, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7) * 0.16);
    g.computeVertexNormals();
    add(g, M("#8f0f25", 0.75, 0, { side: 2 }), 0, 10.9, -0.6);
  }
  // side wall fins with light strips
  {
    const n = 26,
      f = new T.InstancedMesh(new T.BoxGeometry(0.5, 12, 0.18), M("#5a1019", 0.7), n * 2),
      l = new T.InstancedMesh(
        new T.BoxGeometry(0.03, 3.2, 0.03),
        new T.MeshBasicMaterial({ color: new T.Color("#ff9a66").multiplyScalar(1.5) }),
        n,
      ),
      m = new T.Matrix4();
    let k = 0,
      q = 0;
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        m.makeTranslation(s * (13.4 + (i % 2) * 0.12), 6, 3 + i * 1);
        f.setMatrixAt(k++, m);
        if (i % 2) {
          m.makeTranslation(s * 13.1, 4.4, 3 + i);
          l.setMatrixAt(q++, m);
        }
      }
    S.add(f, l);
    for (const s of [-1, 1])
      add(new T.PlaneGeometry(40, 14), M("#34070e", 1), s * 13.7, 6, 18).rotation.y = (-s * Math.PI) / 2;
  }
  // seats
  {
    const rows = 14,
      per = 20,
      a = new T.InstancedMesh(box(0.62, 0.72, 0.14, 0.07), M("#b3142f", 0.72), rows * per),
      b = new T.InstancedMesh(box(0.58, 0.15, 0.5, 0.06), M("#8b0f24", 0.8), rows * per),
      d = new T.Object3D();
    let k = 0;
    for (let r = 0; r < rows; r++) {
      const y = r * 0.26,
        z = 6.5 + r * 1.18;
      add(new T.BoxGeometry(26, 0.26, 1.18), M("#22050a", 1), 0, y - 0.13, z);
      for (let i = 0; i < per; i++) {
        const u = i - (per - 1) / 2,
          x = u * 0.72 + Math.sign(u) * 0.75;
        d.position.set(x, y + 0.72, z + 0.28 + Math.abs(x) * -0.0);
        d.rotation.set(0.14, 0, 0);
        d.updateMatrix();
        a.setMatrixAt(k, d.matrix);
        d.position.set(x, y + 0.42, z);
        d.rotation.set(-0.08, 0, 0);
        d.updateMatrix();
        b.setMatrixAt(k++, d.matrix);
      }
    }
    S.add(a, b);
  }
  // LED wall
  const U = { t: { value: 2 } },
    led = new T.ShaderMaterial({
      uniforms: U,
      vertexShader:
        "attribute vec2 g;varying vec2 v;void main(){v=g;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float t;varying vec2 v;
void main(){vec2 p=v;vec3 c=mix(vec3(1.,.42,.2),vec3(1.,.83,.6),smoothstep(.25,1.,p.y));
float d=distance(p*vec2(2.,1.),vec2(1.34,.66));c=mix(c,vec3(1.,.96,.86),smoothstep(.17,.165,d));
for(int i=0;i<7;i++){float f=float(i);float e=.66-.095*f+.075*sin(p.x*(3.2+f*.9)+t*(.22+.05*f)+f*1.9)+.035*sin(p.x*(9.+f*2.)-t*.35+f);
vec3 k=mix(vec3(.93,.2,.16),vec3(.03,.33,.36),f/6.);k+=vec3(.12,.2,.16)*smoothstep(.05,.0,e-p.y)*.8;c=mix(c,k,smoothstep(.002,-.002,p.y-e));}
vec2 q=p*vec2(256.,128.),w=fwidth(q);vec2 h=abs(fract(q)-.5);float dot_=smoothstep(.5,.3,max(h.x,h.y));float far=clamp(max(w.x,w.y)*1.6,0.,1.);c*=mix(dot_*1.25,1.,far);
gl_FragColor=vec4(c*c*.92,1.);}`,
    });
  const cab = [],
    wall = new T.Group();
  S.add(wall);
  wall.position.set(0, 4.5, -1.6);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      const o = new T.Group(),
        g = new T.PlaneGeometry(1.485, 1.485),
        uv = g.attributes.uv,
        a = new Float32Array(8);
      for (let k = 0; k < 4; k++) {
        a[k * 2] = (i + uv.getX(k)) / 8;
        a[k * 2 + 1] = (j + uv.getY(k)) / 4;
      }
      g.setAttribute("g", new T.BufferAttribute(a, 2));
      add(g, led, 0, 0, 0.1, o);
      add(box(1.48, 1.48, 0.16, 0.02), black, 0, 0, 0.01, o);
      const x = (i - 3.5) * 1.5,
        y = (j - 1.5) * 1.5;
      o.position.set(x, y, 0);
      wall.add(o);
      const h = Math.sin(i * 12.9 + j * 78.2) * 43758.5;
      cab.push({ o, x, y, r: h - Math.floor(h), i });
    }
  for (let i = 0; i <= 8; i++) add(new T.BoxGeometry(0.07, 7, 0.07), steel, (i - 4) * 1.5, -0.4, -0.35, wall);
  for (let j = 0; j < 5; j++) add(new T.BoxGeometry(12.1, 0.07, 0.07), steel, 0, (j - 2) * 1.5, -0.28, wall);
  // reflection on stage
  {
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 v;void main(){float e=smoothstep(0.,.12,v.x)*smoothstep(1.,.88,v.x);gl_FragColor=vec4(mix(vec3(.05,.2,.2),vec3(.7,.2,.1),1.-v.y)*pow(v.y,1.6)*e*.55,1.);}",
    });
    add(new T.PlaneGeometry(13, 4.4), m, 0, 1.012, 0.8).rotation.x = -Math.PI / 2;
  }
  // line arrays
  const grille = M("#241014", 0.6, 0.4);
  for (const s of [-1, 1]) {
    const g = new T.Group();
    S.add(g);
    g.position.set(s * 7.6, 9.2, 1.6);
    g.rotation.y = -s * 0.16;
    add(new T.BoxGeometry(1.3, 0.1, 0.8), steel, 0, 0.32, 0, g);
    for (const x of [-0.5, 0.5]) add(new T.CylinderGeometry(0.018, 0.018, 3.4), steel, x, 2, 0, g);
    let y = 0,
      z = 0,
      a = 0;
    for (let i = 0; i < 8; i++) {
      const e = new T.Group();
      e.position.set(0, y, z);
      e.rotation.x = a;
      add(box(1.34, 0.44, 0.62, 0.04), black, 0, 0, 0, e);
      for (const x of [-0.42, 0.42]) {
        const c = add(new T.CylinderGeometry(0.17, 0.17, 0.02, 28), grille, x, 0, 0.315, e);
        c.rotation.x = Math.PI / 2;
        const r = add(new T.TorusGeometry(0.17, 0.014, 8, 32), steel, x, 0, 0.325, e);
      }
      add(box(0.36, 0.3, 0.03, 0.01), steel, 0, 0, 0.31, e);
      for (const x of [-0.69, 0.69]) add(new T.BoxGeometry(0.03, 0.3, 0.4), steel, x, 0, 0, e);
      g.add(e);
      y -= 0.47 * Math.cos(a);
      z -= 0.47 * Math.sin(a);
      a += 0.012 + i * 0.014;
    }
    for (const x of [-0.75, 0.75]) {
      const b = add(box(1.35, 0.95, 0.9, 0.04), black, s * 8.9 + x * 0.95, 1.48, 2.3);
      add(new T.CylinderGeometry(0.36, 0.36, 0.02, 36), grille, b.position.x, 1.48, 2.76).rotation.x =
        Math.PI / 2;
      add(new T.TorusGeometry(0.36, 0.016, 8, 44), steel, b.position.x, 1.48, 2.77);
    }
  }
  // truss and beams
  for (const y of [9.9, 10.3])
    for (const z of [2.4, 2.8]) {
      const t = add(new T.CylinderGeometry(0.03, 0.03, 20), steel, 0, y, z);
      t.rotation.z = Math.PI / 2;
    }
  const beam = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: T.AdditiveBlending,
    uniforms: { c: { value: new T.Color("#ffc9a0") } },
    vertexShader:
      "varying vec2 v;varying vec3 n;varying vec3 e;void main(){v=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
    fragmentShader:
      "uniform vec3 c;varying vec2 v;varying vec3 n;varying vec3 e;void main(){float f=pow(abs(dot(normalize(n),e)),2.2);gl_FragColor=vec4(c*f*pow(v.y,1.7)*.3,1.);}",
  });
  const beams = [];
  for (let i = 0; i < 7; i++) {
    const g = new T.ConeGeometry(1.15, 9.4, 36, 1, true);
    g.translate(0, -4.7, 0);
    const x = (i - 3) * 2.6,
      b = add(g, beam, x, 9.7, 2.6);
    b.rotation.z = (i - 3) * 0.05;
    b.rotation.x = 0.1;
    beams.push(b);
    const h = add(new T.CylinderGeometry(0.16, 0.2, 0.5, 20), black, x, 9.85, 2.6);
  }
  // lectern, control desk
  {
    const g = new T.Group();
    g.position.set(4.7, 1, 2);
    S.add(g);
    add(box(0.8, 1.15, 0.5, 0.04), M("#6b2a1c", 0.4), 0, 0.57, 0, g);
    add(box(0.95, 0.06, 0.62, 0.02), black, 0, 1.2, 0.04, g).rotation.x = 0.25;
    const m = add(new T.CylinderGeometry(0.012, 0.012, 0.5), steel, 0, 1.45, 0.1, g);
    m.rotation.x = 0.35;
    add(new T.SphereGeometry(0.035, 12, 12), black, 0, 1.68, 0.19, g);
  }
  const desk = new T.Group();
  desk.position.set(-7.6, 1, 2.6);
  desk.rotation.y = 0.55;
  S.add(desk);
  add(box(2.9, 0.1, 1.15, 0.03), M("#6b2a1c", 0.4), 0, 0.86, 0, desk);
  for (const x of [-1.3, 1.3]) add(box(0.12, 0.86, 1, 0.02), black, x, 0.43, 0, desk);
  {
    const con = new T.Group();
    con.position.set(-0.35, 0.98, 0.12);
    con.rotation.x = 0.16;
    desk.add(con);
    add(box(1.75, 0.13, 0.8, 0.03), black, 0, 0, 0, con);
    const n = 16,
      f = new T.InstancedMesh(box(0.05, 0.05, 0.09, 0.01), M("#b08a80", 0.5), n),
      kn = new T.InstancedMesh(
        new T.CylinderGeometry(0.018, 0.022, 0.05, 12),
        new T.MeshBasicMaterial({ color: "#6fe3d2" }),
        n * 3,
      ),
      m = new T.Matrix4();
    for (let i = 0; i < n; i++) {
      const x = -0.78 + i * 0.104;
      add(new T.BoxGeometry(0.012, 0.01, 0.34), steel, x, 0.07, 0.18, con);
      m.makeTranslation(x, 0.09, 0.18 + Math.sin(i * 1.7) * 0.11);
      f.setMatrixAt(i, m);
      for (let j = 0; j < 3; j++) {
        m.makeTranslation(x, 0.09, -0.32 + j * 0.1);
        kn.setMatrixAt(i * 3 + j, m);
      }
    }
    con.add(f, kn);
  }
  const scr = (w, h, x, y, z, seed) => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 320;
    const k = c.getContext("2d");
    k.fillStyle = "#06262a";
    k.fillRect(0, 0, 512, 320);
    for (let i = 0; i < 26; i++) {
      const v = 90 + Math.abs(Math.sin(i * 0.7 + seed) + Math.sin(i * 1.9)) * 75;
      k.fillStyle = v > 200 ? "#ff8a5c" : "#6fe3d2";
      k.fillRect(18 + i * 18.4, 300 - v, 12, v);
    }
    k.fillStyle = "#fff1e2";
    k.fillRect(18, 18, 150, 10);
    k.fillRect(18, 38, 90, 10);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    const g = new T.Group();
    g.position.set(x, y, z);
    desk.add(g);
    add(box(w + 0.06, h + 0.06, 0.05, 0.02), black, 0, 0, 0, g);
    add(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t }), 0, 0, 0.03, g);
    add(new T.CylinderGeometry(0.03, 0.03, 0.3), steel, 0, -h / 2 - 0.12, -0.03, g);
    return g;
  };
  scr(0.95, 0.58, -0.75, 1.5, -0.35, 1).rotation.y = 0.12;
  scr(0.95, 0.58, 0.3, 1.5, -0.35, 3).rotation.y = -0.12;
  {
    const r = new T.Group();
    r.position.set(1.05, 0.92, -0.05);
    desk.add(r);
    add(box(0.62, 1.15, 0.6, 0.03), black, 0, 0.57, 0, r);
    for (let i = 0; i < 7; i++) {
      add(new T.BoxGeometry(0.52, 0.11, 0.02), steel, 0, 0.12 + i * 0.145, 0.31, r);
      for (let j = 0; j < 4; j++)
        add(
          new T.BoxGeometry(0.018, 0.018, 0.01),
          new T.MeshBasicMaterial({ color: j % 3 ? "#6fe3d2" : "#ff8a5c" }),
          -0.2 + j * 0.045,
          0.12 + i * 0.145,
          0.325,
          r,
        );
    }
  }
  // lights
  S.add(new T.HemisphereLight("#ff9d86", "#3a0510", 0.55));
  const pl = (c, i, x, y, z, d = 30) => {
    const l = new T.PointLight(c, i, d, 1.6);
    l.position.set(x, y, z);
    S.add(l);
  };
  pl("#ff8456", 150, -3.5, 5, 3.5);
  pl("#ffb183", 150, 3.5, 5.5, 3.5);
  pl("#ff5a4a", 60, 0, 8, 14, 26);
  pl("#3fd9c9", 22, -5, 2.5, 5, 9);
  pl("#ff9a6a", 45, -11, 5, 7, 14);
  pl("#ff9a6a", 45, 11, 5, 7, 14);
  pl("#ffd6b8", 24, -6.4, 3.6, 5.2, 7);
  pl("#ffd0b0", 40, 6, 7, 6.5, 9);
  const comp = new EffectComposer(R),
    bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.42, 0.7, 0.82);
  comp.addPass(new RenderPass(S, C));
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  // camera story
  const K = [
    { x: 0, y: 6, z: 26, a: 0, b: 3.7, c: 0, sx: 0, sy: 0.13, e: 0 },
    { x: -5.2, y: 4.7, z: 15.5, a: 0, b: 4.6, c: -1.6, sx: -0.2, sy: 0.02, e: 1 },
    { x: 4.2, y: 4.1, z: 8.2, a: 7.4, b: 7.5, c: 1.4, sx: 0.2, sy: 0, e: 0 },
    { x: -4.1, y: 3.2, z: 7.2, a: -7.5, b: 2, c: 2.3, sx: -0.17, sy: 0, e: 0 },
    { x: 3.4, y: 4.6, z: 17, a: 0, b: 4.4, c: 0, sx: 0.2, sy: 0, e: 0 },
  ];
  ScrollTrigger.create({
    trigger: "#work",
    start: "top 80px",
    endTrigger: "footer",
    end: "bottom top",
    toggleClass: { targets: "header", className: "solid" },
  });
  const s = { ...K[0] },
    tl = gsap.timeline({
      scrollTrigger: {
        trigger: "#shots",
        start: "top top",
        end: "bottom bottom",
        scrub: still ? true : 0.9,
        onUpdate: () => {
          dirty = 1;
        },
      },
      onUpdate: () => {
        dirty = 1;
      },
    });
  K.slice(1).forEach((k) => tl.to(s, { ...k, duration: 1, ease: "power1.inOut" }));
  let dirty = 1,
    W = 0,
    H = 0,
    mx = 0,
    my = 0,
    cx = 0,
    cy = 0;
  const size = () => {
    const w = cv.clientWidth,
      h = cv.clientHeight;
    if (w === W && Math.abs(h - H) < 90 && H) return;
    W = w;
    H = h;
    const d = Math.min(devicePixelRatio, w < 760 ? 1.5 : 1.6);
    R.setPixelRatio(d);
    R.setSize(w, h, false);
    comp.setPixelRatio(d);
    comp.setSize(w, h);
    C.aspect = w / h;
    C.fov = w / h < 0.8 ? 66 : w / h < 1.2 ? 54 : 40;
    dirty = 1;
  };
  addEventListener("resize", size);
  size();
  addEventListener("pointermove", (e) => {
    mx = e.clientX / innerWidth - 0.5;
    my = e.clientY / innerHeight - 0.5;
  });
  const draw = () => {
    const tall = W / H < 0.8;
    cx += (mx - cx) * 0.05;
    cy += (my - cy) * 0.05;
    C.position.set(s.x + cx * 0.9, s.y - cy * 0.5, s.z);
    C.lookAt(s.a, s.b, s.c);
    C.setViewOffset(W, H, tall ? 0 : s.sx * W, (tall ? 0.2 : s.sy) * H, W, H);
    for (const k of cab) {
      const e = Math.max(0, Math.min(1, s.e * 1.5 - k.r * 0.5)),
        q = e * e * (3 - 2 * e);
      k.o.position.set(k.x * (1 + q * 0.2), k.y * (1 + q * 0.24), q * (1 + k.r * 1.7));
      k.o.rotation.set(q * (k.r - 0.5) * 0.5, q * (0.5 - k.r) * 0.8, 0);
    }
    beams.forEach((b, i) => (b.rotation.z = (i - 3) * 0.05 + Math.sin(U.t.value * 0.35 + i) * 0.07));
    comp.render();
  };
  if (!still) {
    const l = new Lenis({ anchors: true });
    l.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => l.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const shots = document.getElementById("shots");
  gsap.ticker.add((t, dt) => {
    if (document.hidden || shots.getBoundingClientRect().bottom < 0) return;
    if (still) {
      if (dirty) {
        dirty = 0;
        draw();
      }
      return;
    }
    U.t.value += Math.min(dt, 60) / 1000;
    draw();
  });
  document.getElementById("wait").remove();
}
