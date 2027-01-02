// Keeps the three 3D scenes gentle on the visitor's computer, without changing how they look:
// one light way of drawing for all of them, never more than 60 pictures a second, and 30 on small graphics chips.
// A computer that is still too slow rests between movements. The sharpness is never lowered on a picture that stands still.
import * as T from "three";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// ---------- What kind of graphics does this computer have? ----------
const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {}
  },
  set(key, value) {
    try {
      value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
    } catch {}
  },
};
const asked = new URLSearchParams(location.search).get("3d"); // for testing: ?3d=full, ?3d=small or ?3d=still
const DAY = 864e5;

const look = () => {
  const cv = document.createElement("canvas");
  let gl = cv.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  const slow = !gl;
  gl ||= cv.getContext("webgl2");
  if (!gl) return { slow, name: "" };
  const more = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return { slow, name };
};
const card = look();

// The last visit ended without a goodbye: the computer or the browser stopped while a scene was running.
// For two days this visitor gets still 3D pictures, which hardly use the graphics card
const beat = Number(store.get("3d-running")) || 0;
if (beat && Date.now() - beat > 15000 && Date.now() - beat < DAY) store.set("3d-calm", Date.now());
const trouble = Date.now() - (Number(store.get("3d-calm")) || 0) < 2 * DAY;

const drawnByProcessor = card.slow || /swiftshader|llvmpipe|software|basic render/i.test(card.name);
const smallChip =
  /intel|radeon(\(tm\))? graphics|vega \d+ graphics|mali|powervr|adreno \(tm\) [1-6]/i.test(card.name) && !/\barc\b/i.test(card.name);

export const gpu = {
  calm: asked ? asked === "still" : drawnByProcessor || trouble,
  small: asked ? asked === "small" : smallChip,
};
// one still picture for each screen, for visitors who asked for less motion and for computers that can't do more
export const isStill = () => gpu.calm || matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Starting, leaving, and trouble on the way ----------
const running = [];
let leaving = false;
const sign = () => running.length && !leaving && !document.hidden && store.set("3d-running", Date.now());
setInterval(sign, 5000);
document.addEventListener("visibilitychange", () => (document.hidden ? store.set("3d-running", null) : sign()));
addEventListener("pagehide", () => {
  // gives the graphics memory back before the next page opens
  leaving = true;
  store.set("3d-running", null);
  running.forEach((R) => R.forceContextLoss());
});

export function makeRenderer(canvas, onLost) {
  // the scene is smoothed while it is drawn (see Picture), so the canvas itself needs no smoothing, depth or stencil
  const R = new T.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false });
  running.push(R);
  sign();
  canvas.addEventListener("webglcontextlost", () => {
    if (leaving) return;
    store.set("3d-calm", Date.now());
    onLost?.();
  });
  return R;
}

// ---------- Drawing: the scene, its glow, then the colours of the screen ----------
// The same steps as in UnrealBloomPass.render, without its last one: painting the glow over the large picture.
// That step is done together with the colours below, which saves a full-size drawing for each frame
function makeGlow(R, b, texture) {
  const quad = b._fsQuad;
  const paint = (material, target) => {
    quad.material = material;
    R.setRenderTarget(target);
    quad.render(R);
  };
  b.highPassUniforms.tDiffuse.value = texture;
  b.highPassUniforms.luminosityThreshold.value = b.threshold;
  paint(b.materialHighPassFilter, b.renderTargetBright);
  let from = b.renderTargetBright;
  for (let i = 0; i < b.nMips; i++) {
    const m = b.separableBlurMaterials[i];
    m.uniforms.colorTexture.value = from.texture;
    m.uniforms.direction.value = UnrealBloomPass.BlurDirectionX;
    paint(m, b.renderTargetsHorizontal[i]);
    m.uniforms.colorTexture.value = b.renderTargetsHorizontal[i].texture;
    m.uniforms.direction.value = UnrealBloomPass.BlurDirectionY;
    paint(m, b.renderTargetsVertical[i]);
    from = b.renderTargetsVertical[i];
  }
  const u = b.compositeMaterial.uniforms;
  u.bloomStrength.value = b.strength;
  u.bloomRadius.value = b.radius;
  paint(b.compositeMaterial, b.renderTargetsHorizontal[0]);
}

