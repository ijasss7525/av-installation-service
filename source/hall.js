import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import gsap from "gsap";
import Lenis from "lenis";
// Starts the 3D hall. site.js changes the screen with go(0) to go(6)
export function startHall() {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches,
    cv = document.getElementById("gl");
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
  const drapes = [],
    cones = [[], []];
  for (const s of [-1, 1]) {
    const g = new T.PlaneGeometry(5.5, 11, 140, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setZ(i, Math.sin(p.getX(i) * 8.5) * 0.2 + Math.sin(p.getX(i) * 3.1) * 0.12);
    g.computeVertexNormals();
    drapes.push(add(g, M("#a3122b", 0.75, 0, { side: 2 }), s * 10.6, 6, -1.5));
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
  const U = { t: { value: 2 }, m: { value: new T.Vector2(0.67, 0.66) }, h: { value: 0 } },
    led = new T.ShaderMaterial({
      uniforms: U,
      vertexShader:
        "attribute vec2 g;varying vec2 v;void main(){v=g;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float t,h;uniform vec2 m;varying vec2 v;
void main(){vec2 p=v;vec2 o=(p-m)*vec2(2.,1.);float l=length(o)+1e-4;if(h>0.)p+=o/l*sin(l*34.-t*7.)*exp(-l*5.)*.014*h;
vec3 c=mix(vec3(1.,.42,.2),vec3(1.,.83,.6),smoothstep(.25,1.,p.y));float night=h*(1.-smoothstep(.22,.5,m.y));
if(night>0.){c=mix(c,mix(vec3(.5,.1,.16),vec3(.03,.05,.12),smoothstep(.35,.85,p.y)),night);vec2 s=p*vec2(64.,32.),f=floor(s);float r=fract(sin(dot(f,vec2(12.9,78.2)))*43758.5);
c+=vec3(1.,.93,.8)*step(.93,r)*smoothstep(.32,.0,length(fract(s)-.5))*(.55+.45*sin(t*2.5+r*90.))*night*1.6;}
float d=distance(p*vec2(2.,1.),mix(vec2(1.34,.66),m*vec2(2.,1.),h));c=mix(c,vec3(1.,.96,.86),smoothstep(.17,.165,d));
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
        "varying vec2 v;void main(){float e=smoothstep(0.,.12,v.x)*smoothstep(1.,.88,v.x);gl_FragColor=vec4(mix(vec3(.05,.2,.2),vec3(.7,.2,.1),1.-v.y)*pow(max(v.y,0.),1.6)*e*.55,1.);}",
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
        cones[s < 0 ? 0 : 1].push({ c, r, i });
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
      "uniform vec3 c;varying vec2 v;varying vec3 n;varying vec3 e;void main(){float f=pow(max(abs(dot(normalize(n),e)),1e-4),2.2);gl_FragColor=vec4(c*f*pow(max(v.y,0.),1.7)*.3,1.);}",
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
  const mixer = {};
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
    Object.assign(mixer, { f, kn, n, m });
  }
  const scr = (w, h, x, y, z, seed) => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 320;
    const k = c.getContext("2d");
    // amount and time are 0 for the resting picture; the mouse makes the bars dance
    const meters = (amount = 0, time = 0) => {
      k.fillStyle = "#06262a";
      k.fillRect(0, 0, 512, 320);
      for (let i = 0; i < 26; i++) {
        const v =
          90 +
          Math.abs(Math.sin(i * 0.7 + seed + time * 2.1) + Math.sin(i * 1.9 - time * 5)) * 75 +
          amount * Math.abs(Math.sin(time * 9 + i)) * 38;
        k.fillStyle = v > 200 ? "#ff8a5c" : "#6fe3d2";
        k.fillRect(18 + i * 18.4, 300 - v, 12, v);
      }
      k.fillStyle = "#fff1e2";
      k.fillRect(18, 18, 150, 10);
      k.fillRect(18, 38, 90, 10);
    };
    meters();
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    (mixer.screens ||= []).push({ meters, t });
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
  const house = [new T.HemisphereLight("#ff9d86", "#3a0510", 0.55)]; // everything that dims for the lighting step
  S.add(house[0]);
  const pl = (c, i, x, y, z, d = 30) => {
    const l = new T.PointLight(c, i, d, 1.6);
    l.position.set(x, y, z);
    S.add(l);
    house.push(l);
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
  // How strongly each thing is reacting to the mouse, 0 to 1. All 0 when nobody is hovering
  const react = { led: 0, left: 0, right: 0, desk: 0, podium: 0, cams: 0, seats: 0, rig: 0 },
    lean = new T.Vector2(),
    aimAt = new T.Vector3(0, 2, 2), // where the stage lights point while the mouse moves
    warm = new T.Color("#ffc9a0");
  // Podium step: the lectern gets its screen, microphones and light.
  // Hidden until that step, so the earlier steps look as they always did
  const pod = new T.Group(),
    gold = new T.MeshBasicMaterial({ color: new T.Color("#ffb98a").multiplyScalar(1.5) });
  S.add(pod);
  pod.position.set(4.7, 1, 2);
  pod.visible = false;
  const front = new T.Group();
  pod.add(front);
  front.position.set(0, 0.62, 0.255);
  add(box(0.74, 0.84, 0.03, 0.02), black, 0, 0, 0, front);
  const sign = document.createElement("canvas");
  sign.width = 560;
  sign.height = 640;
  const paint = (hello = "Welcome", font = '800 118px "Big Shoulders", "Arial Narrow", sans-serif') => {
    const k = sign.getContext("2d"),
      sky = k.createLinearGradient(0, 0, 0, 640);
    sky.addColorStop(0, "#7d1022");
    sky.addColorStop(1, "#2c060d");
    k.fillStyle = sky;
    k.fillRect(0, 0, 560, 640);
    ["#d8432f", "#a32a3a", "#0e6b70", "#073f47"].forEach((c, i) => {
      k.fillStyle = c;
      k.beginPath();
      k.moveTo(0, 640);
      for (let x = 0; x <= 560; x += 8)
        k.lineTo(x, 400 + i * 58 + Math.sin(x / (80 + i * 22) + i * 1.8) * 24);
      k.lineTo(560, 640);
      k.fill();
    });
    k.fillStyle = "#fff1e2";
    k.textAlign = "center";
    k.font = font;
    k.fillText(hello, 280, 210, 500);
    k.font = "500 40px Figtree, sans-serif";
    k.fillText("Annual day", 280, 282);
  };
  paint();
  const signMap = new T.CanvasTexture(sign);
  signMap.colorSpace = T.SRGBColorSpace;
  signMap.anisotropy = 8;
  document.fonts?.ready.then(() => {
    paint();
    signMap.needsUpdate = true;
  });
  const signGlow = new T.MeshBasicMaterial({ map: signMap, color: "#000" });
  add(new T.PlaneGeometry(0.68, 0.777), signGlow, 0, 0, 0.017, front);
  for (const x of [-0.41, 0.41]) add(new T.BoxGeometry(0.014, 1.08, 0.014), gold, x, 0.57, 0.255, pod);
  // two bending microphones, a reading light and the speaker's screen
  const stems = [-1, 1].map((q) => {
    const g = new T.Group(),
      bend = new T.CatmullRomCurve3([
        new T.Vector3(0, 0, 0),
        new T.Vector3(0, 0.26, 0.03),
        new T.Vector3(-q * 0.04, 0.5, 0),
        new T.Vector3(-q * 0.1, 0.62, -0.1),
      ]);
    pod.add(g);
    g.position.set(q * 0.33, 1.2, 0.05);
    add(new T.CylinderGeometry(0.045, 0.055, 0.04, 28), black, 0, 0.02, 0, g);
    add(new T.TubeGeometry(bend, 40, 0.011, 10), steel, 0, 0, 0, g);
    const tip = add(new T.CapsuleGeometry(0.032, 0.09, 8, 20), black, -q * 0.118, 0.645, -0.14, g);
    tip.rotation.set(-1.1, 0, q * 0.3);
    const ring = add(new T.TorusGeometry(0.02, 0.007, 10, 28), gold, -q * 0.097, 0.617, -0.094, g);
    ring.rotation.x = 0.5;
    return g;
  });
  const tablet = new T.Group();
  pod.add(tablet);
  tablet.position.set(0, 1.25, -0.1);
  tablet.rotation.x = -0.5;
  add(box(0.46, 0.3, 0.022, 0.01), black, 0, 0.15, 0, tablet);
  add(new T.BoxGeometry(0.1, 0.012, 0.004), gold, 0, 0.15, 0.013, tablet);
  const voice = [0, 1, 2].map(() => {
    const m = new T.MeshBasicMaterial({ color: "#6fe3d2", transparent: true, depthWrite: false, opacity: 0 }),
      o = add(new T.RingGeometry(0.975, 1, 72), m, 0, 1.84, -0.06, pod);
    o.material.side = 2;
    return o;
  });
  const podium = () => {
    const step = (a, b) => T.MathUtils.smoothstep(s.p, a, b),
      on = s.p > 0.002;
    pod.visible = on;
    if (!on) return;
    front.scale.y = Math.max(0.001, step(0.25, 0.6));
    signGlow.color.setScalar(step(0.55, 0.85));
    stems.forEach((g, i) => {
      g.scale.setScalar(Math.max(0.001, step(0.35 + i * 0.12, 0.7 + i * 0.12)));
      g.rotation.set(react.podium * lean.y * 0.5, react.podium * lean.x * 1.4, react.podium * lean.x * -0.32);
    });
    tablet.scale.setScalar(Math.max(0.001, step(0.45, 0.8)));
    voice.forEach((o, i) => {
      const q = (U.t.value * 0.32 + i / 3) % 1,
        loud = 1 + react.podium;
      o.scale.setScalar(0.12 + q * 0.85 * (1 + react.podium * 0.35));
      o.material.opacity = step(0.8, 1) * (1 - s.w) * Math.sin(Math.PI * q) * 0.5 * loud;
    });
  };
  // CCTV step: two cameras come down from the ceiling and the LED wall shows what they see.
  // Everything here stays hidden until the last step, so the earlier steps look as they always did
  const cctv = new T.Group(),
    feeds = new T.Group();
  S.add(cctv, feeds);
  cctv.visible = feeds.visible = false;
  const shell = M("#f6ece4", 0.38, 0.05, { emissive: "#8a7a72", emissiveIntensity: 0.3 }),
    glass = M("#0b0506", 0.08, 0.6),
    lamp = new T.MeshBasicMaterial({ color: new T.Color("#ff3b30").multiplyScalar(1.8) }),
    view = beam.clone();
  view.uniforms.c.value = new T.Color("#6fe3d2").multiplyScalar(0.8);
  const cone = (p, r, l) => {
    const g = new T.ConeGeometry(r, l, 40, 1, true);
    g.translate(0, -l / 2, 0);
    g.rotateX(-Math.PI / 2); // points along +z, like the lens
    return add(g, view, 0, 0, 0, p);
  };
  // turning dome camera
  const dome = new T.Group(),
    eye = new T.Group();
  cctv.add(dome);
  dome.position.set(-1.75, 6.2, 11.6);
  dome.scale.setScalar(0.88);
  add(new T.CylinderGeometry(0.05, 0.05, 9), shell, 0, 4.9, 0, dome);
  add(new T.CylinderGeometry(0.2, 0.34, 0.16, 48), shell, 0, 0.4, 0, dome);
  add(new T.CylinderGeometry(0.4, 0.4, 0.34, 48), shell, 0, 0.16, 0, dome);
  add(new T.TorusGeometry(0.385, 0.03, 12, 56), steel, 0, -0.01, 0, dome).rotation.x = Math.PI / 2;
  add(new T.SphereGeometry(0.36, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), glass, 0, -0.01, 0, dome);
  add(new T.SphereGeometry(0.022, 12, 12), lamp, 0.18, 0.16, 0.36, dome);
  dome.add(eye);
  eye.position.y = -0.12;
  add(new T.CylinderGeometry(0.13, 0.13, 0.1, 32), steel, 0, 0, 0.3, eye).rotation.x = Math.PI / 2;
  add(new T.CylinderGeometry(0.09, 0.09, 0.02, 32), glass, 0, 0, 0.36, eye).rotation.x = Math.PI / 2;
  cone(eye, 2.1, 9);
  // a light in each lens, on only while the cameras look at the mouse
  const iris = new T.MeshBasicMaterial({ color: new T.Color("#6fe3d2").multiplyScalar(2) }),
    pupils = [add(new T.SphereGeometry(0.06, 20, 20), iris, 0, 0, 0.37, eye)];
  // bullet camera
  const bullet = new T.Group(),
    barrel = new T.Group();
  cctv.add(bullet);
  bullet.position.set(0.35, 6.3, 11.6);
  add(new T.CylinderGeometry(0.05, 0.05, 9), shell, 0, 4.65, 0, bullet);
  add(new T.SphereGeometry(0.11, 24, 24), shell, 0, 0.16, 0, bullet);
  bullet.add(barrel);
  barrel.position.y = -0.14;
  add(new T.CylinderGeometry(0.24, 0.24, 1.05, 48), shell, 0, 0, 0, barrel).rotation.x = Math.PI / 2;
  add(box(0.56, 0.05, 1.3, 0.02), shell, 0, 0.27, 0.08, barrel);
  add(new T.CylinderGeometry(0.215, 0.215, 0.02, 48), glass, 0, 0, 0.53, barrel).rotation.x = Math.PI / 2;
  add(new T.TorusGeometry(0.09, 0.02, 12, 36), steel, 0, 0, 0.545, barrel);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    add(new T.SphereGeometry(0.016, 8, 8), lamp, Math.cos(a) * 0.155, Math.sin(a) * 0.155, 0.54, barrel);
  }
  pupils.push(add(new T.SphereGeometry(0.055, 20, 20), iris, 0, 0, 0.53, barrel));
  for (const o of pupils) o.visible = false;
  // the four live views: where each camera stands, what it looks at, its name
  const spots = [
    [[-1.75, 6.1, 11.6], [0, 2.6, 0], "Stage"],
    [[0, 6.4, 2.4], [0, 1.4, 14], "Seats"],
    [[-3.6, 4.6, 7], [-7.5, 1.9, 2.6], "Control desk"],
    [[8.6, 5, 7.6], [4.6, 1.8, 2], "Podium"],
  ];
  add(new T.PlaneGeometry(12.05, 6.05), new T.MeshBasicMaterial({ color: "#050203", fog: false }), 0, 0, 0, feeds);
  feeds.position.set(0, 4.5, -1.47);
  const tiles = spots.map(([from, at, name], i) => {
    const cam = new T.PerspectiveCamera(50, 2, 0.5, 60),
      rt = new T.WebGLRenderTarget(512, 256, { type: T.HalfFloatType }),
      g = new T.Group(),
      c = document.createElement("canvas"),
      k = c.getContext("2d");
    cam.position.set(...from);
    cam.lookAt(...at);
    g.position.set(i % 2 ? 3 : -3, i < 2 ? 1.5 : -1.5, 0.02);
    feeds.add(g);
    add(new T.PlaneGeometry(5.88, 2.88), new T.MeshBasicMaterial({ map: rt.texture, fog: false }), 0, 0, 0, g);
    c.width = 512;
    c.height = 64;
    k.fillStyle = "#140205";
    k.fillRect(0, 0, 512, 64);
    k.fillStyle = "#ff3b30";
    k.beginPath();
    k.arc(36, 32, 11, 0, 7);
    k.fill();
    k.fillStyle = "#fff1e2";
    k.font = "600 36px Figtree, sans-serif";
    k.textBaseline = "middle";
    k.fillText(name, 64, 34);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    add(new T.PlaneGeometry(3.2, 0.4), new T.MeshBasicMaterial({ map: t, fog: false }), -1.34, -1.24, 0.01, g);
    return { g, cam, rt, big: 0 };
  });
  let turn = 0;
  // turns a camera from its usual direction towards the mouse
  const teal = new T.Color("#6fe3d2"),
    aim = new T.Vector3(0, 5, 14),
    toward = new T.Vector3();
  const face = (head, arm, pitch, yaw) => {
    toward.copy(aim).sub(arm.position);
    const up = Math.atan2(-toward.y, Math.hypot(toward.x, toward.z)),
      d = Math.atan2(toward.x, toward.z) - yaw,
      round = Math.atan2(Math.sin(d), Math.cos(d));
    head.rotation.set(pitch + (up - pitch) * react.cams, yaw + round * react.cams, 0, "YXZ");
  };
  const film = (one) => {
    cctv.visible = feeds.visible = false;
    for (const q of one) {
      R.setRenderTarget(q.rt);
      R.render(S, q.cam);
    }
    R.setRenderTarget(null);
    cctv.visible = true;
    feeds.visible = feeds.scale.y > 0.002;
  };
  const watch = () => {
    const w = s.w,
      step = (a, b) => T.MathUtils.smoothstep(w, a, b),
      on = w > 0.002;
    cctv.visible = feeds.visible = on;
    if (!on) return;
    const pan = Math.sin(U.t.value * 0.45) * 0.34,
      toLights = s.l > 0;
    dome.position.y = 6.2 + 5 * (1 - step(0, 0.7));
    bullet.position.x = W / H < 0.8 ? -0.35 : 0.3; // closer in on a phone
    bullet.position.y = 6.12 + 5 * (1 - step(0.15, 0.85));
    face(eye, dome, 0.36, Math.PI + 0.1 + pan);
    face(barrel, bullet, 0.24, -0.85 + Math.sin(U.t.value * 0.3) * 0.08);
    for (const o of pupils) {
      o.visible = react.cams > 0;
      o.scale.setScalar(Math.max(0.001, react.cams));
    }
    view.uniforms.c.value.copy(teal).multiplyScalar(0.8 * (1 - react.cams));
    tiles[0].cam.lookAt(-pan * 9, 2.6, 0); // the Stage view turns with the dome
    tiles.forEach((q, i) => {
      const k = q.big * q.big * (3 - 2 * q.big);
      q.g.scale.setScalar(Math.max(0.001, toLights ? 1 : step(0.3 + i * 0.1, 0.55 + i * 0.1)) * (1 + k * 1.04));
      q.g.position.set((i % 2 ? 3 : -3) * (1 - k), (i < 2 ? 1.5 : -1.5) * (1 - k), 0.02 + k * 0.12);
    });
    // towards the lighting step all views close together over the LED picture, so the wall is never black
    feeds.scale.y = Math.max(0.001, toLights ? 1 - T.MathUtils.smoothstep(s.l, 0.05, 0.5) : step(0.2, 0.45));
    feeds.visible = feeds.scale.y > 0.002;
    if (still) film(tiles);
    else if (turn++ % 2) {
      // one small picture every second frame; the enlarged one gets most of the turns
      const big = tiles.find((q) => q.big > 0.05);
      film([big && turn % 8 !== 2 ? big : tiles[(turn >> 1) % 4]]);
    }
  };
  // camera story
  const K = [
    { x: 0, y: 6, z: 26, a: 0, b: 3.7, c: 0, sx: 0, sy: 0.13, e: 0 },
    { x: -5.2, y: 4.7, z: 15.5, a: 0, b: 4.6, c: -1.6, sx: -0.2, sy: 0.02, e: 1 },
    { x: 4.2, y: 4.1, z: 8.2, a: 7.4, b: 7.5, c: 1.4, sx: 0.2, sy: 0, e: 0 },
    { x: -4.1, y: 3.2, z: 7.2, a: -7.5, b: 2, c: 2.3, sx: -0.17, sy: 0, e: 0 },
    // podium step: p goes from 0 to 1 only here
    { x: 6.3, y: 2.9, z: 6.3, a: 4.7, b: 2.15, c: 2, sx: 0.2, sy: 0, e: 0, p: 1 },
    // CCTV step: w goes from 0 to 1 only here
    { x: -2.4, y: 4.7, z: 17.6, a: 0.2, b: 5, c: 0, sx: -0.2, sy: 0, e: 0, w: 1 },
    // stage lighting step: l goes from 0 to 1 only here, and the CCTV cameras go back up
    { x: 2.4, y: 4.7, z: 18.4, a: 0, b: 5, c: 0, sx: 0.205, sy: 0, e: 0, w: 0, l: 1 },
  ];
  const s = { ...K[0], p: 0, w: 0, l: 0 },
    tl = gsap.timeline({
      paused: true,
      onUpdate: () => {
        dirty = 1;
      },
    });
  K.slice(1).forEach((k) => tl.to(s, { ...k, duration: 1, ease: "power1.inOut", lazy: false }));
  // what the hall looks like at each stop
  const stops = K.map((_, i) => {
    tl.time(i, true);
    const { x, y, z, a, b, c, sx, sy, e, p, w, l } = s;
    return { x, y, z, a, b, c, sx, sy, e, p, w, l };
  });
  tl.time(0, true);
  // Next and previous play the camera story with the same path and easing as before.
  // A jump to a screen further away glides straight there, without rushing through the ones between
  let travel,
    straight = false;
  const go = (i) => {
    travel?.kill();
    if (still) {
      tl.time(i);
      dirty = 1;
      return;
    }
    const far = Math.abs(i - tl.time());
    if (far < 1.01 && !straight) {
      travel = gsap.to(tl, { time: i, duration: 0.5 + 1.2 * far, ease: "none" });
      return;
    }
    straight = true;
    travel = gsap.to(s, {
      ...stops[i],
      duration: 2,
      ease: "power1.inOut",
      onComplete: () => {
        tl.time(i);
        straight = false;
      },
    });
  };
  let dirty = 1,
    W = 0,
    H = 0,
    mx = 0,
    my = 0,
    cx = 0,
    cy = 0;
  let sharp = 1; // goes down on slow devices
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
    sharp = 1;
    dirty = 1;
  };
  addEventListener("resize", size);
  size();
  addEventListener("pointermove", (e) => {
    mx = e.clientX / innerWidth - 0.5;
    my = e.clientY / innerHeight - 0.5;
  });
  // ===== Stage lighting step =====
  // moving heads on the truss and on the stage floor; they sweep by themselves and follow the mouse
  house.forEach((l) => (l.userData.full = l.intensity));
  const moods = [
      ["#ff8a4c", "#6fe3d2", "#ffd08a", "#ff5d73"],
      ["#6fe3d2", "#8fb8ff", "#e6fbff", "#3fd0c0"],
      ["#ff5d73", "#ffb36b", "#c47bff", "#ffd08a"],
    ],
    rig = new T.Group(),
    upright = new T.Vector3(0, -1, 0),
    goal = new T.Vector3(),
    way = new T.Vector3(),
    tint = new T.Color(),
    heads = [];
  S.add(rig);
  rig.visible = false;
  let mood = 0,
    dimmed = false;
  for (let i = 0; i < 14; i++) {
    const top = i < 8,
      g = new T.Group(),
      head = new T.Group();
    g.position.set(top ? (i - 3.5) * 2.45 : (i - 10.5) * 2.6, top ? 9.35 : 1.28, top ? 2.6 : -1.0);
    rig.add(g);
    add(box(0.42, 0.14, 0.34, 0.03), black, 0, top ? 0.34 : -0.2, 0, g);
    for (const q of [-1, 1]) add(box(0.06, 0.42, 0.14, 0.02), black, q * 0.2, top ? 0.08 : 0.02, 0, g);
    g.add(head);
    add(new T.CylinderGeometry(0.15, 0.13, 0.4, 28), black, 0, 0, 0, head);
    add(new T.TorusGeometry(0.14, 0.014, 8, 32), steel, 0, -0.2, 0, head).rotation.x = Math.PI / 2;
    const face_ = add(new T.CircleGeometry(0.125, 28), new T.MeshBasicMaterial(), 0, -0.204, 0, head);
    face_.rotation.x = Math.PI / 2;
    const m = beam.clone(),
      cone_ = new T.ConeGeometry(0.85, 11, 40, 1, true);
    cone_.translate(0, -5.5, 0);
    add(cone_, m, 0, -0.18, 0, head);
    const pool = add(
      new T.CircleGeometry(1, 40),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { c: { value: new T.Color() } },
        vertexShader:
          "varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform vec3 c;varying vec2 v;void main(){gl_FragColor=vec4(c*smoothstep(.5,.12,length(v)),1.);}",
      }),
      0,
      1.02,
      0,
      rig,
    );
    pool.rotation.x = -Math.PI / 2;
    heads.push({ g, head, m, face: face_.material, pool, top, i, at: new T.Vector3(0, 1, 2), c: new T.Color(moods[0][i % 4]) });
  }
  const lighting = (dt) => {
    const l = s.l;
    rig.visible = l > 0.002;
    if (!rig.visible && !dimmed) return;
    dimmed = rig.visible;
    house.forEach((q) => (q.intensity = q.userData.full * (1 - l * 0.6)));
    beam.uniforms.c.value.copy(warm).multiplyScalar(1 - l * 0.9);
    if (!dimmed) return;
    const t = U.t.value,
      k = 1 - Math.exp(-dt * 5);
    for (const h of heads) {
      // by themselves: a slow crossing fan. With the mouse: every head aims at the same point
      goal.set(
        h.g.position.x * (h.top ? 0.25 : 1.15) + Math.sin(t * 0.55 + h.i * 0.8) * (h.top ? 4.2 : 2.4),
        h.top ? 1 : 10.5,
        h.top ? 2.2 + Math.cos(t * 0.4 + h.i) * 1.6 : 2 + Math.cos(t * 0.5 + h.i) * 1.5,
      );
      if (react.rig > 0.001) {
        // never aim beside a lamp itself, or its beam would whip round
        way.copy(aimAt);
        way.y = h.top ? Math.min(way.y, 6.4) : Math.max(way.y, 3.4);
        goal.lerp(way, react.rig);
      }
      h.at.lerp(goal, dt ? k : 1);
      way.copy(h.at).sub(h.g.position).normalize();
      h.head.quaternion.setFromUnitVectors(upright, way);
      h.c.lerp(tint.set(moods[mood][h.i % 4]), k);
      const on = T.MathUtils.smoothstep(l, 0.25 + (h.i % 7) * 0.07, 0.5 + (h.i % 7) * 0.07);
      h.m.uniforms.c.value.copy(h.c).multiplyScalar(on * (h.top ? 1.5 : 1.15));
      h.face.color.copy(h.c).multiplyScalar(0.15 + on * 2.4);
      h.pool.visible = h.top && way.y < -0.1;
      if (h.pool.visible) {
        const d = (1.02 - h.g.position.y) / way.y;
        h.pool.position.set(h.g.position.x + way.x * d, 1.021 + h.i * 0.001, h.g.position.z + way.z * d);
        // fades out at the edges of the stage
        const z = h.pool.position.z,
          edge = T.MathUtils.smoothstep(z, -3.2, -2.2) * (1 - T.MathUtils.smoothstep(z, 2.3, 3.2));
        h.pool.visible = edge > 0;
        h.pool.material.uniforms.c.value.copy(h.c).multiplyScalar(on * 0.5 * edge);
      }
    }
  };
  // ===== What the mouse (or a tap) does =====
  // LED wall: the sun follows the pointer, low means night. Speakers: cones and curtain move, a click plays a chime.
  // Desk: faders rise under the pointer and the stage lights answer. Podium: microphones turn, the welcome changes language.
  // CCTV: the cameras look at the pointer and a view grows. Seats: the audience holds up small lights.
  const pad = new T.MeshBasicMaterial(),
    pads = [];
  const zone = (name, w, h, d, x, y, z, parent = S) => {
    const o = add(new T.BoxGeometry(w, h, d), pad, x, y, z, parent);
    o.visible = false; // never drawn, only used to find what is under the pointer
    o.name = name;
    pads.push(o);
    return o;
  };
  zone("led", 12, 6, 0.1, 0, 4.5, -1.5);
  for (const q of [-1, 1]) {
    zone(q < 0 ? "left" : "right", 1.9, 4.7, 1.9, q * 7.6, 7.6, 1.5);
    zone(q < 0 ? "left" : "right", 3.1, 1.1, 1.1, q * 8.9, 1.5, 2.3);
  }
  zone("desk", 3.2, 1.5, 1.4, 0, 1.25, 0, desk);
  zone("podium", 1.3, 2.2, 1, 4.7, 2, 2);
  const floor = zone("seats", 17, 0.05, 17.2, 0, 2.45, 14.2);
  floor.rotation.x = -Math.atan(0.26 / 1.18);
  // small lights held up by the audience
  const crowd = new T.InstancedMesh(
      new T.SphereGeometry(0.045, 8, 8),
      new T.MeshBasicMaterial({ color: new T.Color("#ffe2b8").multiplyScalar(2.2) }),
      280,
    ),
    lights = [];
  for (let i = 0; i < 280; i++) {
    const row = Math.floor(i / 20),
      u = (i % 20) - 9.5,
      h = Math.sin(i * 12.9898) * 43758.5453;
    lights.push({
      x: u * 0.72 + Math.sign(u) * 0.75,
      y: row * 0.26 + 1.35,
      z: 6.5 + row * 1.18,
      r: h - Math.floor(h),
      v: 0,
    });
  }
  S.add(crowd);
  crowd.visible = crowd.frustumCulled = false;
  // sound leaving a speaker stack, as curved fronts
  const waveLook = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: T.AdditiveBlending,
    uniforms: { c: { value: teal }, o: { value: 0 } },
    vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "uniform vec3 c;uniform float o;varying vec2 v;void main(){float e=smoothstep(0.,.3,v.x)*smoothstep(1.,.7,v.x)*smoothstep(0.,.25,v.y)*smoothstep(1.,.75,v.y);float y=v.y*9.;float l=smoothstep(1.5,.5,abs(fract(y)-.5)/max(fwidth(y),1e-4));gl_FragColor=vec4(c*e*l*o,1.);}",
  });
  const sound = [-1, 1].map((q) => {
    const g = new T.Group();
    S.add(g);
    g.position.set(q * 7.6, 7.5, 1.6);
    g.rotation.set(0.12, -q * 0.16, 0);
    g.visible = false;
    return {
      g,
      waves: [0, 1, 2, 3].map(() => {
        const m = waveLook.clone();
        m.uniforms.c.value = teal;
        return add(new T.CylinderGeometry(1, 1, 4, 40, 1, true, -0.6, 1.2), m, 0, 0, -0.6, g);
      }),
    };
  });
  const drapeRest = drapes.map((o) => o.geometry.attributes.position.array.slice());
  const ray = new T.Raycaster(),
    mouse = new T.Vector2(),
    spot = new T.Vector2(1.9, 0.9), // pointer on the LED wall, in metres from its middle
    hit = new T.Vector3(),
    near = new T.Vector3(),
    tip = document.getElementById("tip"),
    words = {
      led: "Move the sun",
      left: "Click to hear it",
      right: "Click to hear it",
      desk: "Run the lights",
      podium: "Say welcome",
      cams: "They see you",
      view: "Live view",
      rig: "Aim the lights, click for a new mood",
    };
  const amber = new T.Color("#ff7a45"),
    greetings = [
      ["ਜੀ ਆਇਆਂ ਨੂੰ", '700 82px "Gurmukhi MN", "Nirmala UI", "Noto Sans Gurmukhi", sans-serif'],
      ["स्वागत है", '700 96px "Kohinoor Devanagari", "Nirmala UI", "Noto Sans Devanagari", sans-serif'],
      ["Welcome"],
    ];
  let over = "", // what is under the pointer now
    inside = false,
    until = 0,
    knob = 0,
    reach = 0,
    told = "",
    tipOff = 0,
    px = 0,
    py = 0,
    hello = -1,
    audio;
  const point = (e) => {
    px = e.clientX;
    py = e.clientY;
    mouse.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2);
    inside = !(e.target.closest && e.target.closest("header, a, button, .band, #conf, footer"));
    until = e.pointerType === "mouse" ? Infinity : performance.now() + 3500; // a tap lasts a moment
  };
  addEventListener("pointermove", (e) => e.pointerType === "mouse" && point(e), { passive: true });
  addEventListener("pointerdown", point, { passive: true });
  document.documentElement.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") inside = false; // lifting a finger must not end a tap
  });
  const chime = (pan) => {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    audio ||= new A();
    audio.resume();
    const t = audio.currentTime + 0.02,
      out = audio.createGain();
    out.gain.value = 0.16;
    if (audio.createStereoPanner) {
      const p = audio.createStereoPanner();
      p.pan.value = pan;
      out.connect(p).connect(audio.destination);
    } else out.connect(audio.destination);
    [196, 293.66, 392, 493.88].forEach((hz, i) => {
      const o = audio.createOscillator(),
        g = audio.createGain(),
        at = t + i * 0.13;
      o.type = i ? "sine" : "triangle";
      o.frequency.value = hz;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.5, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, at + 1.5);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + 1.6);
    });
  };
  addEventListener("click", () => {
    if (!still && inside && over === "rig") mood = (mood + 1) % moods.length;
    if (!still && inside && (over === "left" || over === "right")) chime(over === "left" ? -0.8 : 0.8);
  });
  const play = (dt) => {
    const ease = (v, to, speed) => {
      const n = v + (to - v) * (1 - Math.exp(-dt * speed));
      return Math.abs(n - to) < 0.0005 ? to : n;
    };
    const live = inside && performance.now() < until,
      cctvOn = s.w > 0.85;
    let found = "",
      tile = -1;
    if (live) {
      ray.setFromCamera(mouse, C);
      const h = ray.intersectObjects(pads, false).find((q) => q.object.name !== "podium" || s.p > 0.5);
      if (h) {
        found = h.object.name;
        hit.copy(h.point);
      }
      if (cctvOn) {
        aim.lerp(ray.ray.at(3.2, near), 1 - Math.exp(-dt * 7));
        if (found === "led") {
          tile = (hit.x > 0 ? 1 : 0) + (hit.y > 4.5 ? 0 : 2);
          found = "view";
        }
        if (!["view", "seats"].includes(found)) found = "cams";
      }
      if (s.l > 0.6) {
        found = "rig";
        const d = (2.2 - ray.ray.origin.z) / ray.ray.direction.z;
        ray.ray.at(Math.max(2, d), near);
        near.y = Math.max(1, near.y);
        aimAt.lerp(near, 1 - Math.exp(-dt * 8));
      }
    }
    over = found;
    const on = (name, speed = 5) => (react[name] = ease(react[name], found === name ? 1 : 0, speed));
    on("led", 3.5);
    on("left", 6);
    on("right", 6);
    on("desk");
    on("podium");
    on("rig", 4);
    react.cams = ease(react.cams, live && cctvOn ? 1 : 0, 3);
    tiles.forEach((q, i) => (q.big = ease(q.big, i === tile ? 1 : 0, 5)));

    // LED wall
    if (found === "led") {
      const k = 1 - Math.exp(-dt * 6);
      spot.x += (hit.x - spot.x) * k;
      spot.y += (hit.y - 4.5 - spot.y) * k;
    }
    U.h.value = react.led;
    U.m.value.set(spot.x / 12 + 0.5, spot.y / 6 + 0.5);

    // speakers
    sound.forEach((q, i) => {
      const v = react[i ? "right" : "left"],
        t = U.t.value,
        drape = drapes[i],
        at = drape.geometry.attributes.position;
      if (v === 0 && !q.g.visible) return;
      q.g.visible = v > 0;
      cones[i].forEach(({ c, r, i: n }) => {
        const push = Math.max(0, Math.sin(t * 11 - n * 0.35)) ** 2 * 0.07 * v;
        c.position.z = 0.315 + push;
        r.scale.setScalar(1 + push * 1.6);
      });
      q.waves.forEach((o, n) => {
        const f = (t * 0.55 + n / 4) % 1;
        o.scale.set(0.8 + f * 2.6, 1 + f * 0.2, 0.8 + f * 2.6);
        o.material.uniforms.o.value = v * Math.sin(Math.PI * f) * 0.95;
      });
      for (let n = 0; n < at.count; n++) {
        const x = drapeRest[i][n * 3],
          y = drapeRest[i][n * 3 + 1];
        at.setZ(n, drapeRest[i][n * 3 + 2] + v * (y < 0 ? 0.2 : 0.05) * Math.sin(x * 2.4 - t * 6));
      }
      drape.geometry.computeVertexNormals();
      at.needsUpdate = true;
    });

    // control desk
    if (react.desk > 0 || mixer.moved) {
      if (found === "desk") {
        near.copy(hit);
        desk.worldToLocal(near);
        reach = ease(reach, near.x + 0.35, 9); // pointer along the faders
        knob = ease(knob, Math.max(-1, Math.min(1, near.x / 1.2)), 6);
      }
      const { f, kn, n, m } = mixer,
        v = react.desk;
      for (let i = 0; i < n; i++) {
        const x = -0.78 + i * 0.104,
          b = Math.exp(-((x - reach) ** 2) / 0.05) * v,
          z = 0.18 + Math.sin(i * 1.7) * 0.11;
        m.makeTranslation(x, 0.09, z + (0.05 - z) * b);
        f.setMatrixAt(i, m);
        for (let j = 0; j < 3; j++) {
          m.makeScale(1 + b * 0.5, 1 + b * 2.4, 1 + b * 0.5);
          m.setPosition(x, 0.09 + b * 0.05, -0.32 + j * 0.1);
          kn.setMatrixAt(i * 3 + j, m);
        }
      }
      f.instanceMatrix.needsUpdate = kn.instanceMatrix.needsUpdate = true;
      mixer.clock = v ? (mixer.clock || 0) + dt * v : 0;
      mixer.screens.forEach((q) => {
        q.meters(v, mixer.clock);
        q.t.needsUpdate = true;
      });
      mixer.moved = v > 0;
      beam.uniforms.c.value.copy(warm).lerp(knob < 0 ? teal : amber, Math.abs(knob) * v).multiplyScalar(1 + v * 1.8);
    }

    // podium
    if (found === "podium") {
      lean.x = ease(lean.x, Math.max(-1, Math.min(1, (hit.x - 4.7) / 0.6)), 7);
      lean.y = ease(lean.y, Math.max(-1, Math.min(1, (2.4 - hit.y) / 1)), 7);
    }
    const say = react.podium > 0.15 ? Math.floor((mixer.talk = (mixer.talk || 0) + dt) / 1.5) % 3 : -1;
    if (say < 0) mixer.talk = 0;
    if (say !== hello) {
      hello = say;
      paint(...(greetings[say] || []));
      signMap.needsUpdate = true;
    }

    // audience
    react.seats = ease(react.seats, found === "seats" ? 1 : 0, 1.2);
    if (found === "seats" || crowd.visible) {
      let any = false;
      const m = mixer.m;
      lights.forEach((q, i) => {
        const d = found === "seats" ? Math.hypot(q.x - hit.x, q.z - hit.z) : 99;
        if (d < 3.4 && q.r < 0.7) q.v = ease(q.v, 1.25 - d / 3.6, 9);
        else q.v = ease(q.v, 0, 0.9);
        if (q.v > 0.01) any = true;
        const k = q.v > 0.01 ? q.v : 0.0001;
        m.makeScale(k, k, k);
        m.setPosition(q.x + Math.sin(U.t.value * 2 + q.z * 0.5) * 0.12, q.y + q.r * 0.25, q.z);
        crowd.setMatrixAt(i, m);
      });
      crowd.visible = any;
      crowd.instanceMatrix.needsUpdate = true;
    }

    // the small label beside the pointer shows for a moment when something new is found
    if (found !== told) {
      told = found;
      tipOff = performance.now() + 1900;
      if (words[found]) tip.textContent = words[found];
      document.body.style.cursor = ["left", "right", "rig"].includes(found) ? "pointer" : "";
    }
    const telling = !!words[found] && performance.now() < tipOff;
    tip.classList.toggle("on", telling);
    if (telling) {
      const w = tip.offsetWidth;
      tip.style.transform = `translate(${Math.min(innerWidth - w - 8, px + 18)}px, ${Math.max(8, py - 40)}px)`;
    }
  };
  let step_ = 0; // seconds since the last picture
  const draw = () => {
    const tall = W / H < 0.8;
    cx += (mx - cx) * 0.05;
    cy += (my - cy) * 0.05;
    C.position.set(s.x + cx * 0.9, s.y - cy * 0.5, s.z + (tall ? s.w * 1.6 : 0));
    C.lookAt(s.a - (tall ? s.w * 0.45 : 0), s.b, s.c);
    C.setViewOffset(W, H, tall ? 0 : s.sx * W, (tall ? 0.2 : s.sy) * H, W, H);
    for (const k of cab) {
      const e = Math.max(0, Math.min(1, s.e * 1.5 - k.r * 0.5)),
        q = e * e * (3 - 2 * e);
      k.o.position.set(k.x * (1 + q * 0.2), k.y * (1 + q * 0.24), q * (1 + k.r * 1.7));
      k.o.rotation.set(q * (k.r - 0.5) * 0.5, q * (0.5 - k.r) * 0.8, 0);
      k.o.scale.setScalar(1 + 0.0105 * Math.min(1, s.l * 3)); // lighting step: closes the hairline joints, which flickered
      if (react.led > 0.001) {
        // cabinets lean out towards the mouse
        const dx = k.x - spot.x,
          dy = k.y - spot.y,
          b = Math.exp(-(dx * dx + dy * dy) / 3.2) * react.led;
        k.o.position.z += b * 0.75;
        k.o.rotation.x += b * dy * 0.16;
        k.o.rotation.y -= b * dx * 0.16;
      }
    }
    beams.forEach((b, i) => (b.rotation.z = (i - 3) * 0.05 + Math.sin(U.t.value * 0.35 + i) * 0.07 + react.desk * (knob * 0.24 + Math.sin(U.t.value * 2.2 + i * 0.9) * 0.1)));
    podium();
    lighting(step_);
    watch();
    comp.render();
  };
  if (!still) {
    const l = new Lenis({ anchors: true });
    gsap.ticker.add((t) => l.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const shots = document.getElementById("shots");
  // Keeps scrolling smooth: if pictures take too long, the hall is drawn a little less sharp
  let slow = 0,
    drawn = 0;
  const guard = (dt) => {
    if (dt > 200) return; // the tab was asleep
    slow += dt;
    if (++drawn < 45) return;
    const each = slow / drawn;
    slow = drawn = 0;
    if (each > 26 && sharp > 0.5) {
      sharp *= 0.78;
      const d = Math.min(devicePixelRatio, W < 760 ? 1.5 : 1.6) * sharp;
      R.setPixelRatio(d);
      R.setSize(W, H, false);
      comp.setPixelRatio(d);
      comp.setSize(W, H);
    }
  };
  let seen = false;
  gsap.ticker.add((t, dt) => {
    const area = shots.getBoundingClientRect(),
      on = !document.hidden && area.bottom > 0 && area.top < innerHeight;
    if (on !== seen) {
      seen = on;
      cv.style.visibility = on ? "" : "hidden";
      dirty = 1;
      slow = drawn = 0;
      if (!on) tip.classList.remove("on");
    }
    if (!on) return;
    if (still) {
      if (dirty) {
        dirty = 0;
        draw();
      }
      return;
    }
    guard(dt);
    step_ = Math.min(dt, 60) / 1000;
    U.t.value += step_;
    play(step_);
    draw();
  });
  // gets the hover effects ready early, so the first one doesn't stutter
  if (!still)
    setTimeout(() => {
      R.setRenderTarget(comp.renderTarget1);
      R.compileAsync(S, C).catch(() => {});
      R.setRenderTarget(null);
    }, 1200);
  document.getElementById("wait").remove();
  return { go, scene: S };
}
