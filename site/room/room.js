// One real-looking room. Each picture was filmed twice, dark and with one system switched on, so the page can switch it on live.
{
  const $ = (id) => document.getElementById(id);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = $("room"),
    blocks = [...document.querySelectorAll("[data-shot]")];
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  const portrait = () => innerWidth < innerHeight * 0.9;

  // For each shot: how bright the room lights are, how bright the system is, exposure,
  // the part shown on a tall phone (left and right edge), and the part a computer must never cut off.
  const SHOTS = {
    hero: { room: 0.75, on: 1, eye: 1.2, phone: [0.2, 0.8], keep: 0.5 },
    tall: { room: 0.75, on: 1, eye: 1.2, phone: [0, 1], keep: 0.5 },
    led: { room: 0.45, on: 1, eye: 1.25, phone: [0.32, 0.97], keep: 0.75 },
    panel: { room: 0.6, on: 1, eye: 1, phone: [0.46, 0.93], keep: 0.8 },
    meet: { room: 0.6, on: 1, eye: 1, phone: [0.33, 0.93], keep: 0.75 },
    sound: { room: 0.35, on: 1, eye: 1.05, phone: [0.42, 0.98], keep: 0.8 },
    ctl: { room: 0.8, on: 1, eye: 1, phone: [0.32, 0.98], keep: 0.8 },
    rack: { room: 0.6, on: 1, eye: 1.15, phone: [0.45, 0.95], keep: 0.75 },
  };

  // ---------- The words fade as they leave, so they never run into the header ----------
  const tidy = () => {
    for (const b of blocks) {
      const box = b.getBoundingClientRect(),
        leaving = box.bottom - innerHeight;
      b.firstElementChild.style.opacity = Math.max(
        0,
        Math.min(1, 1 + leaving / (innerHeight * 0.12), 1.3 - box.top / (innerHeight * 0.6)),
      );
    }
    document.body.classList.toggle("past", $("film").getBoundingClientRect().bottom < 60);
  };
  const now = () => {
    let i = 0;
    blocks.forEach((b, n) => {
      if (b.getBoundingClientRect().top < innerHeight * 0.55) i = n;
    });
    const s = blocks[i].dataset.shot;
    return s === "hero" && portrait() ? "tall" : s;
  };
  addEventListener("scroll", tidy, { passive: true });
  addEventListener("resize", tidy);
  tidy();

  // ---------- Control screen: four buttons that really change the room ----------
  const MODES = { Lecture: [0.9, 0.75], Meeting: [1.25, 0.45], Film: [0.06, 1.15], "All off": [0.05, 0] };
  let mode = "Lecture";
  const setMode = (m) => {
    mode = m;
    document
      .querySelectorAll("[data-mode]")
      .forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === m));
    drawScreen();
  };
  const screen = Object.assign(document.createElement("canvas"), { width: 960, height: 600 }),
    sc = screen.getContext("2d");
  let screenNew = true;
  function drawScreen() {
    sc.fillStyle = "#0b0e13";
    sc.fillRect(0, 0, 960, 600);
    sc.fillStyle = "#e9eef6";
    sc.font = "500 40px Geist, sans-serif";
    sc.fillText("Main hall", 40, 72);
    Object.keys(MODES).forEach((m, i) => {
      const x = 40 + (i % 2) * 450,
        y = 110 + (i >> 1) * 230;
      sc.beginPath();
      sc.roundRect(x, y, 430, 210, 26);
      sc.fillStyle = m === mode ? "#e9eef6" : "#1f2631";
      sc.fill();
      sc.fillStyle = m === mode ? "#0b0e13" : "#e9eef6";
      sc.font = "500 50px Geist, sans-serif";
      sc.fillText(m, x + 34, y + 172);
    });
    screenNew = true;
  }
  document
    .querySelectorAll("[data-mode]")
    .forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
  setMode(mode);
  document.fonts?.ready.then(drawScreen);

  // ---------- The touch panel: write on it with a finger or the mouse ----------
  const ink = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 }),
    pen = ink.getContext("2d");
  let inkNew = true,
    stroke = null;
  Object.assign(pen, { lineWidth: 9, lineCap: "round", lineJoin: "round", strokeStyle: "#e2552c" });
  $("wipe").addEventListener("click", () => {
    pen.clearRect(0, 0, 1280, 720);
    inkNew = true;
  });

  // ---------- One low note for the hall speakers ----------
  let audio = null,
    struck = -99;
  $("play").addEventListener("click", () => {
    struck = performance.now() / 1000;
    audio ??= new AudioContext();
    audio.resume();
    const t = audio.currentTime;
    [
      [110, 0.16, 4.5],
      [164.8, 0.09, 4],
      [220, 0.08, 3.6],
      [329.6, 0.05, 3],
      [440.8, 0.025, 2.2],
    ].forEach(([hertz, loud, long], i) => {
      const o = audio.createOscillator(),
        g = audio.createGain();
      o.frequency.value = hertz;
      g.gain.setValueAtTime(0, t + i * 0.09);
      g.gain.linearRampToValueAtTime(loud, t + i * 0.09 + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + long);
      o.connect(g).connect(audio.destination);
      o.start(t + i * 0.09);
      o.stop(t + long);
    });
  });

  // Turns the four corners of a screen into a flat 0 to 1 square
  function flatten(q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q,
      sx = x0 - x1 + x2 - x3,
      sy = y0 - y1 + y2 - y3,
      dx1 = x1 - x2,
      dx2 = x3 - x2,
      dy1 = y1 - y2,
      dy2 = y3 - y2;
    const den = dx1 * dy2 - dx2 * dy1,
      g = (sx * dy2 - dx2 * sy) / den,
      h = (dx1 * sy - sx * dy1) / den;
    const a = x1 - x0 + g * x1,
      b = x3 - x0 + h * x3,
      c = x0,
      d = y1 - y0 + g * y1,
      e = y3 - y0 + h * y3,
      f = y0;
    return [
      e - f * h,
      c * h - b,
      b * f - c * e,
      f * g - d,
      a - c * g,
      c * d - a * f,
      d * h - e * g,
      b * g - a * h,
      a * e - b * d,
    ];
  }
  const on = (m, x, y) => {
    const w = m[6] * x + m[7] * y + m[8];
    return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w];
  };
  const map = {};
  for (const s in SCREENS)
    map[s] = Object.fromEntries(Object.entries(SCREENS[s]).map(([k, q]) => [k, flatten(q)]));

  // Which part of a picture fills the window: left, bottom, width, height in picture units
  function view(name) {
    const w = innerWidth,
      h = canvas.clientHeight,
      S = SHOTS[name],
      tall = name === "tall",
      ratio = tall ? 1080 / 1920 : 2400 / 1125;
    if (portrait() && !tall) {
      const width = S.phone[1] - S.phone[0],
        height = (width / (w / h)) * ratio;
      const top = 0.07 + Math.max(0, 0.54 - 1 / height) / 2; // keep the picture in the space above the words
      return [S.phone[0], 1 - height * (1 - top), width, height];
    }
    let width = 1,
      height = ratio / (w / h);
    if (height > 1) {
      width /= height;
      height = 1;
    }
    return [
      Math.max(0, Math.min(1 - width, S.keep - width * (S.keep > 0.6 ? 0.68 : 0.5))),
      tall ? (1 - height) * 0.52 : (1 - height) / 2,
      width,
      height,
    ];
  }
  const point = (e, name, scr) => {
    const [x, y, w, h] = frameNow ?? view(name),
      box = canvas.getBoundingClientRect();
    return on(
      map[name][scr],
      x + ((e.clientX - box.left) / box.width) * w,
      y + (1 - (e.clientY - box.top) / box.height) * h,
    );
  };
  let frameNow = null;
  const inside = ([a, b]) => a > 0 && a < 1 && b > 0 && b < 1;

  // ---------- Names on the equipment in the first picture ----------
  const pins = [...document.querySelectorAll("[data-pin]")];
  const place = () => {
    const name = portrait() ? "tall" : "hero",
      [x, y, w, h] = view(name);
    for (const p of pins) {
      const at = JSON.parse(p.dataset[name === "tall" ? "tall" : "pin"] || "null");
      p.hidden = !at;
      if (!at) continue;
      const half = p.offsetWidth / 2 + 10;
      p.style.left = `${Math.max(half, Math.min(innerWidth - half, ((at[0] - x) / w) * innerWidth))}px`;
      p.style.top = `${(1 - (1 - at[1] - y) / h) * canvas.clientHeight}px`;
    }
  };
  addEventListener("resize", place);
  place();

  const flat = () => {
    document.body.classList.add("flat", "ready");
    const show = () => {
      canvas.style.background = `#0a0908 url(light/still-${now()}.webp) 70% 50% / cover`;
    };
    addEventListener("scroll", show, { passive: true });
    show();
  };
  if (!gl) flat();
  else {
    const vertex =
      "attribute vec2 p; varying vec2 v; void main() { v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }";
    const fragment = `
precision highp float;
varying vec2 v;
uniform sampler2D dark, lit, more, touch;
uniform vec4 frame, side; // the part of the picture on screen; where the shade behind the words goes
uniform vec3 top, w; // true brightness of the pictures; how strong each light is now
uniform mat3 led, scr;
uniform float time, cells, kind, wave, eye;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 light(sampler2D s, vec2 uv, float k) { return pow(texture2D(s, uv).rgb, vec3(2.6)) * k; }
vec3 film(vec3 c) { // film-like response to light (AgX)
  c = mat3(0.842479, 0.0423282, 0.0423757, 0.0784336, 0.878469, 0.0784336, 0.0792237, 0.0791661, 0.879143) * c;
  c = clamp((log2(max(c, 1e-6)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 a = c * c, b = a * a;
  c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + 0.4298 * a + 0.1191 * c - 0.00232;
  c = pow(max(c, 0.0), vec3(1.22));
  float g = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = g + 1.16 * (c - g);
  return clamp(mat3(1.196879, -0.0528969, -0.0529716, -0.0980209, 1.151903, -0.0980435, -0.0990297, -0.0989612, 1.151074) * c, 0.0, 1.0);
}
void main() {
  vec2 uv = frame.xy + v * frame.zw;
  // Sound: the air itself shakes, spreading out from the speakers
  if (kind > 1.5 && kind < 2.5) {
    vec2 d = (uv - vec2(0.72, 0.62)) * vec2(2.133, 1.0);
    float r = length(d), age = time - wave;
    float force = 0.0011 + 0.007 * exp(-max(age, 0.0) * 0.8) * step(0.0, age) * smoothstep(age * 0.9, age * 0.9 - 0.25, r);
    uv += normalize(d + 1e-4) * sin(r * 46.0 - time * 7.0) * force * smoothstep(0.1, 0.3, r) * vec2(0.47, 1.0) * w.y;
  }
  vec2 p = clamp(uv, 0.001, 0.999);
  float edge = smoothstep(0.0, 0.14, uv.y) * smoothstep(1.0, 0.94, uv.y);
  vec3 sum = light(dark, p, top.x) * w.x;
  // An LED wall wakes up one cabinet at a time
  vec3 q = led * vec3(p, 1.0);
  q.xy /= q.z;
  float on = w.y;
  if (cells > 0.5 && q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
    vec2 c = floor(q.xy * 10.0);
    float wait = 0.62 * length((c - 4.5) / 6.4) + 0.3 * hash(c), age = clamp(w.y, 0.0, 1.0) * 1.12 - wait;
    on = age < 0.0 ? 0.0 : age < 0.05 ? 1.7 : max(1.0, w.y);
    if (w.y > 0.999) on = w.y;
  }
  sum += light(lit, p, top.y) * on + light(more, p, top.z) * w.z;
  vec3 s = scr * vec3(p, 1.0);
  s.xy /= s.z;
  if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0) {
    if (kind > 0.5 && kind < 1.5) { vec4 i = texture2D(touch, s.xy); sum = mix(sum, i.rgb * i.rgb * 1.2, i.a * w.y); }
    if (kind > 2.5) sum += pow(texture2D(touch, s.xy).rgb, vec3(2.2)) * 0.85 * smoothstep(0.0, 0.2, w.z);
  }
  if (frame.w > 1.0) sum *= edge;
  float words = side.x > 0.5 ? smoothstep(0.62, 0.0, v.x) * 0.72 : 0.0;
  sum *= 1.0 - max(words, max(side.y * smoothstep(0.42, 0.05, v.y), max(side.z * smoothstep(0.62, 0.86, v.y), 0.72 * smoothstep(0.84, 1.0, v.y))));
  gl_FragColor = vec4(film(sum * eye) + (hash(gl_FragCoord.xy + fract(time)) - 0.5) / 130.0, 1.0);
}`;
    const program = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    const at = Object.fromEntries(
      "dark lit more touch frame side top w led scr time cells kind wave eye"
        .split(" ")
        .map((n) => [n, gl.getUniformLocation(program, n)]),
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const spot = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(spot);
    gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0);
    ["dark", "lit", "more", "touch"].forEach((n, i) => gl.uniform1i(at[n], i));

    const texture = (source) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      else
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array([0, 0, 0, 255]),
        );
      for (const [k, x] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D, k, x);
      return t;
    };
    const none = texture(),
      inkPicture = texture(ink),
      screenPicture = texture(screen),
      pictures = {},
      asked = {};
    const load = (shot) =>
      (asked[shot] ??= Promise.all(
        ["a", "b", "c"]
          .filter((k) => `${shot}-${k}` in STRENGTH)
          .map(async (k) => {
            const image = new Image();
            image.src = `light/${shot}-${k}.webp`;
            await image.decode();
            return [k, texture(image)];
          }),
      ).then((all) => (pictures[shot] = Object.fromEntries(all))));

    let sharp = Math.min(devicePixelRatio, 1.5),
      slow = 0,
      last = 0;
    const resize = () => {
      canvas.width = innerWidth * sharp;
      canvas.height = canvas.clientHeight * sharp;
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    addEventListener("resize", resize);
    resize();

    let shot = now(),
      roomLight = 0,
      system = 0,
      others = 0,
      since = 0,
      aim = [0, 0],
      look = [0, 0],
      calm = 0;
    addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType === "mouse") aim = [e.clientX / innerWidth - 0.5, 0.5 - e.clientY / innerHeight];
      },
      { passive: true },
    );

    // Writing on the panel and pressing the control screen
    const film = $("film");
    film.addEventListener("pointerdown", (e) => {
      if (e.target.closest("a, button, input")) return;
      if (shot === "panel") {
        const p = point(e, shot, "PANEL");
        if (inside(p)) {
          stroke = [p[0] * 1280, (1 - p[1]) * 720];
          film.setPointerCapture(e.pointerId);
          e.preventDefault();
        }
      }
    });
    film.addEventListener("click", (e) => {
      if (shot !== "ctl" || e.target.closest("a, button")) return;
      const p = point(e, shot, "CTL");
      if (inside(p) && p[1] < 0.84) setMode(Object.keys(MODES)[(p[0] > 0.5) + 2 * (p[1] < 0.43)]);
    });
    film.addEventListener("pointermove", (e) => {
      film.style.cursor =
        shot === "panel" && inside(point(e, shot, "PANEL"))
          ? "crosshair"
          : shot === "ctl" && inside(point(e, shot, "CTL"))
            ? "pointer"
            : "";
      if (!stroke) return;
      const p = point(e, "panel", "PANEL"),
        to = [p[0] * 1280, (1 - p[1]) * 720];
      pen.beginPath();
      pen.moveTo(...stroke);
      pen.lineTo(...to);
      pen.stroke();
      stroke = to;
      inkNew = true;
    });
    for (const n of ["pointerup", "pointercancel"])
      film.addEventListener(n, () => {
        stroke = null;
      });
    film.addEventListener(
      "touchmove",
      (e) => {
        if (stroke) e.preventDefault();
      },
      { passive: false },
    );

    load(shot)
      .then(async () => {
        document.body.classList.add("ready");
        since = performance.now();
        requestAnimationFrame(frame);
        for (const b of blocks) await load(b.dataset.shot === "hero" && portrait() ? "tall" : b.dataset.shot);
      })
      .catch(flat);

    function frame(t) {
      requestAnimationFrame(frame);
      if (film.getBoundingClientRect().bottom < 0) {
        last = t;
        return;
      }
      const step = Math.min(0.1, (t - last) / 1000),
        ease = (k) => (still ? 1 : 1 - Math.exp(-step * k));
      slow = t - last > 34 && t - last < 400 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 20 && sharp > 0.6) {
        sharp *= 0.8;
        slow = 0;
        resize();
      }
      last = t;

      // Lights go down, the next picture comes, then its system switches on
      const want = now(),
        S = SHOTS[shot];
      if (want !== shot) {
        roomLight += (0 - roomLight) * ease(9);
        system += (0 - system) * ease(11);
        others += (0 - others) * ease(11);
        if ((roomLight < 0.05 || still) && pictures[want]) {
          shot = want;
          since = t;
          system = others = 0;
          roomLight = still ? 1 : 0.02;
        } else if (!pictures[want]) load(want);
      } else {
        const age = (t - since) / 1000,
          [room, wall] = shot === "ctl" ? MODES[mode] : [S.room, S.on];
        roomLight += (room - roomLight) * ease(shot === "ctl" ? 3.4 : 2.6);
        // The LED wall takes about a second and a half to light up; the rest follows
        const begin = shot === "hero" || shot === "tall" ? 0.45 : 0.35;
        if (still) system = wall;
        else if (age > begin)
          system = shot === "ctl" ? system + (wall - system) * ease(4) : Math.min(wall, system + step / 1.35);
        if (still || age > begin + 0.9) others += (1 - others) * ease(2.4);
        if (shot === "ctl") others = still ? 1 : Math.min(1, others + step * 1.5);
      }
      const N = SHOTS[shot],
        P = pictures[shot],
        k = SCREENS[shot] ?? {},
        age = (t - since) / 1000;
      const ending = blocks.at(-1).getBoundingClientRect().top < innerHeight * 0.4; // softer light behind the dealers' words
      calm += ((ending ? 1 : 0) - calm) * ease(2);
      look = look.map((x, i) => x + (aim[i] - x) * 0.05);

      // A slow step forward, and a small move with the mouse
      let [x, y, w, h] = view(shot);
      const zoom = still ? 1 : 0.965 + 0.035 * Math.exp(-age * 0.22),
        mx = still ? 0 : look[0] * 0.012,
        my = still ? 0 : look[1] * 0.012;
      x += w * (1 - zoom) * 0.5 + mx;
      y += h * (1 - zoom) * 0.5 + my;
      w *= zoom;
      h *= zoom;
      if (!portrait()) {
        x = Math.max(0, Math.min(1 - w, x));
        y = Math.max(0, Math.min(1 - h, y));
      }
      frameNow = [x, y, w, h];

      [P.a, P.b, P.c ?? none, shot === "ctl" ? screenPicture : inkPicture].forEach((n, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, n);
      });
      if (shot === "ctl" ? screenNew : inkNew) {
        gl.activeTexture(gl.TEXTURE3);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shot === "ctl" ? screen : ink);
        if (shot === "ctl") screenNew = false;
        else inkNew = false;
      }
      const big = shot === "hero" || shot === "tall",
        phone = portrait();
      gl.uniform4f(at.frame, x, y, w, h);
      gl.uniform4f(at.side, big || phone ? 0 : 1, big ? 0.82 : 0.35, big ? 0.66 : 0, 0);
      gl.uniform3f(at.top, STRENGTH[shot + "-a"], STRENGTH[shot + "-b"], STRENGTH[shot + "-c"] ?? 0);
      gl.uniform3f(at.w, roomLight, system, others);
      const m = map[shot] ?? {},
        id = [1, 0, 0, 0, 1, 0, 0, 0, 1],
        turn = (a) => [a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]];
      gl.uniformMatrix3fv(at.led, false, m.LED ? turn(m.LED) : id);
      gl.uniformMatrix3fv(
        at.scr,
        false,
        shot === "ctl" ? turn(m.CTL) : shot === "panel" ? turn(m.PANEL) : id,
      );
      gl.uniform1f(at.cells, ["hero", "tall", "led"].includes(shot) ? 1 : 0);
      gl.uniform1f(at.kind, shot === "panel" ? 1 : shot === "sound" ? 2 : shot === "ctl" ? 3 : 0);
      gl.uniform1f(at.time, (t / 1000) % 3600);
      gl.uniform1f(at.wave, struck % 3600);
      gl.uniform1f(at.eye, N.eye * (1 - 0.5 * calm));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
}