export class Picture {
  constructor(R, S, C, { samples, strength, radius, threshold }) {
    Object.assign(this, { R, S, C });
    this.target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples });
    this.none = new T.DataTexture(new Uint8Array(4), 1, 1);
    this.none.needsUpdate = true;
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), strength, radius, threshold);
    this.out = new OutputPass();
    this.out.renderToScreen = true;
    this.out.uniforms.glow = { value: this.none };
    const m = this.out.material;
    m.uniforms.glow = this.out.uniforms.glow;
    m.depthTest = m.depthWrite = false;
    m.fragmentShader = m.fragmentShader
      .replace("uniform sampler2D tDiffuse;", "uniform sampler2D tDiffuse;uniform sampler2D glow;")
      .replace("gl_FragColor = texture2D( tDiffuse, vUv );", "gl_FragColor = texture2D( tDiffuse, vUv );gl_FragColor += texture2D( glow, vUv );");
  }
  setSize(w, h, d) {
    w = Math.floor(w * d);
    h = Math.floor(h * d);
    this.target.setSize(w, h);
    this.bloom.setSize(w, h);
  }
  // every material gets ready for the same kind of picture it will be drawn in, without stopping the page
  prepare() {
    this.R.setRenderTarget(this.target);
    const ready = this.R.compileAsync(this.S, this.C);
    this.R.setRenderTarget(null);
    return ready;
  }
  render() {
    const { R, bloom, out, target } = this;
    R.setRenderTarget(target);
    R.render(this.S, this.C);
    if (bloom.enabled) makeGlow(R, bloom, target.texture);
    out.uniforms.glow.value = bloom.enabled ? bloom.renderTargetsHorizontal[0].texture : this.none;
    out.render(R, null, target);
  }
  // graphics memory that is only needed while the scene is on the screen; it comes back by itself
  rest() {
    this.target.dispose();
    for (const t of [this.bloom.renderTargetBright, ...this.bloom.renderTargetsHorizontal, ...this.bloom.renderTargetsVertical]) t.dispose();
  }
}

// ---------- How often to draw ----------
// The most useful sharpness: what the screen can show, but never more points than the graphics chip can handle
export const sharpness = (w, h, most) => Math.min(devicePixelRatio, most, Math.sqrt((gpu.small ? 2.6e6 : 4.2e6) / (w * h)));

// 0: up to 60 pictures a second. 1: 30. 2: 30, and only while something moves. 3: as 2, a little softer during the movement
let level = gpu.small ? 1 : 0;
try {
  level = Math.max(level, Number(sessionStorage.getItem("3d-level")) || 0);
} catch {}
const LIMIT = [24, 46, 62, Infinity]; // milliseconds between two pictures, before going one level further
let touched = 0;
["pointermove", "pointerdown", "wheel", "keydown", "input", "touchmove"].forEach((name) =>
  addEventListener(name, () => (touched = performance.now()), { passive: true }),
);

export function makePace({ section, setSharp, rest }) {
  let waited = 0;
  let times = [];
  let soft = false;
  let first = true; // nothing has been drawn since the section came into view
  let warm = 0;
  let asleep = false;
  let away = 0;
  let inView = true;
  return {
    // true while the section fills enough of the window to be worth drawing
    seen() {
      const box = section.getBoundingClientRect();
      const part = Math.min(box.bottom, innerHeight) - Math.max(box.top, 0);
      inView = part > 0;
      if (inView && !document.hidden) {
        clearTimeout(away);
        away = 0;
      } else {
        away ||= setTimeout(rest, 4000);
        times = [];
        warm = 0;
        first = true;
      }
      return !document.hidden && part > (first ? 0 : innerHeight * 0.12);
    },
    // the seconds to move on if it is time for a picture, otherwise 0
    next(ms, moving) {
      waited += ms;
      const gap = level ? 1000 / 30 : 1000 / 60;
      if (waited < gap - 6) return 0;
      const passed = waited;
      waited = 0;
      const busy = moving || first || performance.now() - touched < 1500;
      if (level > 1 && !busy) {
        if (asleep) return 0;
        asleep = true; // one last picture in full sharpness, and then it rests
        if (soft) setSharp(1);
        soft = false;
        return 0.001;
      }
      if (level > 2 && !soft) {
        soft = true;
        setSharp(0.8);
      }
      if (asleep) {
        asleep = false;
        times = [];
        first = false;
        return 0.016;
      }
      first = false;
      warm += passed;
      if (passed < 1500 && warm > 1500) times.push(passed);
      if (times.length >= 40 || (times.length >= 6 && times.length * times[times.length - 1] > 2500)) {
        // the usual time for a picture; single hiccups don't count
        const usual = times.sort((a, b) => a - b)[times.length >> 1];
        times = [];
        if (usual > LIMIT[level]) {
          level = usual > LIMIT[2] ? 3 : usual > LIMIT[1] ? 2 : level + 1;
          warm = 0;
          try {
            sessionStorage.setItem("3d-level", level);
          } catch {}
        }
      }
      return Math.min(passed, 60) / 1000;
    },
    // for visitors with still pictures: true once after the section came into view
    fresh() {
      const was = first;
      first = false;
      return was;
    },
    get inView() {
      return inView;
    },
    get level() {
      return level;
    },
  };
}
