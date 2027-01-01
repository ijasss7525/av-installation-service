// The opening: a blueprint of an auditorium that draws itself, rises into a model and ends as the finished hall.
// Measurements are in metres. x goes across the hall, y up, z from the stage (minus) to the back wall (plus).
import * as T from "three";
import gsap from "gsap";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// ---------- The hall ----------
const MID = -26; // the front of the stage is an arc around this point
const ROWS = 12; // rows of seats, arcs around the same point
const rowR = (i) => 22 + i * 1.15;
const HALF = 10; // half the width of the hall
const BACK = -13.2;
const END = 12.2;
const STAGE = 1; // height of the stage
const FACE = new T.Vector3(-3, STAGE + 1.35, -8.9); // the microphone on the podium
const WALL = BACK + 0.69; // the front of the LED screen
const READ = 6; // slides can be read from up to six picture heights away
const EAR = 1.3; // the height where the sound is checked

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => ((v = clamp((v - a) / (b - a))), v * v * (3 - 2 * v));
const ease = (v) => 1 - (1 - v) ** 3;
const mix = (a, b, k) => a + (b - a) * k;

// The same colour choice as in css/style.css: paper, drawing, lines, and the finished hall in the evening
export const PLANS = {
  blue: { gear: "#31506a", even: "#2f86bd", paper: "#e9eef0", sheet: "#1d5b8c", line: "#2b6283", night: "#07131d", wall: "#123049", panel: "#1d5478", cloth: "#1c6a9c", floor: "#3c3f45" },
  sage: { gear: "#3a5a45", even: "#4f9f5f", paper: "#ebf0e8", sheet: "#3f6b47", line: "#45694c", night: "#08140c", wall: "#17331f", panel: "#2c5a38", cloth: "#3a7a49", floor: "#3f4238" },
  peach: { gear: "#6b4433", even: "#3f9c97", paper: "#f5ece4", sheet: "#9a5230", line: "#93502f", night: "#1a0c06", wall: "#4a2415", panel: "#7d3f24", cloth: "#b0562f", floor: "#4a3a30" },
  lavender: { gear: "#46406e", even: "#7f6bd0", paper: "#eeecf4", sheet: "#594c8d", line: "#5b4f8c", night: "#0e0a1c", wall: "#261e48", panel: "#453877", cloth: "#6050a0", floor: "#3e3b48" },
  red: { gear: "#5a2f38", even: "#3f86ad", paper: "#f3ecea", sheet: "#8e1226", line: "#8a3a46", night: "#1a070b", wall: "#4a1119", panel: "#7a1a26", cloth: "#9c1226", floor: "#4a2c26" },
};

export function startPlan({ canvas, section, tip, onReady }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  R.toneMapping = T.NeutralToneMapping;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  const S = new T.Scene();
  const C = new T.PerspectiveCamera(32, 1, 0.1, 160);

  const PAPER = new T.Color("#e9eef0");
  const NIGHT = new T.Color("#1a070b");
  S.background = PAPER.clone();
  S.fog = new T.Fog(PAPER.clone(), 95, 190);

  // Everything that changes is in here, and is moved by gsap
  const s = { ink: 0, up: 0, night: 0, heat: 0, fan: 0, beam: 0, view: 0, high: 6.8, angle: 45, tall: 4.3 };

  // ---------- Light ----------
  const sky = new T.HemisphereLight("#ffffff", "#dfe7ec", 2);
  const sun = new T.DirectionalLight("#fff3e2", 2.3);
  sun.position.set(-16, 26, 13);
  sun.target.position.set(0, 0, -1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 5, far: 60 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.05;
  const key = new T.SpotLight("#ffdfb0", 0, 24, 0.2, 0.6, 1);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.01;
  key.target.position.copy(FACE);
  const glow = new T.PointLight("#ffcfae", 0, 26, 1.3); // the screen and the stage light the first rows
  glow.position.set(0, 4.6, -7.5);
  const warm = new T.PointLight("#ff9a78", 0, 30, 1.4);
  warm.position.set(0, 7.5, 4);
  S.add(sky, sun, sun.target, key, key.target, glow, warm);

  // ---------- Materials: [as a white model, in the finished hall] ----------
  const turning = [];
  const mat = (model, real, more = {}) => {
    const m = new T.MeshStandardMaterial({ color: model, roughness: 0.82, ...more });
    turning.push([m, new T.Color(model), new T.Color(real)]);
    return m;
  };
  const M = {
    wall: mat("#f4f6f6", "#4a1119"),
    panel: mat("#e6ecef", "#7a1a26"),
    floor: mat("#eef1f2", "#4a2c26", { roughness: 0.5 }),
    wood: mat("#f7f3ec", "#8f6b52", { roughness: 0.55 }),
    cloth: mat("#dfe7eb", "#9c1226", { side: T.DoubleSide }),
    gear: mat("#31506a", "#17181b", { roughness: 0.5 }),
    steel: mat("#9fb0bb", "#3a3f45", { metalness: 0.5, roughness: 0.4 }),
    podium: mat("#f4efe6", "#6d3b20", { roughness: 0.5 }),
  };

  // Parts rise from the drawing one after another. "at" is the moment each one starts, from 0 to 1
  const parts = [];
  const part = (at, hung = false) => {
    const g = new T.Group();
    parts.push({ g, at, hung });
    S.add(g);
    return g;
  };
  const put = (to, geometry, material, x = 0, y = 0, z = 0, shade = true) => {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = shade;
    to.add(m);
    return m;
  };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const ink = new T.LineBasicMaterial({ color: "#2b6283", transparent: true, opacity: 0.55 });
  const edges = (m) => {
    const line = new T.LineSegments(new T.EdgesGeometry(m.geometry, 30), ink);
    m.add(line);
    return m;
  };

  // ---------- The drawing ----------
  const SHEET = { x0: -15.5, x1: 15.5, z0: -18.2, z1: 18.6 };
  const blue = new T.Color("#1d5b8c");
  const blueNight = new T.Color("#21090e");
  const sheet = new T.Mesh(
    new T.PlaneGeometry(SHEET.x1 - SHEET.x0, SHEET.z1 - SHEET.z0).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ color: blue, roughness: 0.95 }),
  );
  sheet.position.set(0, 0, (SHEET.z0 + SHEET.z1) / 2);
  sheet.receiveShadow = true;
  S.add(sheet);
  // the desk under it only catches the shadows
  const desk = new T.Mesh(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: "#5a7485", opacity: 0.26 }));
  desk.position.y = -0.14;
  desk.receiveShadow = true;
  S.add(desk);
  // the rest of the paper is still rolled up
  const roll = new T.Mesh(
    new T.CylinderGeometry(0.75, 0.75, SHEET.x1 - SHEET.x0, 48, 1, true).rotateZ(Math.PI / 2),
    new T.MeshStandardMaterial({ color: "#f3f5f4", roughness: 0.9, side: T.DoubleSide }),
  );
  roll.position.set(0, 0.66, SHEET.z0 - 0.2);
  roll.castShadow = roll.receiveShadow = true;
  S.add(roll);

  // strokes: flat ribbons, each with the moment it is drawn
  const pos = [];
  const when = [];
  const faces = [];
  const stroke = (pts, from, to, w = 0.05) => {
    const long = [0];
    for (let i = 1; i < pts.length; i++) long.push(long[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const all = long.at(-1) || 1;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1];
      const [bx, bz] = pts[i];
      const l = Math.hypot(bx - ax, bz - az) || 1;
      const nx = (-(bz - az) / l) * w * 0.5;
      const nz = ((bx - ax) / l) * w * 0.5;
      const n = pos.length / 3;
      pos.push(ax + nx, 0, az + nz, ax - nx, 0, az - nz, bx + nx, 0, bz + nz, bx - nx, 0, bz - nz);
      const a = mix(from, to, long[i - 1] / all);
      const b = mix(from, to, long[i] / all);
      when.push(a, a, b, b);
      faces.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  };
  const arc = (cx, cz, r, a0, a1, n = 40) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = mix(a0, a1, i / n);
      return [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
    });
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
  {
    const { x0, x1, z0, z1 } = SHEET;
    stroke(rect(x0 + 0.6, z0 + 1, x1 - 0.6, z1 - 0.6), 0, 0.2, 0.07);
    // walls, as double lines
    stroke(rect(-HALF, BACK, HALF, END), 0.05, 0.4, 0.09);
    stroke(rect(-HALF - 0.35, BACK - 0.35, HALF + 0.35, END + 0.35), 0.08, 0.42, 0.05);
    // centre line, dashed
    for (let z = -16; z < 15.5; z += 1.3) stroke([[0, z], [0, z + 0.8]], 0.2, 0.3, 0.035);
    // stage and screen
    stroke([[-9, BACK], [-9, -7.4], ...arc(0, MID, 20.6, -0.452, 0.452, 30), [9, -7.4], [9, BACK]], 0.3, 0.5, 0.08);
    stroke([[-4.6, -12.6], [4.6, -12.6]], 0.4, 0.46, 0.16);
    // rows of seats, and the distance from the screen every 5 metres
    for (let i = 0; i < ROWS; i++) stroke(arc(0, MID, rowR(i) - 0.5, -Math.asin(8.2 / rowR(i)), Math.asin(8.2 / rowR(i))), 0.36 + i * 0.025, 0.56 + i * 0.03, 0.03);
    for (let d = 5; d <= 20; d += 5) for (let x = -HALF + 0.3; x < HALF - 0.5; x += 0.9) stroke([[x, WALL + d], [x + 0.5, WALL + d]], 0.36 + d * 0.015, 0.42 + d * 0.015, 0.035);
    // the cable route, from the control desk to the stage
    stroke([[0, 8.6], [8.9, 8.6], [8.9, -7.2]], 0.55, 0.8, 0.09);
    stroke(rect(-2, 8.2, 2, 9.6), 0.5, 0.6, 0.07);
    // where the sound has to reach, drawn from each speaker
    for (const side of [-1, 1]) {
      stroke([[side * 6.6, -6.4], [side * 9.6, END - 0.4]], 0.7, 0.85, 0.045);
      stroke([[side * 6.6, -6.4], [side * -4.5, END - 0.4]], 0.72, 0.88, 0.045);
      stroke(rect(side * 6.6 - 0.55, -6.7, side * 6.6 + 0.55, -6.1), 0.68, 0.74, 0.1);
    }
    // measurements along two sides
    const ticks = (x, z, flat) => stroke(flat ? [[x - 0.2, z + 0.2], [x + 0.2, z - 0.2]] : [[x - 0.2, z - 0.2], [x + 0.2, z + 0.2]], 0.8, 0.84, 0.06);
    stroke([[-HALF, 14.3], [HALF, 14.3]], 0.6, 0.8, 0.045);
    stroke([[-12.4, BACK], [-12.4, END]], 0.6, 0.8, 0.045);
    for (const x of [-HALF, 0, HALF]) ticks(x, 14.3, true);
    for (const z of [BACK, -5.4, END]) ticks(-12.4, z, false);
    for (const x of [-HALF, HALF]) stroke([[x, END + 0.6], [x, 14.7]], 0.55, 0.62, 0.03);
    for (const z of [BACK, -5.4, END]) stroke([[-12.8, z], [-10.6, z]], 0.55, 0.62, 0.03);
    // title block
    stroke(rect(7.2, 15.3, 14.9, 18), 0.1, 0.3, 0.06);
    stroke([[7.2, 16.7], [14.9, 16.7]], 0.25, 0.32, 0.04);
    // north arrow, towards the stage
    stroke(arc(-13.1, 15.7, 0.9, 0, Math.PI * 2), 0.7, 0.85, 0.05);
    stroke([[-13.1, 16.9], [-13.1, 14.3], [-13.5, 15.1]], 0.8, 0.9, 0.06);
  }
  const strokes = new T.BufferGeometry();
  strokes.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  strokes.setAttribute("k", new T.Float32BufferAttribute(when, 1));
  strokes.setIndex(faces);
  const drawn = { ink: { value: 0 }, dim: { value: 1 } };
  const lines = new T.Mesh(
    strokes,
    new T.ShaderMaterial({
      uniforms: drawn,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: "attribute float k;varying float v;void main(){v=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      // a faint pencil line first, then the ink, with a bright tip where it is being drawn
      fragmentShader: `varying float v;uniform float ink,dim;void main(){float p=ink*1.06;float on=step(v,p);float tip=on*smoothstep(.05,0.,p-v)*step(ink,.995);
        gl_FragColor=vec4(mix(vec3(.86,.94,1.),vec3(1.,.86,.62),tip),mix(.2,.9,on)*dim);}`,
    }),
  );
  lines.position.y = 0.012;
  lines.renderOrder = 1;
  S.add(lines);

  // the writing on the drawing
  const paper = document.createElement("canvas");
  paper.width = 1550;
  paper.height = 1840;
  const writing = new T.CanvasTexture(paper);
  writing.colorSpace = T.SRGBColorSpace;
  writing.anisotropy = 8;
  const write = () => {
    const c = paper.getContext("2d");
    c.clearRect(0, 0, 1550, 1840);
    c.fillStyle = "#e6f2fb";
    const text = (words, x, z, px, turn = 0, align = "center") => {
      c.save();
      c.translate((x - SHEET.x0) * 50, (z - SHEET.z0) * 50);
      c.rotate(turn);
      c.font = `700 ${px}px "Big Shoulders", "Arial Narrow", sans-serif`;
      c.letterSpacing = "3px";
      c.textAlign = align;
      c.textBaseline = "middle";
      c.fillText(words, 0, 0);
      c.restore();
    };
    text("20.0 m", -5, 13.6, 42);
    text("STAGE 7.8 m", -13.1, -9.4, 38, -Math.PI / 2);
    text("HALL 17.6 m", -13.1, 3.2, 38, -Math.PI / 2);
    text((window.SITE?.name || "Audio video").toUpperCase(), 7.6, 16.05, 54, 0, "left");
    text("AUDITORIUM PLAN", 7.6, 17.38, 40, 0, "left");
    writing.needsUpdate = true;
  };
  write();
  document.fonts?.load('700 40px "Big Shoulders"').then(() => {
    write();
    dirty = true;
  }, () => {});
  const words = new T.Mesh(
    new T.PlaneGeometry(31, 36.8).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: writing, transparent: true, depthWrite: false, toneMapped: false }),
  );
  words.position.set(0, 0.014, (SHEET.z0 + SHEET.z1) / 2);
  words.renderOrder = 1;
  S.add(words);

  // ---------- The building ----------
  {
    const back = part(0.02);
    edges(put(back, box(HALF * 2 + 0.7, 9, 0.35), M.wall, 0, 4.5, BACK - 0.175));
    const side = part(0.06);
    edges(put(side, box(0.35, 9, END - BACK), M.wall, HALF + 0.175, 4.5, (END + BACK) / 2));
    for (let i = 0; i < 12; i++) {
      // sound-absorbing panels on the long wall
      const p = put(side, new RoundedBoxGeometry(0.16, 5.4, 1.2, 2, 0.05), M.panel, HALF - 0.1, 4.6, -6.1 + i * 1.55);
      p.rotation.y = 0.12;
    }
    // the floor of the hall
    put(part(0.12), box(HALF * 2, 0.08, END - BACK), M.floor, 0, 0.04, (END + BACK) / 2);

    // the two walls nearest to us are cut low, as on an architect's model
    const low = part(0.1);
    edges(put(low, box(0.35, 0.5, END - BACK), M.wall, -HALF - 0.175, 0.25, (END + BACK) / 2));
    edges(put(low, box(HALF * 2 + 0.7, 0.5, 0.35), M.wall, 0, 0.25, END + 0.175));

    const stage = part(0.16);
    const shape = new T.Shape();
    shape.moveTo(-9, -BACK);
    shape.lineTo(-9, 7.4);
    for (const [x, z] of arc(0, MID, 20.6, -0.452, 0.452, 40)) shape.lineTo(x, -z);
    shape.lineTo(9, 7.4);
    shape.lineTo(9, -BACK);
    const floor = new T.ExtrudeGeometry(shape, { depth: STAGE, bevelEnabled: false });
    floor.rotateX(-Math.PI / 2);
    edges(put(stage, floor, M.wood));
    for (let i = 0; i < 3; i++) put(stage, box(1.6, 0.25 * (3 - i), 0.34), M.wood, 7.6, 0.125 * (3 - i), -6.45 + i * 0.34);

    // curtains
    const curtain = part(0.3);
    for (const side_ of [-1, 1]) {
      const g = new T.PlaneGeometry(3.4, 7.4, 60, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 11) * 0.11);
      g.computeVertexNormals();
      put(curtain, g, M.cloth, side_ * 7.2, STAGE + 3.7, BACK + 0.45);
    }
  }

  // ---------- Screen ----------
  const show = document.createElement("canvas");
  show.width = 1024;
  show.height = 478;
  const showing = new T.CanvasTexture(show);
  showing.colorSpace = T.SRGBColorSpace;
  const paintShow = () => {
    const c = show.getContext("2d");
    const g = c.createLinearGradient(0, 0, 0, 478);
    g.addColorStop(0, "#26123f");
    g.addColorStop(0.55, "#c43a4c");
    g.addColorStop(1, "#ffb35c");
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 478);
    c.fillStyle = "#ffe2b0";
    c.beginPath();
    c.arc(512, 400, 150, 0, 7);
    c.fill();
    c.fillStyle = "#5a1733";
    c.beginPath();
    c.moveTo(0, 478);
    for (let x = 0; x <= 1024; x += 8) c.lineTo(x, 410 - Math.sin(x * 0.006 + 0.6) * 34 - Math.sin(x * 0.017) * 10);
    c.lineTo(1024, 478);
    c.fill();
    c.fillStyle = "#fff6e6";
    c.textAlign = "center";
    c.font = '800 128px "Big Shoulders", "Arial Narrow", sans-serif';
    c.fillText("ANNUAL DAY", 512, 200);
    showing.needsUpdate = true;
  };
  paintShow();
  document.fonts?.load('800 40px "Big Shoulders"').then(paintShow, () => {});
  const screen = new T.Group(); // grows and shrinks with the slider of the View screen
  const screenLight = { o: { value: 0 }, spill: { value: 0 }, map: { value: showing } };
  {
    const g = part(0.42);
    g.add(screen);
    edges(put(screen, box(9.5, 4.6, 0.25), M.gear, 0, 0, BACK + 0.55));
    const face = put(
      screen,
      new T.PlaneGeometry(9.2, 4.3),
      new T.ShaderMaterial({
        uniforms: screenLight,
        vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        // as a model: a pale screen with the two diagonals that mean "screen" on a drawing
        fragmentShader: `varying vec2 v;uniform float o,spill;uniform sampler2D map;void main(){
          vec2 q=abs(fract(v*vec2(8.,4.))-.5);float seam=smoothstep(.49,.5,max(q.x,q.y));
          float x=min(abs(v.x-v.y),abs(v.x+v.y-1.));vec3 plain=mix(vec3(.8,.89,.95),vec3(.28,.5,.66),max(seam*.4,smoothstep(.006,.003,x)*.7));
          vec3 c=texture2D(map,v).rgb*1.5;
          // light that misses the podium lands here and washes the picture out
          float pool=spill*smoothstep(1.25,.1,length((v-vec2(.5,-.25+spill*.55))*vec2(.9,1.2)));c=mix(c,vec3(1.5,1.3,.95),pool*.88);
          gl_FragColor=vec4(mix(plain,c,o),1.);
          #include <colorspace_fragment>
          }`,
      }),
      0,
      0,
      WALL,
      false,
    );
    face.castShadow = false;
  }

  // ---------- The podium ----------
  const stand_ = part(0.5);
  {
    const p = put(stand_, new RoundedBoxGeometry(0.95, 1.08, 0.5, 3, 0.05), M.podium, FACE.x, STAGE + 0.54, FACE.z + 0.62);
    edges(p);
    const top = put(stand_, new RoundedBoxGeometry(1.1, 0.07, 0.62, 2, 0.03), M.podium, FACE.x, STAGE + 1.12, FACE.z + 0.58);
    top.rotation.x = 0.16;
    const goose = new T.CatmullRomCurve3([
      new T.Vector3(FACE.x + 0.3, STAGE + 1.14, FACE.z + 0.7),
      new T.Vector3(FACE.x + 0.26, STAGE + 1.34, FACE.z + 0.62),
      new T.Vector3(FACE.x + 0.1, STAGE + 1.42, FACE.z + 0.4),
    ]);
    put(stand_, new T.TubeGeometry(goose, 16, 0.012, 8), M.gear);
  }
  // ---------- Speakers: two hanging lines, and the low notes on the floor ----------
  const arrays = [-1, 1].map((side) => {
    const g = part(0.56, true);
    g.position.set(side * 6.6, 0, -6.4);
    const hang = new T.Group();
    g.add(hang);
    let y = 0;
    let z = 0;
    const cell = new RoundedBoxGeometry(1.15, 0.3, 0.62, 2, 0.04);
    for (let i = 0; i < 8; i++) {
      const tilt = 0.03 + i * i * 0.0085;
      const b = put(hang, cell, M.gear, 0, y, z);
      b.rotation.x = tilt;
      const grille = put(b, new T.PlaneGeometry(1.04, 0.22), M.steel, 0, 0, 0.315, false);
      grille.castShadow = false;
      y -= 0.325 * Math.cos(tilt);
      z -= 0.325 * Math.sin(tilt) * 0.9;
    }
    put(hang, box(1.2, 0.08, 0.7), M.steel, 0, 0.24, 0);
    const wires = [-0.45, 0.45].map((x) => put(g, new T.CylinderGeometry(0.014, 0.014, 1, 6).translate(0, 0.5, 0), M.steel, x, 0, 0));
    g.rotation.y = side * -0.1;
    return { g, hang, wires, side };
  });
  {
    const g = part(0.5);
    for (const x of [-7.4, -6.1, 6.1, 7.4]) edges(put(g, new RoundedBoxGeometry(1.1, 0.8, 0.8, 2, 0.04), M.gear, x, 0.4, -5.1 - Math.abs(x) * 0.1));
  }

  // ---------- Lights on their bar ----------
  const truss = part(0.62, true);
  const bar = new T.Group();
  truss.add(bar);
  {
    const tube = new T.CylinderGeometry(0.035, 0.035, 17, 8).rotateZ(Math.PI / 2);
    for (const [y, z] of [[0, 0], [0.36, 0], [0.18, 0.3]]) put(bar, tube, M.steel, 0, y, z);
    const web = [];
    for (let i = 0; i < 34; i++) {
      const b = new T.CylinderGeometry(0.016, 0.016, 0.6, 5);
      b.rotateZ(i % 2 ? 0.94 : -0.94);
      b.translate(-8.25 + i * 0.5, 0.18, 0);
      web.push(b);
    }
    put(bar, mergeGeometries(web), M.steel);
  }
  const lampAt = [-7, -5, -3, -1, 1, 3, 5, 7];
  const lamps = lampAt.map((x) => {
    const g = new T.Group();
    g.position.set(x, -0.3, 0.1);
    put(g, new T.CylinderGeometry(0.14, 0.2, 0.5, 20).rotateX(Math.PI / 2), M.gear);
    const lens = put(g, new T.CircleGeometry(0.17, 24), new T.MeshBasicMaterial({ color: "#ffe9c4", toneMapped: false }), 0, 0, 0.252, false);
    bar.add(g);
    return { g, lens, x };
  });
  const beamUniforms = { tone: { value: new T.Color("#ffc76a") } };
  const beamMaterial = (colour, strong) =>
    new T.ShaderMaterial({
      uniforms: { c: { value: new T.Color(colour) }, o: { value: 0 }, strong: { value: strong } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: "varying vec2 v;varying float f;void main(){v=uv;vec4 m=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}",
      fragmentShader: "varying vec2 v;varying float f;uniform vec3 c;uniform float o,strong;void main(){gl_FragColor=vec4(c,o*strong*pow(max(f,1e-4),1.5)*mix(.25,1.,pow(max(v.y,0.),1.4)));}",
    });
  const cone = new T.CylinderGeometry(0.14, 1, 1, 40, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
  const beams = lamps.map((lamp, i) => {
    const chief = i === 2; // the one on the podium
    const m = new T.Mesh(cone, beamMaterial(chief ? "#ffbf52" : ["#ffd9a0", "#ff8f7a", "#ffd9a0", "#ffe6bd"][i % 4], chief ? 0.75 : 0.32));
    m.frustumCulled = false;
    m.renderOrder = 4;
    S.add(m);
    return { m, chief, lamp, show: new T.Vector3(lamp.x * 0.86, STAGE, -9.6 - (i % 2)) };
  });

  // the angle, drawn beside the speaker
  const angleGeo = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(new Float32Array(44 * 3), 3));
  const angleLine = new T.Line(angleGeo, new T.LineBasicMaterial({ color: "#2b6283", transparent: true }));
  angleLine.frustumCulled = false;
  S.add(angleLine);

  // ---------- The control desk, the cable route and two cameras ----------
  {
    const g = part(0.66);
    edges(put(g, new RoundedBoxGeometry(4, 0.95, 1.2, 2, 0.05), M.podium, 0, 0.55, 8.9));
    const top = put(g, new RoundedBoxGeometry(2.1, 0.14, 0.85, 2, 0.04), M.gear, -0.7, 1.12, 8.85);
    top.rotation.x = 0.16;
    const knobs = [];
    for (let i = 0; i < 16; i++) for (let k = 0; k < 3; k++) knobs.push(box(0.05, 0.05, 0.09).translate(-0.93 + i * 0.124, 0.09, -0.24 + k * 0.22));
    put(top, mergeGeometries(knobs), M.steel);
    for (const x of [0.85, 1.5]) {
      const m = put(g, new RoundedBoxGeometry(0.6, 0.38, 0.05, 2, 0.02), M.gear, x, 1.36, 8.7);
      m.rotation.x = 0.12;
    }
    put(g, new RoundedBoxGeometry(0.75, 1.9, 0.85, 2, 0.03), M.gear, 3.2, 1.03, 9);
    const route = part(0.72);
    put(route, box(5.5, 0.05, 0.26), M.gear, 6.2, 0.1, 8.9);
    put(route, box(0.26, 0.05, 15.9), M.gear, 8.9, 0.1, 1.05);
    const eyes = part(0.7);
    for (const z of [-4.9, 2]) {
      put(eyes, box(0.5, 0.1, 0.1), M.steel, HALF - 0.3, 6.9, z);
      const c = put(eyes, new RoundedBoxGeometry(0.3, 0.3, 0.75, 2, 0.06), M.gear, HALF - 0.6, 6.75, z);
      c.rotation.set(0.35, z < 0 ? -0.7 : -2.4, 0, "YXZ");
    }
  }

  // ---------- Sound: how loud it is at each point, from distance and from the direction the speakers point ----------
  const FRONT = -4.6; // the first and last place where people can stand
  const LAST = 11.4;
  const loudness = (x, z) => {
    let sum = 0;
    const drop = s.high - 1.2 - EAR;
    for (const side of [-1, 1]) {
      const dx = x - side * 6.6;
      const dz = z + 6.4;
      const flat = Math.hypot(dx, dz);
      const d = Math.hypot(flat, drop);
      // pointed at the back of the hall, and weaker towards the front
      const off = Math.abs(Math.atan2(drop, flat) - Math.atan2(drop, 17.5)) / 0.92;
      const aside = Math.max(0, Math.abs(Math.atan2(dx, dz) + side * 0.25) - 0.75);
      sum += 10 ** ((-20 * Math.log10(d) - 10 * off * off - 9 * aside * aside) / 10);
    }
    return 10 * Math.log10(sum);
  };
  const spots = [];
  for (let x = -9.5; x < 9.6; x += 1) for (let z = FRONT; z < LAST; z += 1) spots.push([x, z]);
  let middle = 0;
  let heardWell = 0;
  const listen = () => {
    const level = spots.map(([x, z]) => loudness(x, z));
    middle = [...level].sort((a, b) => a - b)[Math.floor(level.length / 2)];
    heardWell = Math.round((level.filter((v) => Math.abs(v - middle) <= 3).length / level.length) * 100);
  };

  // the same sum in colour on the floor, the reading distance of the screen, and the light of the evening
  const colour = (c) => ({ value: new T.Color(c) });
  const ground = {
    heat: { value: 0 }, view: { value: 0 }, night: { value: 0 }, high: { value: 0 }, mid: { value: 0 }, far: { value: 0 }, t: { value: 0 },
    quiet: colour("#b9c3ca"), even: colour("#2f86bd"), loud: colour("#ef5f3c"),
  };
  const mark = new T.Mesh(
    new T.PlaneGeometry(HALF * 2 - 0.1, END + 7.3).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: ground,
      transparent: true,
      depthWrite: false,
      vertexShader: "varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader: `varying vec2 p;uniform float heat,view,night,high,mid,far,t;uniform vec3 quiet,even,loud;
        float one(float side){vec2 d=p-vec2(side*6.6,-6.4);float f=length(d),drop=high-${(1.2 + EAR).toFixed(2)};
          float o=abs(atan(drop,f)-atan(drop,17.5))/.92,a=max(0.,abs(atan(d.x,d.y)+side*.25)-.75);
          return pow(10.,(-20.*log(length(vec2(f,drop)))/2.302585-10.*o*o-9.*a*a)/10.);}
        float band(float v){float w=fwidth(v);return smoothstep(w*1.6,w*.5,abs(v));}
        void main(){
          float h=10.*log(one(-1.)+one(1.))/2.302585-mid;
          vec3 c=mix(even,h>0.?loud:quiet,smoothstep(1.9,3.9,abs(h)));
          // thin lines join the places with the same level
          float l=h/1.5;float w=fwidth(l);c=mix(c,vec3(1.),smoothstep(w*1.3,w*.4,abs(fract(l+.5)-.5))*.42);
          float a=heat*.9;
          float d=p.y-(${WALL.toFixed(2)});
          float ok=smoothstep(.12,-.12,d-far);
          vec3 v=mix(quiet,even,ok);float step5=abs(fract(d/5.+.5)-.5)*5.;
          v=mix(v,vec3(1.),max(smoothstep(.06,.03,step5)*.6,smoothstep(.13,.07,abs(d-far))));
          c=mix(c,v,view/max(.001,view+heat));a=max(a,view*.86);
          // evening: the picture glows on the floor and soft pools of light move slowly over it
          float n=night*(1.-max(heat,view));
          vec3 g=vec3(1.,.5,.3)*exp(-pow(p.x/6.5,2.))*smoothstep(9.,-6.,p.y)*.34;
          for(int i=0;i<5;i++){float k=float(i);vec2 q=vec2((k-2.)*4.1+sin(t*.22+k*1.9)*1.1,1.5+sin(k*2.4)*3.+cos(t*.18+k)*1.3);
            g+=mix(vec3(1.,.72,.42),loud,mod(k,2.)*.6)*smoothstep(2.3,.3,length((p-q)*vec2(1.,.85)))*.19;}
          gl_FragColor=vec4(mix(g,c,a/max(.001,a+n)),max(a,n*clamp(max(g.r,max(g.g,g.b))*1.9,0.,.85)));
        }`,
    }),
  );
  mark.position.set(0, 0.095, (END - 7.3) / 2);
  mark.renderOrder = 2;
  S.add(mark);
  // ---------- Seats: only to be looked at. They take the colour of the floor under them ----------
  const seats = [];
  for (let i = 0; i < ROWS; i++)
    for (const side of [-1, 1])
      for (let k = 0; k < 12; k++) {
        const x = side * (0.95 + k * 0.62);
        const a = Math.asin(x / rowR(i));
        const z = MID + Math.cos(a) * rowR(i);
        if (Math.abs(x) < 4.5 && z > 7 && z < 10.6) continue; // the control desk stands here
        seats.push({ row: i, x, z, a });
      }
  const seatGeo = mergeGeometries(
    [
      new RoundedBoxGeometry(0.5, 0.12, 0.46, 2, 0.045).translate(0, 0.44, -0.04),
      new RoundedBoxGeometry(0.5, 0.62, 0.11, 2, 0.05).rotateX(0.14).translate(0, 0.74, 0.24),
      box(0.4, 0.4, 0.1).translate(0, 0.2, 0.12),
    ].map((g) => (g.index ? g.toNonIndexed() : g)),
  );
  const seatMesh = new T.InstancedMesh(seatGeo, new T.MeshStandardMaterial({ roughness: 0.75 }), seats.length);
  seatMesh.castShadow = seatMesh.receiveShadow = true;
  seatMesh.frustumCulled = false;
  S.add(seatMesh);
  const plainSeat = new T.Color();
  const showSeat = new T.Color();
  // where the visitor can click to stand
  const spot = new T.Mesh(new T.RingGeometry(0.32, 0.44, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, depthTest: false }));
  spot.visible = false;
  spot.renderOrder = 6;
  S.add(spot);

  // the part of the room each speaker line covers, as a quiet sheet of colour
  const fans = arrays.map((a) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(ROWS * 3 * 3 + 3), 3));
    g.setAttribute("k", new T.Float32BufferAttribute([0, ...Array.from({ length: ROWS * 3 }, () => 1)], 1));
    const index = [];
    for (let i = 0; i < ROWS - 1; i++) {
      index.push(0, 1 + i * 3, 1 + (i + 1) * 3);
    }
    g.setIndex(index);
    const m = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms: { o: { value: 0 }, even: ground.even },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: "attribute float k;varying float v;void main(){v=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "varying float v;uniform float o;uniform vec3 even;void main(){float arcs=smoothstep(.06,.0,abs(fract(v*7.)-.5)*2.-.0);gl_FragColor=vec4(even,o*(.2*(1.-v*.55)+arcs*.3*(1.-v*.6)));}",
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 3;
    S.add(m);
    return { m, side: a.side };
  });

  // ---------- Names on the model ----------
  const pins = [
    ["Speakers", () => [6.6, s.high + 0.3, -6.4]],
    ["Stage lights", () => [-5, bar.position.y + 0.5, bar.position.z]],
    ["LED screen", () => [0, 7.7, -12.5]],
    ["Podium", () => [FACE.x, FACE.y + 0.3, FACE.z]],
    ["Control desk", () => [0, 1.7, 8.9]],
    ["CCTV", () => [HALF - 0.6, 7.1, 2]],
    ["Cable route", () => [8.9, 0.2, 2.5]],
  ].map(([name, at]) => {
    const el = document.createElement("span");
    el.className = "pin";
    el.textContent = name;
    el.setAttribute("aria-hidden", "true");
    section.append(el);
    return { el, at };
  });

  // ---------- Camera: one place for each screen ----------
  const K = [
    { x: -23, y: 27, z: 37, a: 0.2, b: 1, c: 0.2, sx: -0.215, fov: 30 },
    { x: -21, y: 25, z: 29, a: 0.6, b: 1, c: 0.6, sx: -0.22, fov: 30 },
    { x: -17.5, y: 3.6, z: 2.6, a: -1.6, b: 4.7, c: -7.4, sx: -0.235, fov: 32 },
    { x: -15, y: 15.5, z: 31, a: 0.5, b: 1.9, c: -1.4, sx: -0.215, fov: 30 },
    { x: -15, y: 12, z: 23, a: 0.4, b: 1.8, c: -2.6, sx: -0.2, fov: 34 },
  ];
  // what each screen shows besides the hall itself
  const SHOW = [
    { heat: 0, fan: 0, beam: 0, view: 0, night: 0 },
    { heat: 1, fan: 1, beam: 0, view: 0, night: 0 },
    { heat: 0, fan: 0, beam: 1, view: 0, night: 0 },
    { heat: 0, fan: 0, beam: 0, view: 1, night: 0 },
    { heat: 0, fan: 0, beam: 0, view: 0, night: 1 },
  ];
  const cam = { ...K[0] };
  let step = 0;
  let standing = null;
  let moving;

  // ---------- Putting everything in its place ----------
  const o = new T.Object3D();
  const tint = new T.Color();
  const v4 = new T.Color();
  const v1 = new T.Vector3();
  const v2 = new T.Vector3();
  const v3 = new T.Vector3();
  let last = "";
  const build = () => {
    const now = [s.ink, s.up, s.night, s.heat, s.fan, s.beam, s.view, s.high, s.angle, s.tall, standing ? 1 : 0].map((n) => n.toFixed(4)).join();
    if (now === last) return false;
    last = now;
    const local = (at) => ease(clamp((s.up - at) / 0.36));
    for (const p of parts) {
      const k = local(p.at);
      p.g.visible = k > 0.002;
      if (p.hung) {
        p.g.position.y = (1 - k) * 7;
        p.g.scale.setScalar(Math.max(0.001, k));
      } else p.g.scale.y = Math.max(0.001, k);
    }
    for (const a of arrays) {
      a.hang.position.y = s.high + s.beam * 15; // out of the way while the light is explained
      a.wires.forEach((w) => {
        w.visible = s.beam < 0.4;
        w.position.y = s.high + 0.25;
        w.scale.y = Math.max(0.01, 9 - s.high);
      });
    }
    // the lights travel on a quarter circle around the speaker's face
    const th = (s.angle * Math.PI) / 180;
    bar.position.set(0, FACE.y + Math.sin(th) * 6.3 + 0.3, FACE.z + Math.cos(th) * 6.3);
    bar.position.y += s.view * 2.6; // out of the way of the picture
    key.position.set(FACE.x - 1.6, bar.position.y - 0.3, bar.position.z);

    // the floor: sound levels, or how far the picture can be read
    if (s.heat > 0.01) listen();
    mark.visible = s.up > 0.5 && s.heat + s.view + s.night > 0.01;
    Object.assign(ground.heat, { value: s.heat });
    ground.view.value = s.view;
    ground.night.value = s.night;
    ground.high.value = s.high;
    ground.mid.value = middle;
    ground.far.value = s.tall * READ;
    seatMesh.visible = s.up > 0.3;
    seats.forEach((q, i) => {
      const k = ease(clamp((s.up - 0.3 - q.row * 0.022) / 0.36));
      o.position.set(q.x, 0.08, q.z);
      o.rotation.set(0, q.a, 0);
      o.scale.set(1, Math.max(0.001, k), 1);
      o.updateMatrix();
      seatMesh.setMatrixAt(i, o.matrix);
      tint.copy(plainSeat);
      if (s.heat > 0.01) {
        const h = loudness(q.x, q.z) - middle;
        v4.copy(ground.even.value).lerp(h > 0 ? ground.loud.value : ground.quiet.value, smooth(1.9, 3.9, Math.abs(h)));
        tint.lerp(v4, s.heat);
      }
      if (s.view > 0.01) tint.lerp(q.z - WALL < s.tall * READ ? ground.even.value : ground.quiet.value, s.view);
      seatMesh.setColorAt(i, tint.lerp(showSeat, s.night));
    });
    seatMesh.instanceMatrix.needsUpdate = seatMesh.instanceColor.needsUpdate = true;
    // the top edge of the screen stays where it is
    const size_ = mix(4.3, s.tall, Math.max(s.view, standing ? 1 : 0)) / 4.3;
    screen.scale.set(size_, size_, 1);
    screen.position.y = 7.4 - 2.15 * size_;

    // sheets of sound: from each speaker line to the middle of its rows
    for (const f of fans) {
      const p = f.m.geometry.attributes.position;
      p.setXYZ(0, f.side * 6.6, s.high - 1, -6.3);
      for (let i = 0; i < ROWS; i++) p.setXYZ(1 + i * 3, f.side * 4.8, EAR, mix(FRONT, LAST, i / (ROWS - 1)));
      p.needsUpdate = true;
      f.m.material.uniforms.o.value = s.fan * local(0.56);
      f.m.visible = s.fan > 0.01;
    }

    // beams
    const lit = clamp(s.beam + s.night);
    const flat = smooth(36, 10, s.angle); // a low light passes over the podium and lands on the screen
    for (const b of beams) {
      const on = b.chief ? lit : Math.max(s.night, s.beam * 0.55);
      b.m.visible = on > 0.01;
      b.lamp.g.getWorldPosition(v1);
      // through the podium line, until the beam meets the stage or the screen
      const ty = b.chief ? FACE.y - 0.2 : STAGE;
      v3.set(b.chief ? FACE.x : b.lamp.x * 0.9, ty, FACE.z).sub(v1);
      const along = Math.min(Math.abs(v3.y) > 0.01 ? (STAGE - v1.y) / v3.y : 99, (WALL + 0.02 - v1.z) / v3.z);
      v2.copy(v1).addScaledVector(v3, v3.y < 0 ? along : (WALL + 0.02 - v1.z) / v3.z);
      if (!b.chief) v2.lerp(b.show, s.night);
      b.lamp.g.lookAt(v2);
      b.m.position.copy(v1);
      b.m.up.set(0, 1, 0);
      b.m.lookAt(v2);
      const d = v1.distanceTo(v2);
      b.m.scale.set(b.chief ? 0.85 : 1.15, b.chief ? 0.85 : 1.15, d);
      b.m.material.uniforms.o.value = on;
      b.lamp.lens.material.color.set(on > 0.3 ? "#ffe2ad" : "#c9d6de");
    }
    key.intensity = s.beam * 60 + s.night * 70;
    screenLight.spill.value = s.beam * flat;
    angleLine.visible = s.beam > 0.02;
    if (angleLine.visible) {
      const p = angleGeo.attributes.position;
      // floor line, corner, arc
      const r = 2.6;
      p.setXYZ(0, FACE.x, FACE.y, FACE.z + r + 0.5);
      p.setXYZ(1, FACE.x, FACE.y, FACE.z);
      p.setXYZ(2, FACE.x, FACE.y + Math.sin(th) * (r + 0.5), FACE.z + Math.cos(th) * (r + 0.5));
      for (let i = 0; i <= 40; i++) {
        const q = th * (1 - i / 40);
        p.setXYZ(3 + i, FACE.x, FACE.y + Math.sin(q) * r, FACE.z + Math.cos(q) * r);
      }
      p.needsUpdate = true;
      angleLine.material.opacity = s.beam * 0.9;
    }

    // day to evening
    const n = s.night;
    for (const [m, a, b] of turning) m.color.copy(a).lerp(b, n);
    S.background.copy(PAPER).lerp(NIGHT, n);
    S.fog.color.copy(S.background);
    sheet.material.color.copy(blue).lerp(blueNight, n);
    roll.visible = n < 0.6;
    desk.material.opacity = 0.26 * (1 - n);
    drawn.ink.value = s.ink;
    drawn.dim.value = 1 - n * 0.8;
    words.material.opacity = clamp(s.ink * 2 - 0.9) * (1 - n * 0.9);
    ink.opacity = 0.5 * (1 - n);
    sky.intensity = mix(mix(2, 1.35, s.beam), 1, n);
    sun.intensity = mix(mix(2.5, 0.55, s.beam), 0.14, n);
    glow.intensity = n * 80;
    warm.intensity = n * 60;
    screenLight.o.value = Math.max(n, s.beam, s.view);
    bloom.strength = n * 0.32;
    bloom.enabled = n > 0.02;
    R.shadowMap.needsUpdate = true;
    return true;
  };

  // ---------- Drawing ----------
  const comp = new EffectComposer(R, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0, 0.5, 0.85);
  comp.addPass(new RenderPass(S, C));
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  let W = 0;
  let H = 0;
  let sharp = 1;
  let dirty = true;
  const setSharp = () => {
    const d = Math.min(devicePixelRatio, W < 760 ? 1.6 : 1.75) * sharp;
    R.setPixelRatio(d);
    R.setSize(W, H, false);
    comp.setPixelRatio(d);
    comp.setSize(W, H);
  };
  const size = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || (w === W && Math.abs(h - H) < 90)) return;
    W = w;
    H = h;
    C.aspect = w / h;
    sharp = 1;
    setSharp();
    dirty = true;
  };
  addEventListener("resize", size);

  // ---------- Mouse: turn the model a little, and find a place to stand ----------
  const mouse = new T.Vector2(9, 9);
  const ray = new T.Raycaster();
  let mx = 0;
  let my = 0;
  let cx = 0;
  let cy = 0;
  let over = null;
  let px = 0;
  let py = 0;
  let asked = false;
  const aimAt = (event) => {
    const b = canvas.getBoundingClientRect();
    px = event.clientX;
    py = event.clientY;
    mouse.set(((px - b.left) / b.width) * 2 - 1, 1 - ((py - b.top) / b.height) * 2);
    mx = mouse.x / 2;
    my = mouse.y / 2;
    asked = true;
    return !event.target.closest("a, button, input, label, header, output");
  };
  const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), -0.1);
  const found = new T.Vector3();
  // the place on the floor under the mouse, or null
  const findSpot = () => {
    if (s.up < 0.98 || standing || step === 2) return null;
    ray.setFromCamera(mouse, C);
    if (!ray.ray.intersectPlane(floorPlane, found)) return null;
    const { x, z } = found;
    return Math.abs(x) < 9.4 && z > FRONT && z < LAST && !(Math.abs(x) < 3.9 && z > 7.9 && z < 10) ? { x, z } : null;
  };
  const label = (q) => {
    if (!q && !over) return;
    over = q;
    spot.visible = !!q;
    dirty = true;
    tip.classList.toggle("on", !!q);
    tip.dataset.plan = q ? "1" : "";
    canvas.style.cursor = section.style.cursor = q ? "pointer" : "";
    if (!q) return;
    spot.position.set(q.x, 0.11, q.z);
    tip.textContent = "Click to stand here";
    tip.style.transform = `translate(${Math.min(innerWidth - tip.offsetWidth - 8, px + 18)}px, ${Math.max(8, py - 40)}px)`;
  };
  section.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    if (!aimAt(e)) {
      asked = false;
      label(null);
    }
  }, { passive: true });
  section.addEventListener("pointerleave", () => {
    asked = false;
    label(null);
    mx = my = 0;
  });
  section.addEventListener("click", (e) => {
    if (!aimAt(e)) return;
    const q = findSpot();
    asked = false;
    label(null);
    if (q) standAt(q);
  });

  const towards = (v, to, speed, dt) => v + (to - v) * (1 - Math.exp(-dt * speed));
  let clock = 0;
  let shift = 0;
  const draw = (dt) => {
    const tall = W / H < 0.8;
    clock += dt;
    cx = towards(cx, mx, 3, dt || 1);
    cy = towards(cy, my, 3, dt || 1);
    const calm = standing ? 0.16 : step === 2 ? 0.3 : 1;
    const a = ((still ? 0 : Math.sin(clock * 0.14) * 0.05) + cx * 0.22) * calm;
    const dx = cam.x - cam.a;
    const dz = cam.z - cam.c;
    C.position.set(cam.a + dx * Math.cos(a) + dz * Math.sin(a), cam.y + cy * 1.8 * calm, cam.c - dx * Math.sin(a) + dz * Math.cos(a));
    v1.set(cam.a, cam.b, cam.c);
    // narrower pictures stand further back
    const back = standing ? 1 : tall ? [1.34, 1.3, 1.12, 1.3, 1.25][step] : W / H < 1.5 ? 1.22 : 1;
    C.position.sub(v1).multiplyScalar(back).add(v1);
    C.lookAt(v1);
    shift = towards(shift, [0, -0.07, -0.2, -0.05, -0.1][step], 3, dt || 1);
    C.fov = cam.fov * (tall ? (standing ? 1.35 : 1.3) : 1);
    C.setViewOffset(W, H, tall ? (standing ? 0 : shift * W) : cam.sx * W, tall && !standing ? 0.19 * H : 0, W, H);
    C.updateMatrixWorld();

    comp.render(dt);

    // names, only on the first screen and only once the parts are there
    const naming = step === 0 && !standing ? clamp((s.up - 0.9) * 10) : 0;
    for (const p of pins) {
      p.el.style.opacity = naming;
      if (!naming) continue;
      v1.set(...p.at()).project(C);
      if (Math.abs(v1.x) > 0.93) p.el.style.opacity = 0;
      p.el.style.transform = `translate(${((v1.x + 1) / 2) * W}px, ${((1 - v1.y) / 2) * H}px) translate(-50%, -100%)`;
    }
  };

  // ---------- Public controls ----------
  const tell = () =>
    section.dispatchEvent(
      new CustomEvent("plan:news", {
        detail: { well: heardWell, tall: s.tall, far: s.tall * READ, hall: END - WALL, angle: Math.round(s.angle) },
      }),
    );
  const travel = (to, time) => {
    moving?.kill();
    if (still) {
      Object.assign(cam, to);
      dirty = true;
      return;
    }
    moving = gsap.to(cam, { ...to, duration: time, ease: "power2.inOut" });
  };
  const change = (to, time = 1.4, more = {}) => {
    if (still) {
      Object.assign(s, to);
      dirty = true;
      more.onComplete?.();
      return;
    }
    gsap.to(s, { ...to, duration: time, ease: "power2.inOut", overwrite: "auto", ...more });
  };
  function stand(quick) {
    if (!standing) return;
    standing = null;
    section.classList.remove("standing");
    if (!quick) travel(K[step], 1.8);
  }
  function standAt(q) {
    standing = q;
    section.classList.add("standing");
    travel({ x: q.x, y: 1.62, z: q.z, a: q.x * 0.35 - 0.3, b: 3.7, c: -10.5, sx: 0, fov: 52 }, 2.2);
  }
  const go = (i) => {
    const before = step;
    step = i;
    stand(true);
    label(null);
    opening?.kill();
    change({ ink: 1, up: 1, ...SHOW[i] }, i === 4 || before === 4 ? 2.4 : 1.4);
    travel(K[i], 1.9);
  };
  // the sliders. "time" goes from the bare drawing (0) through the model (0.5) to the opening night (1)
  const set = (name, value) => {
    label(null);
    opening?.kill();
    if (name === "time") {
      const to = { ink: clamp(value / 0.15), up: clamp((value - 0.08) / 0.42), night: clamp((value - 0.52) / 0.48) };
      return change(to, 0.5, { ease: "power2.out" });
    }
    change({ [name]: value }, 0.35, { ease: "power2.out", onUpdate: tell, onComplete: () => (listen(), tell()) });
  };
  const standAtBack = () => standAt({ x: -4.6, z: LAST });

  // the colour choice
  function setLook(name) {
    const look = PLANS[name] || PLANS.blue;
    PAPER.set(look.paper);
    NIGHT.set(look.night);
    blue.set(look.sheet);
    blueNight.set(look.night);
    ink.color.set(look.line);
    angleLine.material.color.set(look.line);
    ground.even.value.set(look.even);
    for (const [m, model, real] of turning) {
      if (m === M.gear) model.set(look.gear);
      const part_ = { [M.wall.uuid]: look.wall, [M.panel.uuid]: look.panel, [M.cloth.uuid]: look.cloth, [M.floor.uuid]: look.floor }[m.uuid];
      if (part_) real.set(part_);
    }
    plainSeat.set(look.line).lerp(tint.set("#ffffff"), 0.42);
    showSeat.set(look.cloth);
    last = "";
    dirty = true;
  }

  // ---------- Runs only while the section is on the screen ----------
  let slow = 0;
  let count = 0;
  const guard = (ms) => {
    if (ms > 200) return;
    slow += ms;
    if (++count < 45) return;
    const each = slow / count;
    slow = count = 0;
    if (each > 26 && sharp > 0.45) {
      sharp *= 0.78;
      setSharp();
    }
  };
  let visible = true;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    slow = count = 0;
    if (!visible) label(null);
  }).observe(section);
  const frame = (time, ms) => {
    if (!visible || document.hidden) return;
    if (still) {
      const news = build();
      if (!dirty && !news && !asked) return;
      dirty = false;
      draw(0);
      if (asked) label(findSpot());
      asked = false;
      return;
    }
    guard(ms);
    build();
    ground.t.value += Math.min(ms, 60) / 1000;
    draw(Math.min(ms, 60) / 1000);
    if (asked) {
      label(findSpot());
      asked = false;
    }
  };
  let opening;
  size();
  R.shadowMap.autoUpdate = false;
  listen();
  const begin = () => {
    // one frame with everything in it, so nothing has to be prepared later
    Object.assign(s, { ink: 1, up: 1, night: 0.5, heat: 0.5, fan: 0.5, beam: 0.5, view: 0.5 });
    build();
    draw(0);
    Object.assign(s, { ink: still ? 1 : 0, up: still ? 1 : 0, ...SHOW[0] });
    build();
    draw(0);
    tell();
    gsap.ticker.add(frame);
    if (!still) opening = gsap.timeline({ delay: 0.35 }).to(s, { ink: 1, duration: 2, ease: "power1.inOut" }).to(s, { up: 1, duration: 3, ease: "power1.inOut" }, 1);
    onReady();
  };
  setLook(document.documentElement.dataset.look);
  build();
  R.compileAsync(S, C).then(begin, begin);
  return { go, set, standAtBack, stand, setLook, debug: { s, cam, K, C, S, R, build, draw } };
}
