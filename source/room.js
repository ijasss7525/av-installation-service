// The conference room: a bright live 3D scene in Cloud Dancer white and one light colour (see LOOKS).
// The idea: the room listens. Whoever speaks lights up a microphone, a soft ring of colour spreads over the
// still middle of the table, and the wall behind them glows.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import gsap from "gsap";

// The light colours to choose from. wall, fin and floor are almost white; main is the colour itself
export const LOOKS = {
  blue: { wall: "#dfe9ef", fin: "#eef3f5", floor: "#e9eff2", main: "#8db9d3", deep: "#2b6283" },
  sage: { wall: "#e3e9df", fin: "#f0f3ed", floor: "#ecf0e9", main: "#a3bd9c", deep: "#45694c" },
  peach: { wall: "#f3e6dc", fin: "#f8f1ea", floor: "#f5ece4", main: "#ebb394", deep: "#93502f" },
  red: { wall: "#f1e7e4", fin: "#f7f1ef", floor: "#f3ebe8", main: "#d79aa0", deep: "#8e1226" },
  lavender: { wall: "#e7e5f0", fin: "#f2f1f6", floor: "#eeecf3", main: "#b3a9d6", deep: "#5b4f8c" },
};

export function startRoom({ canvas, section, onReady, tip }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  R.toneMapping = T.NeutralToneMapping;
  R.toneMappingExposure = 1;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFShadowMap;
  const S = new T.Scene();
  S.background = new T.Color("#dfe9ef");
  S.fog = new T.Fog("#dfe9ef", 12, 30);
  const C = new T.PerspectiveCamera(40, 1, 0.05, 80);

  const CLOUD = new T.Color("#F0EEE9");
  const CORAL = new T.Color("#ff5f3c");
  const main = new T.Color(); // the chosen light colour, shared by everything that carries it
  const deep = new T.Color();
  const wall = new T.Color();
  const fin = new T.Color();
  const floor = new T.Color();
  const N = 14; // seats
  const SEAT = 3.02; // distance of the microphones from the middle
  const TOP = 0.76; // height of the table
  const angleOf = (i) => Math.PI / 2 + (i * Math.PI * 2) / N;

  // ---------- Reflections: a small studio of light strips that every glossy thing mirrors ----------
  {
    const studio = new T.Scene();
    studio.background = new T.Color("#aab6ba");
    const panel = (color, power, w, h, x, y, z) => {
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: 2 }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      studio.add(m);
    };
    panel("#fff3e2", 9, 5, 5, 0, 9, 0);
    panel("#ffffff", 2.5, 1.2, 9, -9, 3, -4);
    panel("#ffffff", 2.5, 1.2, 9, 9, 3, -4);
    panel("#fff3e2", 4, 1, 9, -7, 3, 7);
    panel("#fff3e2", 4, 1, 9, 7, 3, 7);
    panel("#ffffff", 1.2, 20, 1, 0, 0.6, -10);
    const maker = new T.PMREMGenerator(R);
    S.environment = maker.fromScene(studio, 0.03).texture;
    S.environmentIntensity = 0.5;
    maker.dispose();
  }

  // ---------- Shared numbers that the shaders read ----------
  const WAVES = 64;
  const U = {
    t: { value: 0 },
    hist: { value: new Float32Array(WAVES) }, // the voice of the last moments, newest first
    from: { value: angleOf(3) }, // who spoke before, who speaks now
    who: { value: angleOf(3) },
    trip: { value: 1 }, // 0 to 1: the voice travelling from one to the other
    hush: { value: 0 }, // 1 = the chairman has stopped everyone else
    shock: { value: 99 }, // the ring that runs out when the chairman presses
    bend: { value: new T.Vector2() }, // the near microphone leaning towards the mouse
    split: { value: 0 }, // 1 = the far half of the table is another city
    soft: { value: 0 }, // how much the present voice shows, always changing slowly
    live: { value: 0 }, // 1 = the visitor's own voice
    mainC: { value: main },
    deepC: { value: deep },
    wallC: { value: wall },
    finC: { value: fin },
    floorC: { value: floor },
    talkC: { value: CORAL },
    power: { value: 1 }, // the room being switched on
  };
  const V = "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";

  // Anything with this material melts into light when the far half of the table goes online
  const melt = (m) => {
    m.onBeforeCompile = (q) => {
      q.uniforms.split = U.split;
      q.uniforms.bend = U.bend;
      q.uniforms.mainC = U.mainC;
      q.vertexShader = q.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vAt;uniform vec2 bend;")
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n#ifdef USE_INSTANCING\nif(gl_InstanceID==1)transformed.xz+=bend*pow(max(transformed.y-.065,0.)/.33,1.7);\n#endif",
        )
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>
          vec4 at4=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          at4=instanceMatrix*at4;
          #endif
          vAt=(modelMatrix*at4).xyz;`,
        );
      q.fragmentShader = q.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vAt;uniform float split;uniform vec3 mainC;float meltEdge;")
        .replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
          meltEdge=1.;
          if(split>.001){vec3 g=floor(vAt*42.);float n=fract(sin(dot(g,vec3(12.9,78.2,37.7)))*43758.5);
          meltEdge=vAt.z-mix(-5.4,-.02,split)-n*.3;if(meltEdge<0.)discard;}`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\nif(split>.001)totalEmissiveRadiance+=mainC*.9*smoothstep(.16,0.,meltEdge)*step(split,.9995);",
        );
    };
    return m;
  };
  const M = (color, rough, metal = 0, more = {}) =>
    new T.MeshPhysicalMaterial({ color, roughness: rough, metalness: metal, ...more });
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = S) => {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const rounded = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 4, r);

  const mats = {
    top: melt(M("#f0eee9", 0.34, 0, { specularIntensity: 0.4 })),
    skirt: melt(M("#d9dcda", 0.55)),
    leather: melt(M("#8db9d3", 0.6, 0, { sheen: 0.4, sheenColor: new T.Color("#ffffff"), sheenRoughness: 0.5 })),
    black: melt(M("#23292c", 0.4, 0.3, { clearcoat: 0.5, clearcoatRoughness: 0.2 })),
    metal: melt(M("#b9c4c4", 0.22, 1)),
  };

  // ---------- Lights ----------
  S.add(new T.HemisphereLight("#ffffff", "#cfd6d8", 1.15));
  const lamp = new T.SpotLight("#fff6ec", 24, 16, 0.62, 0.55, 1.7);
  lamp.position.set(0, 8.2, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 3;
  lamp.shadow.camera.far = 10;
  lamp.shadow.bias = -0.0004;
  lamp.shadow.radius = 5;
  S.add(lamp, lamp.target);
  const rim = [-1, 1].map((s) => {
    const l = new T.PointLight("#ffffff", 5, 18, 1.7);
    l.position.set(s * 7.5, 2.6, -5);
    S.add(l);
    return l;
  });
  const voiceLamp = new T.PointLight(CORAL, 0, 6, 1.8);
  voiceLamp.position.set(0, 1.3, 0);
  S.add(voiceLamp);

  // ---------- Floor: dark stone that mirrors the room softly ----------
  const mirror = new Reflector(new T.CircleGeometry(15, 72), {
    textureWidth: 640,
    textureHeight: 640,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      name: "floor",
      uniforms: { floorC: { value: floor }, wallC: { value: wall }, color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader:
        "uniform mat4 textureMatrix;varying vec4 u;varying vec3 w;void main(){u=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 floorC,wallC;varying vec4 u;varying vec3 w;
        void main(){vec2 p=u.xy/u.w;vec3 c=vec3(0.);float s=0.;
        for(int i=-2;i<=2;i++)for(int j=-3;j<=3;j++){float k=exp(-float(i*i)*.35-float(j*j)*.18);c+=min(texture2D(tDiffuse,p+vec2(float(i)*.0028,float(j)*.0048)).rgb,vec3(1.6))*k;s+=k;}
        c/=s;float r=length(w.xz);vec3 see=normalize(cameraPosition-w);float f=mix(.1,.42,pow(1.-max(see.y,0.),2.5));
        // soft shade under the table and the chairs, and thin joints between the slabs
        float shade=1.-.3*smoothstep(1.5,.1,abs(r-3.25));
        float joint=smoothstep(.994,1.,cos(r*6.283/1.6));
        vec3 base=floorC*shade*(1.-.07*joint);
        gl_FragColor=vec4(mix(mix(base,c,f),wallC,smoothstep(8.,12.,r)),1.);}`,
    },
  });
  mirror.rotation.x = -Math.PI / 2;
  S.add(mirror);

  // ---------- Walls: pale fins with a quiet band of light. The part behind the speaker warms up ----------
  {
    const n = 120;
    const r = 11.2;
    const finMat = M("#eef3f5", 0.8);
    finMat.color = fin;
    const fins = new T.InstancedMesh(new T.BoxGeometry(0.12, 6.6, 0.55), finMat, n);
    const strip = new T.InstancedMesh(
      new T.PlaneGeometry(0.12, 6.5),
      new T.ShaderMaterial({
        uniforms: U,
        side: 2,
        vertexShader: `attribute float a;varying vec2 v;varying float d,g;uniform float who;
          void main(){v=uv;d=abs(mod(a-who+3.14159,6.28318)-3.14159);g=a;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 v;varying float d,g;uniform float hush,split,soft,live,hist[${WAVES}];uniform vec3 mainC,finC,talkC;
          void main(){float here=exp(-d*d*2.2)*soft*(1.-hush);
          float mine=live*hist[int(clamp(d*16.,0.,${WAVES - 1}.))]*exp(-d*.5);
          float band=smoothstep(.0,.42,v.y)*smoothstep(1.,.5,v.y);
          vec3 c=mix(finC*.93,mainC,band*mix(.75,.35,hush));
          c=mix(c,mix(mainC,talkC,.75),band*min(here*.75+mine*.8,.9));
          gl_FragColor=vec4(mix(c,finC*.96,split*.5),1.);}`,
      }),
      n,
    );
    const o = new T.Object3D();
    const a = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const q = (i / n) * Math.PI * 2;
      a[i] = q;
      o.position.set(Math.cos(q) * r, 3.3, Math.sin(q) * r);
      o.rotation.set(0, -q + Math.PI / 2, 0);
      o.updateMatrix();
      fins.setMatrixAt(i, o.matrix);
      o.position.set(Math.cos(q) * (r - 0.285), 3.3, Math.sin(q) * (r - 0.285));
      o.updateMatrix();
      strip.setMatrixAt(i, o.matrix);
    }
    strip.geometry.setAttribute("a", new T.InstancedBufferAttribute(a, 1));
    strip.frustumCulled = fins.frustumCulled = false;
    S.add(fins, strip);
    const backMat = new T.MeshBasicMaterial({ side: 1, fog: false });
    backMat.color = wall;
    mesh(new T.CylinderGeometry(11.7, 11.7, 7, 96, 1, true), backMat, 0, 3.4, 0);
  }

  // ---------- Table: one ring, pale top, teal side, a line of light inside ----------
  {
    const shape = (pts) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), 160);
    // top with soft edges
    const edge = [];
    for (let i = 0; i <= 8; i++) {
      const q = (i / 8) * Math.PI - Math.PI / 2;
      edge.push([3.42 + Math.cos(q) * 0.032, TOP - 0.032 + Math.sin(q) * 0.032]);
    }
    for (let i = 0; i <= 8; i++) {
      const q = (i / 8) * Math.PI + Math.PI / 2;
      edge.push([2.38 + Math.cos(q) * 0.032, TOP - 0.032 + Math.sin(q) * 0.032]);
    }
    const top = mesh(shape(edge), mats.top);
    top.castShadow = top.receiveShadow = true;
    mats.top.side = mats.skirt.side = 2;
    const side = mesh(shape([[2.86, 0.1], [3.02, 0.14], [3.14, TOP - 0.1], [3.12, TOP - 0.06]]), mats.skirt);
    side.receiveShadow = true;
    mesh(shape([[2.5, TOP - 0.06], [2.52, 0.02], [2.56, 0]]), mats.skirt);
    // the line of light in the top, and a softer one under the edge
    const line = (r, w, y, soft) => {
      const g = new T.RingGeometry(r - w, r + w, 220, 1);
      const m = new T.ShaderMaterial({
        uniforms: { ...U, r0: { value: r }, w0: { value: w }, soft: { value: soft } },
        transparent: true,
        depthWrite: false,
        vertexShader: "varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform vec3 mainC,talkC;varying vec2 q;uniform float t,from,who,trip,hush,power,split,r0,w0,soft,hist[${WAVES}];
          float gap(float a,float b){return mod(a-b+3.14159,6.28318)-3.14159;}
          void main(){float a=atan(-q.y,q.x);float e=1.-smoothstep(soft,1.,abs(length(q)-r0)/w0);
          float path=gap(who,from),s=sign(path+.0001),at=gap(a,from)*s;path=abs(path);
          float head=trip*(path+.5)-.1;float tail=smoothstep(head-.75,head,at)*smoothstep(head+.05,head-.05,at)*smoothstep(-.02,.3,at)*(1.-smoothstep(.85,1.,trip));
          float d=abs(gap(a,who));float glow=exp(-d*d*9.)*smoothstep(.6,1.,trip)*.8;
          float on=smoothstep(0.,1.,power*3.-abs(gap(a,1.5708)));
          float warm=clamp(tail*1.3+glow,0.,1.);vec3 c=mix(mainC*.85,talkC*1.15,warm);
          float a1=e*(soft>.1?.95:warm*.45);
          if(split>.001&&q.y>.02+sin(q.x*30.)*.03)a1*=1.-split;
          gl_FragColor=vec4(c,a1);}`,
      });
      const o = mesh(g, m, 0, y, 0);
      o.rotation.x = -Math.PI / 2;
      return o;
    };
    line(2.62, 0.018, TOP + 0.002, 0.6);
    line(2.62, 0.11, TOP + 0.0015, 0);
  }

  // ---------- Chairs ----------
  const seatParts = [];
  {
    const back = rounded(0.58, 0.66, 0.085, 0.04);
    const p = back.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setX(i, x * (1 - (y + 0.33) * 0.16));
      p.setZ(i, p.getZ(i) - x * x * 1.05 + (y + 0.33) * 0.17);
    }
    back.computeVertexNormals();
    back.translate(0, 0.86, 0.3);
    const cushion = rounded(0.56, 0.11, 0.52, 0.05);
    cushion.translate(0, 0.47, 0);
    const arms = [-1, 1].map((s) => {
      const g = new T.TubeGeometry(
        new T.CatmullRomCurve3([
          new T.Vector3(s * 0.27, 0.46, 0.16),
          new T.Vector3(s * 0.34, 0.52, 0.12),
          new T.Vector3(s * 0.345, 0.68, 0.06),
          new T.Vector3(s * 0.33, 0.7, -0.12),
          new T.Vector3(s * 0.3, 0.69, -0.2),
        ]),
        20,
        0.016,
        8,
      );
      return g;
    });
    const stem = new T.CylinderGeometry(0.028, 0.034, 0.36, 16);
    stem.translate(0, 0.24, 0);
    const foot = new T.CylinderGeometry(0.24, 0.27, 0.024, 40);
    foot.translate(0, 0.02, 0);
    const soft = mergeGeometries([back, cushion].map((g) => (g.index ? g.toNonIndexed() : g)));
    const hard = mergeGeometries([...arms, stem, foot].map((g) => (g.index ? g.toNonIndexed() : g)));
    seatParts.push([soft, mats.leather], [hard, mats.metal]);
  }
  const placeAround = (parts, r, y, scale = 1) => {
    const o = new T.Object3D();
    return parts.map(([g, m]) => {
      const q = new T.InstancedMesh(g, m, N);
      for (let i = 0; i < N; i++) {
        const a = angleOf(i);
        o.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        o.rotation.set(0, Math.PI / 2 - a, 0);
        o.scale.setScalar(scale);
        o.updateMatrix();
        q.setMatrixAt(i, o.matrix);
      }
      q.castShadow = q.receiveShadow = true;
      q.frustumCulled = false;
      S.add(q);
      return q;
    });
  };
  placeAround(seatParts, 3.86, 0);

  // ---------- Microphone units ----------
  const UNIT = 1.55; // a little larger than life, so they read from across the room
  const faceOf = (title) => {
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 512;
    const k = c.getContext("2d");
    k.fillStyle = "#070c0e";
    k.fillRect(0, 0, 768, 512);
    // loudspeaker holes
    k.fillStyle = "#1c2729";
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 15; x++) {
        k.beginPath();
        k.arc(60 + x * 19 + (y % 2) * 9.5, 60 + y * 18, 5, 0, 7);
        k.fill();
      }
    // screen
    k.fillStyle = "#06343a";
    k.beginPath();
    k.roundRect(392, 44, 330, 178, 14);
    k.fill();
    k.fillStyle = "#f0eee9";
    k.font = '800 50px "Big Shoulders", sans-serif';
    k.fillText(title, 416, 104);
    k.fillStyle = "#7fe0dc";
    for (let i = 0; i < 24; i++) {
      const h = 10 + 46 * Math.abs(Math.sin(i * 0.8) * Math.sin(i * 0.31 + 0.6));
      k.fillRect(418 + i * 11.6, 170 - h / 2, 6, h);
    }
    return [c, k];
  };
  const unit = (() => {
    const [c, k] = faceOf("SPEAK");
    // buttons
    const button = (x, w, color, label) => {
      k.strokeStyle = color;
      k.lineWidth = 7;
      k.fillStyle = color + "33";
      k.beginPath();
      k.roundRect(x, 318, w, 118, 30);
      k.fill();
      k.stroke();
      k.fillStyle = "#f0eee9";
      k.font = "600 34px Figtree, sans-serif";
      k.textAlign = "center";
      k.fillText(label, x + w / 2, 389);
    };
    button(56, 300, "#ff6a4a", "Speak");
    button(404, 150, "#5fe6dc", "−");
    button(572, 150, "#5fe6dc", "+");
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    const w = 0.25;
    // a wedge, low towards the delegate
    const s = new T.Shape();
    s.moveTo(-0.085, 0.004);
    s.lineTo(0.085, 0.004);
    s.lineTo(0.092, 0.018);
    s.lineTo(-0.085, 0.056);
    const body = new T.ExtrudeGeometry(s, { depth: w, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3 });
    body.translate(0, 0, -w / 2);
    body.rotateY(-Math.PI / 2);
    const face = new T.PlaneGeometry(w - 0.012, 0.168);
    face.rotateX(-Math.PI / 2 + Math.atan(0.038 / 0.177));
    face.translate(0, 0.0445, 0.0025);
    const bend = new T.CatmullRomCurve3(
      [
        [0, 0.05, -0.066],
        [0, 0.15, -0.078],
        [0, 0.25, -0.066],
        [0, 0.325, -0.03],
        [0, 0.36, 0.014],
      ].map((p) => new T.Vector3(...p)),
    );
    const neck = new T.TubeGeometry(bend, 40, 0.0052, 10);
    const collar = new T.CylinderGeometry(0.011, 0.014, 0.022, 20);
    collar.translate(0, 0.062, -0.067);
    const tilt = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(0, 0.5, 0.86).normalize());
    const atHead = (g, along) => {
      g.translate(0, along, 0);
      g.applyQuaternion(tilt);
      g.translate(0, 0.36, 0.014);
      return g;
    };
    const head = atHead(new T.CapsuleGeometry(0.0135, 0.036, 8, 20), 0.042);
    const ring = atHead(new T.CylinderGeometry(0.0142, 0.0142, 0.011, 24, 1), 0.006);
    const glow = new T.PlaneGeometry(0.098, 0.039);
    glow.rotateX(-Math.PI / 2 + Math.atan(0.038 / 0.177));
    glow.translate(-0.051, 0.0336, 0.0503);
    return { body, face, neck: mergeGeometries([neck.toNonIndexed(), collar.toNonIndexed()]), head, ring, glow, map };
  })();
  // a fine mesh on the microphone head
  const grille = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const k = c.getContext("2d");
    k.fillStyle = "#fff";
    k.fillRect(0, 0, 64, 64);
    k.fillStyle = "#000";
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        k.beginPath();
        k.arc(x * 8 + 4 + (y % 2) * 4, y * 8 + 4, 2.6, 0, 7);
        k.fill();
      }
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(4, 4);
    return t;
  })();
  const faceMat = melt(
    M("#ffffff", 0.3, 0, { map: unit.map, emissive: "#ffffff", emissiveMap: unit.map, emissiveIntensity: 0.55, clearcoat: 1, clearcoatRoughness: 0.06 }),
  );
  const headMat = melt(M("#20282a", 0.42, 0.9, { bumpMap: grille, bumpScale: 2, map: grille }));
  const lit = () => new T.MeshBasicMaterial({ color: "#ffffff" });
  const ringMat = melt(lit());
  const glowMat = new T.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false });
  const [, , , , rings, glows] = placeAround(
    [
      [unit.body, mats.black],
      [unit.face, faceMat],
      [unit.neck, mats.black],
      [unit.head, headMat],
      [unit.ring, ringMat],
      [unit.glow, glowMat],
    ],
    SEAT,
    TOP,
    UNIT,
  );
  glows.castShadow = rings.castShadow = false;
  const level = new Float32Array(N); // how brightly each microphone is lit
  const dark = new T.Color("#5b6a70");
  const paintRings = () => {
    const c = new T.Color();
    for (let i = 0; i < N; i++) {
      c.copy(dark).multiplyScalar(1 - U.hush.value * 0.85);
      c.lerp(CORAL, Math.min(1, level[i])).multiplyScalar(1 + level[i] * 0.9);
      rings.setColorAt(i, c);
      c.setRGB(0, 0, 0).lerp(CORAL, Math.min(1, level[i] * 0.9));
      glows.setColorAt(i, c);
    }
    rings.instanceColor.needsUpdate = glows.instanceColor.needsUpdate = true;
  };
  paintRings();
  const headAt = (i, out = new T.Vector3()) => {
    const a = angleOf(i);
    const r = SEAT + 0.05 * UNIT;
    out.set(Math.cos(a) * r, TOP + 0.385 * UNIT, Math.sin(a) * r);
    if (i === 1) {
      const q = Math.PI / 2 - a;
      const { x, y } = U.bend.value;
      out.x += (x * Math.cos(q) + y * Math.sin(q)) * UNIT;
      out.z += (-x * Math.sin(q) + y * Math.cos(q)) * UNIT;
    }
    return out;
  };
  // the voice leaving the microphone that is on
  const puffs = Array.from({ length: 4 }, () => {
    const m = new T.MeshBasicMaterial({ color: CORAL, transparent: true, opacity: 0, depthWrite: false, side: 2 });
    return mesh(new T.RingGeometry(0.985, 1, 72), m);
  });

  const shocks = [0, 0.9].map((late) => {
    const m = new T.ShaderMaterial({
      uniforms: { o: { value: 0 } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: "varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;uniform float o;void main(){float r=length(q);float a=smoothstep(.55,.985,r)*smoothstep(1.,.985,r);gl_FragColor=vec4(vec3(1.,.16,.06),a*a*o);}",
    });
    const a = angleOf(0);
    const ring = mesh(new T.CircleGeometry(1, 128), m, Math.cos(a) * SEAT, TOP + 0.03, Math.sin(a) * SEAT);
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    ring.userData.late = late;
    return ring;
  });

  // ---------- The still middle: fine raked rings, like a stone garden. They never rise and fall.
  // A voice is one soft ring of colour that spreads outward; the visitor's own voice draws every ring ----------
  mesh(
    (() => {
      const g = new T.CircleGeometry(2.42, 128);
      g.rotateX(-Math.PI / 2);
      return g;
    })(),
    new T.ShaderMaterial({
      uniforms: U,
      vertexShader: "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 w;uniform float t,who,hush,soft,live,hist[${WAVES}];uniform vec3 mainC,floorC,talkC;
        void main(){float r=length(w.xz);vec2 dir=w.xz/max(r,1e-4);
        float q=r*13.,px=fwidth(q);float flat_=clamp(px*1.3,0.,1.);
        float slope=cos(q*6.2832)*(1.-flat_)*smoothstep(.08,.2,r);
        float light=dot(dir,normalize(vec2(-.55,-.85)))*slope; // one side of each ring catches the light
        vec3 c=floorC*(.97+.085*light);
        c*=1.-.12*smoothstep(.55,1.,.5-.5*sin(q*6.2832))*(1.-flat_);
        float d=mod(atan(w.z,w.x)-who+3.14159,6.28318)-3.14159;
        float ring=fract(t*.16)*3.1-.3;float pulse=exp(-pow(abs(r-ring)/.34,2.))*smoothstep(2.9,1.6,ring)*soft*(1.-live);
        float i=r/2.42*40.;int k=int(floor(i));float own=live*mix(hist[k],hist[k+1],fract(i));
        c=mix(c,mainC,clamp(.16+pulse*.75,0.,1.)*(1.-.6*hush));
        c=mix(c,mix(mainC,talkC,.8),clamp(own,0.,1.)*.85);
        c*=1.-.2*smoothstep(2.05,2.42,r);
        gl_FragColor=vec4(c,1.);}`,
    }),
    0,
    0.5,
    0,
  );

  // ---------- The ring screen above the table ----------
  const halo = new T.Group();
  S.add(halo);
  const board = document.createElement("canvas");
  board.width = 1536;
  board.height = 160;
  const pen = board.getContext("2d");
  const boardMap = new T.CanvasTexture(board);
  boardMap.colorSpace = T.SRGBColorSpace;
  boardMap.anisotropy = 4;
  {
    mesh(
      new T.CylinderGeometry(2.5, 2.5, 0.72, 128, 1, true),
      new T.ShaderMaterial({
        uniforms: { map: { value: boardMap }, power: U.power },
        side: 2,
        vertexShader: V,
        fragmentShader:
          "uniform sampler2D map;uniform float power;varying vec2 v;void main(){float u=gl_FrontFacing?v.x:1.-v.x;vec3 c=texture2D(map,vec2(fract(u*3.+.54),v.y)).rgb;vec2 q=v*vec2(1570.,72.);vec2 w=fwidth(q);float d=max(abs(fract(q.x)-.5),abs(fract(q.y)-.5));float g=mix(smoothstep(.5,.32,d)*1.3,1.,clamp(max(w.x,w.y)*1.5,0.,1.));gl_FragColor=vec4(c*g*(gl_FrontFacing?1.:.8)*step(.35,power),1.);}",
      }),
      0,
      0,
      0,
      halo,
    );
    const frame = M("#e8ebea", 0.4, 0.2);
    for (const y of [-0.38, 0.38]) {
      const o = mesh(new T.TorusGeometry(2.5, 0.035, 10, 128), frame, 0, y, 0, halo);
      o.rotation.x = Math.PI / 2;
    }
    const light = mesh(
      new T.TorusGeometry(2.5, 0.012, 8, 160),
      new T.MeshBasicMaterial({ color: CLOUD.clone().multiplyScalar(1.1) }),
      0,
      -0.42,
      0,
      halo,
    );
    light.rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      mesh(new T.CylinderGeometry(0.006, 0.006, 4, 6), frame, Math.cos(a) * 2.5, 2.4, Math.sin(a) * 2.5, halo);
    }
    // two thin rings of light higher up
    for (const [r, y, t] of [[3.7, 1.25, 0.05], [5, 1.8, -0.04]]) {
      const o = mesh(
        new T.TorusGeometry(r, 0.016, 8, 200),
        new T.MeshBasicMaterial({ color: new T.Color("#ffffff").multiplyScalar(1.05) }),
        0,
        y,
        0,
        halo,
      );
      o.rotation.x = Math.PI / 2 + t;
    }
  }
  let written = "";
  const writeBoard = (title) => {
    const key = title + deep.getHex();
    if (key === written) return;
    written = key;
    pen.fillStyle = "#" + deep.getHexString();
    pen.fillRect(0, 0, 1536, 160);
    pen.font = '800 76px "Big Shoulders", "Arial Narrow", sans-serif';
    pen.textBaseline = "middle";
    const left = (1536 - pen.measureText(title).width - 50) / 2;
    pen.fillStyle = "#ff7a59";
    pen.beginPath();
    pen.arc(left + 14, 80, 14, 0, 7);
    pen.fill();
    pen.fillStyle = "#ffffff";
    pen.fillText(title, left + 50, 84);
    boardMap.needsUpdate = true;
  };
  document.fonts?.ready.then(() => (written = ""));

  // ---------- The camera that follows the speaker ----------
  const eye = new T.Group(); // the part that turns left and right
  const ball = new T.Group(); // the part that tilts
  const EYE = new T.Vector3(-4.1, 2.35, -3.5);
  {
    const white = M("#e9e7e1", 0.28, 0, { specularIntensity: 0.35 });
    const shell = M("#0b1214", 0.3, 0.4, { clearcoat: 1, clearcoatRoughness: 0.08 });
    const baseLight = new T.MeshBasicMaterial();
    baseLight.color = main;
    const post = new T.Group();
    post.position.copy(EYE);
    S.add(post);
    mesh(new T.CylinderGeometry(0.035, 0.035, 2, 20), shell, 0, -1.28, 0, post);
    mesh(new T.CylinderGeometry(0.34, 0.38, 0.03, 48), shell, 0, -2.32, 0, post);
    mesh(new T.CylinderGeometry(0.19, 0.22, 0.13, 64), white, 0, -0.27, 0, post);
    mesh(new T.CylinderGeometry(0.205, 0.205, 0.012, 64), baseLight, 0, -0.2, 0, post);
    post.add(eye);
    for (const s of [-1, 1]) {
      const arm = mesh(rounded(0.065, 0.36, 0.2, 0.03), white, s * 0.215, -0.03, 0, eye);
      arm.rotation.z = s * 0.03;
      const cap = mesh(new T.CylinderGeometry(0.06, 0.06, 0.02, 32), shell, s * 0.252, 0.03, 0, eye);
      cap.rotation.z = Math.PI / 2;
    }
    mesh(new T.CylinderGeometry(0.16, 0.18, 0.05, 48), shell, 0, -0.19, 0, eye);
    eye.add(ball);
    ball.position.y = 0.03;
    mesh(rounded(0.35, 0.3, 0.36, 0.12), white, 0, 0, 0, ball);
    const tube = (r0, r1, d, z, m) => {
      const o = mesh(new T.CylinderGeometry(r0, r1, d, 64), m, 0, 0, z, ball);
      o.rotation.x = Math.PI / 2;
      return o;
    };
    tube(0.128, 0.138, 0.08, 0.19, shell);
    tube(0.108, 0.108, 0.03, 0.222, mats.metal);
    const rim_ = mesh(new T.TorusGeometry(0.118, 0.008, 12, 64), shell, 0, 0, 0.235, ball);
    rim_.castShadow = false;
    // glass: dark, with coloured coatings that catch the light
    const iris = mesh(
      new T.CircleGeometry(0.105, 64),
      new T.ShaderMaterial({
        uniforms: U,
        vertexShader: "varying vec2 v;varying vec3 e;void main(){v=uv*2.-1.;vec4 m=modelViewMatrix*vec4(position,1.);e=normalize(-m.xyz)*mat3(modelViewMatrix);gl_Position=projectionMatrix*m;}",
        fragmentShader: `varying vec2 v;varying vec3 e;uniform float t,hist[${WAVES}];
          void main(){vec2 p=v;vec3 c=vec3(.002,.006,.008);
          for(int i=0;i<6;i++){float f=float(i);vec2 o=e.xy*(.1+.11*f);float r=.95-.13*f;float d=length(p+o);
          c+=mix(vec3(.05,.28,.3),vec3(.36,.1,.34),fract(f*.37))*smoothstep(.03,0.,abs(d-r))*.5;
          c+=mix(vec3(.02,.2,.24),vec3(.2,.05,.22),f/6.)*smoothstep(r,r*.3,d)*.1;}
          vec2 o=e.xy*.55;float a=atan(p.y+o.y,p.x+o.x),d=length(p+o);c*=smoothstep(.1,.2,d-.03*cos(a*7.)-.05);
          c+=vec3(1.,.96,.9)*smoothstep(.2,.02,length((p-vec2(-.34,.4)+e.xy*.3)*vec2(1.,1.9)))*1.3;
          c+=vec3(.4,.95,.95)*smoothstep(.1,.0,length(p-vec2(.38,-.36)+e.xy*.5))*.8;
          gl_FragColor=vec4(c,1.);}`,
      }),
      0,
      0,
      0.2385,
      ball,
    );
    iris.castShadow = false;
    mesh(
      new T.SphereGeometry(0.2, 48, 24, 0, Math.PI * 2, 0, 0.57),
      M("#ffffff", 0.03, 0, { transparent: true, opacity: 0.16, clearcoat: 1, envMapIntensity: 0.5, depthWrite: false }),
      0,
      0,
      0.078,
      ball,
    ).rotation.x = Math.PI / 2;
    const led = mesh(new T.SphereGeometry(0.011, 16, 12), new T.MeshBasicMaterial({ color: CORAL.clone().multiplyScalar(3) }), 0.115, 0.105, 0.155, ball);
    led.castShadow = false;
  }
  const look = mesh(
    (() => {
      const g = new T.CylinderGeometry(0.09, 1, 1, 64, 1, true);
      g.translate(0, -0.5, 0);
      g.rotateX(-Math.PI / 2);
      return g;
    })(),
    new T.ShaderMaterial({
      uniforms: { o: { value: 0 }, mainC: U.mainC },
      transparent: true,
      depthWrite: false,
      side: 2,
      vertexShader: "varying vec2 v;varying float f;void main(){v=uv;vec4 m=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);f=abs(dot(n,normalize(-m.xyz)));gl_Position=projectionMatrix*m;}",
      fragmentShader: "varying vec2 v;varying float f;uniform float o;uniform vec3 mainC;void main(){float a=pow(max(v.y,0.),1.5)*pow(max(f,1e-4),1.6);gl_FragColor=vec4(mainC,a*o);}",
    }),
  );

  // ---------- The other city: people and half a table made of light ----------
  const far = [5, 6, 7, 8, 9].filter((i) => Math.sin(angleOf(i)) < -0.05);
  const people = (() => {
    const at = [];
    const extra = [];
    const put = (x, y, z, kind, seat) => {
      at.push(x, y, z);
      extra.push(Math.random(), kind, seat);
    };
    const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
    for (const i of far) {
      const a = angleOf(i);
      const ox = Math.cos(a) * 3.78;
      const oz = Math.sin(a) * 3.78;
      const turn = Math.PI / 2 - a + Math.PI; // facing the middle
      const big = 1.3 + ((i * 7) % 5) * 0.02;
      const person = (x, y, z, kind = 0) => {
        x *= big;
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        put(ox + x * c + z * s, y * big + 0.02, oz - x * s + z * c, kind, a);
      };
      const onBall = (cx, cy, cz, rx, ry, rz, n, kind) => {
        for (let k = 0; k < n; k++) {
          const u = Math.random() * 2 - 1;
          const p = Math.random() * Math.PI * 2;
          const w = Math.sqrt(1 - u * u);
          person(cx + rx * w * Math.cos(p), cy + ry * u, cz + rz * w * Math.sin(p), kind);
        }
      };
      // head, hair, neck
      onBall(0, 1.335, 0.02, 0.082, 0.115, 0.098, 1700, 1);
      for (let k = 0; k < 800; k++) {
        const p = Math.random() * Math.PI * 2;
        const u = Math.random();
        const w = Math.sqrt(1 - u * u);
        const z = w * Math.sin(p) * 0.108;
        if (z > 0.05 && u < 0.55) continue;
        person(w * Math.cos(p) * 0.092, 1.35 + u * 0.115, z + 0.008, 2);
      }
      for (let k = 0; k < 160; k++) {
        const p = Math.random() * Math.PI * 2;
        person(Math.cos(p) * 0.05, 1.15 + Math.random() * 0.09, Math.sin(p) * 0.05, 0);
      }
      // shoulders and chest: rings that widen, then narrow to the waist
      for (let k = 0; k < 4200; k++) {
        const y = 0.52 + Math.random() * 0.66;
        const q = (y - 0.52) / 0.66;
        const wide = q > 0.78 ? 0.05 + 0.178 * Math.sqrt(Math.max(0, 1 - ((q - 0.78) / 0.23) ** 2)) : 0.16 + 0.087 * q;
        const p = Math.random() * Math.PI * 2;
        const c = Math.cos(p);
        const s = Math.sin(p);
        const e = 0.72;
        person(Math.sign(c) * Math.abs(c) ** e * wide, y, Math.sign(s) * Math.abs(s) ** e * (0.1 + 0.025 * Math.sin(q * 3)), 0);
      }
      // arms resting on the table
      for (const side of [-1, 1]) {
        const arm = new T.CatmullRomCurve3([
          new T.Vector3(side * 0.235, 1.1, 0),
          new T.Vector3(side * 0.3, 0.9, 0.06),
          new T.Vector3(side * 0.29, 0.79, 0.26),
          new T.Vector3(side * 0.13, 0.8, 0.5),
        ]);
        const p = new T.Vector3();
        for (let k = 0; k < 620; k++) {
          const u = Math.random();
          arm.getPoint(u, p);
          const q = Math.random() * Math.PI * 2;
          const r = 0.05 - u * 0.018;
          person(p.x + Math.cos(q) * r, p.y + Math.sin(q) * r, p.z + Math.cos(q) * 0.02, 0);
        }
      }
      // the microphone in front of each person
      for (let k = 0; k < 260; k++) {
        const u = Math.random();
        const r = SEAT - 0.04;
        const jitter = gauss() * 0.008;
        put(Math.cos(a) * (r + jitter + Math.max(0, u - 0.7) * 0.2), TOP + u * 0.58, Math.sin(a) * (r + jitter + Math.max(0, u - 0.7) * 0.2), u > 0.9 ? 3 : 0, a);
      }
    }
    // the far half of the table, drawn as contour lines
    for (let k = 0; k < 22000; k++) {
      const a = Math.PI + Math.random() * Math.PI;
      const pick = Math.random();
      const r = pick < 0.72 ? 2.37 + Math.floor(Math.random() * 15) * 0.0765 : pick < 0.86 ? 3.45 : 2.36;
      const y = pick < 0.72 ? TOP : TOP - Math.random() * 0.07;
      put(Math.cos(a) * r, y, Math.sin(a) * r, 4, a);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("e", new T.Float32BufferAttribute(extra, 3));
    const m = new T.ShaderMaterial({
      uniforms: {
        ...U,
        size: { value: 1 },
        ro: { value: new T.Vector3() },
        rd: { value: new T.Vector3(0, 0, -1) },
        hov: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform vec3 mainC,deepC,talkC;attribute vec3 e;uniform float t,split,who,size,hov,soft;uniform vec3 ro,rd;varying vec4 c;
        void main(){vec3 p=position;float r=e.x;float in_=smoothstep(0.,1.,clamp(split*1.9-r*.9,0.,1.));
        vec3 dir=normalize(vec3(sin(r*91.),.6+cos(r*57.)*.5,cos(r*73.)));
        p+=dir*(1.-in_)*(1.5+r*2.5);p.y+=(1.-in_)*1.2;
        float d=abs(mod(e.z-who+3.14159,6.28318)-3.14159);float says=smoothstep(.3,.1,d)*soft;
        p+=.0045*vec3(sin(t*2.+r*60.),sin(t*1.7+r*80.),cos(t*1.9+r*70.));
        vec3 w=p-ro;w-=rd*dot(w,rd);float m=length(w)+1e-4;float push=exp(-m*m*14.)*hov;p+=w/m*push*.34+dir*push*.12;
        vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;
        vec3 k=mix(deepC,mainC,e.y==1.?.45*r:e.y==2.?0.:.75*r);
        if(e.y==4.)k=mix(mainC,deepC,.25);if(e.y==3.)k=mix(deepC,talkC,smoothstep(.3,.1,d));
        k=mix(k,talkC,says*.75*step(e.y,2.5));c=vec4(k,in_*(e.y==4.?.8:.9));
        gl_PointSize=size*(e.y==4.?.018:.0165)*(.7+.6*r)/-q.z;}`,
      fragmentShader: "varying vec4 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,.3,d));}",
    });
    const o = new T.Points(g, m);
    o.frustumCulled = false;
    o.visible = false;
    S.add(o);
    return o;
  })();

  // ---------- Camera story: one line for each screen. Text is on the side away from sx ----------
  const seatNear = angleOf(1);
  const K = [
    { x: 0, y: 3.5, z: 9.3, a: 0, b: 1.55, c: 0, sx: -0.17, sy: 0, h: 0, eye: 0, split: 0, fov: 1 },
    {
      x: Math.cos(seatNear) * 4.15 + 0.55,
      y: 1.55,
      z: Math.sin(seatNear) * 4.15 + 0.12,
      a: Math.cos(seatNear) * 2.72,
      b: 1.08,
      c: Math.sin(seatNear) * 2.72,
      sx: -0.2,
      sy: 0,
     
      h: 0,
      eye: 0,
      split: 0,
      fov: 1,
    },
    { x: 0, y: 11.2, z: 2.4, a: 0, b: 0, c: 0.15, sx: 0.225, sy: 0, h: 1, eye: 0, split: 0, fov: 1 },
    { x: -3.2, y: 2.47, z: -2.68, a: -4.1, b: 2.3, c: -3.5, sx: -0.2, sy: 0, h: 0, eye: 1, split: 0, fov: 1 },
    { x: 0.25, y: 2.25, z: 3.75, a: 0, b: 1.12, c: -2.6, sx: 0.2, sy: 0, h: 0.35, eye: 0, split: 1, fov: 1 },
  ];
  const s = { ...K[1] };
  let step = 1;
  let move;

  // ---------- Who is speaking ----------
  let talker = 1;
  let since = 0;
  let order = 0;
  let level_ = 0; // the voice right now, 0 to 1
  let priority = 0;
  let live; // the visitor's own voice, when they allow it
  const say = (i) => {
    if (i === talker) return;
    U.from.value = angleOf(talker);
    U.who.value = angleOf(i);
    U.trip.value = 0;
    talker = i;
    since = 0;
  };
  const turns = [[3, 11, 6, 1, 9, 13, 5], [1], [2, 9, 12, 5, 10, 4], [3, 12, 1, 10], [6, 0, 8, 1, 7, 13]];
  const nameOf = (i) => (i === 0 ? "Chairman" : "Delegate " + i);

  // ---------- Mouse and touch ----------
  const ray = new T.Raycaster();
  const mouse = new T.Vector2(9, 9);
  const table = new T.Plane(new T.Vector3(0, 1, 0), -TOP);
  const hit = new T.Vector3();
  const aim = new T.Vector3(0, 1, 2);
  const tmp = new T.Vector3();
  const tmp2 = new T.Vector3();
  let inside = false;
  let until = 0;
  let mx = 0;
  let my = 0;
  let cx = 0;
  let cy = 0;
  let px = 0;
  let py = 0;
  let over = "";
  let told = "";
  let tipOff = 0;
  const words = {
    seat: "Click to give this seat the floor",
    mic: "Click to speak",
    chair: "Click for chairman priority",
    eye: "It follows you",
    people: "Touch the other city",
  };
  const point = (event) => {
    const box = canvas.getBoundingClientRect();
    px = event.clientX;
    py = event.clientY;
    mouse.set(((px - box.left) / box.width) * 2 - 1, 1 - ((py - box.top) / box.height) * 2);
    mx = mouse.x / 2;
    my = -mouse.y / 2;
    inside = !event.target.closest("a, button, header");
    until = event.pointerType === "mouse" ? Infinity : performance.now() + 3500;
  };
  section.addEventListener("pointermove", (e) => e.pointerType === "mouse" && point(e), { passive: true });
  section.addEventListener("pointerdown", point, { passive: true });
  section.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && (inside = false));
  const seatAt = () => {
    ray.setFromCamera(mouse, C);
    if (!ray.ray.intersectPlane(table, hit)) return -1;
    const r = Math.hypot(hit.x, hit.z);
    if (r < 2.2 || r > 4.6) return -1;
    const a = Math.atan2(hit.z, hit.x) - Math.PI / 2;
    return ((Math.round((a / (Math.PI * 2)) * N) % N) + N) % N;
  };
  const press = () => {
    priority = 4.2;
    U.shock.value = 0;
    say(0);
    section.dispatchEvent(new CustomEvent("room:priority"));
  };
  section.addEventListener("click", (event) => {
    if (event.target.closest("a, button, header")) return;
    if (step === 2) return press();
    if (step === 1) return say(talker === 1 ? 2 : 1);
    const i = seatAt();
    if (i >= 0 && priority <= 0) {
      since = 0;
      say(i);
    }
  });

  // ---------- Drawing ----------
  const comp = new EffectComposer(R, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }));
  const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.1, 0.4, 1.05);
  comp.addPass(new RenderPass(S, C));
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  let W = 0;
  let H = 0;
  let sharp = 1;
  const setSharp = () => {
    const d = Math.min(devicePixelRatio, W < 760 ? 1.5 : 1.6) * sharp;
    R.setPixelRatio(d);
    R.setSize(W, H, false);
    comp.setPixelRatio(d);
    comp.setSize(W, H);
    people.material.uniforms.size.value = Math.min(H, W * 1.25) * d;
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
  let dirty = true;
  addEventListener("resize", size);

  const towards = (v, to, speed, dt) => v + (to - v) * (1 - Math.exp(-dt * speed));
  let histClock = 0;
  let react = 0;

  const think = (dt) => {
    U.t.value += dt;
    const t = U.t.value;
    since += dt;
    const live_ = inside && performance.now() < until;
    over = "";
    if (live_ && !move?.isActive()) {
      const i = seatAt();
      if (step === 0 && i >= 0) over = "seat";
      if (step === 1) over = "mic";
      if (step === 2) over = "chair";
      if (step === 3) over = "eye";
      if (step === 4) over = ray.ray.direction.y > -0.5 ? "people" : "";
      if (step === 0 && i >= 0 && i !== talker && since > 0.25) say(i);
      if (step === 2 && i >= 0 && priority <= 0 && i !== talker && since > 0.25) say(i);
    }
    // the chairman's press
    if (priority > 0) {
      priority -= dt;
      if (priority <= 0) section.dispatchEvent(new CustomEvent("room:open"));
    } else if (!over.match(/seat|mic|chair/) && since > (step === 1 ? 1e9 : 6)) {
      order += 1;
      const list = turns[step];
      say(list[order % list.length]);
    }
    U.hush.value = towards(U.hush.value, priority > 0 ? 1 : 0, priority > 0 ? 7 : 2.5, dt);
    U.shock.value += dt * 6;
    for (const ring of shocks) {
      const far = U.shock.value - ring.userData.late;
      ring.visible = far > 0 && far < 11;
      if (ring.visible) ring.scale.setScalar(far);
      ring.material.uniforms.o.value = 0.8 * (1 - far / 11);
    }
    U.trip.value = Math.min(1, U.trip.value + dt * 0.9);
    if (U.power.value < 1) U.power.value = Math.min(1, U.power.value + dt * 0.55);

    // the voice: syllables and short pauses, or the visitor's real voice
    let v = 0;
    if (live) v = live();
    else {
      v = U.trip.value > 0.55 ? 0.6 + 0.15 * Math.sin(t * 1.3) : 0.1;
    }
    level_ = towards(level_, Math.min(1.1, v), live ? (v > level_ ? 16 : 6) : 2.5, dt);
    U.soft.value = towards(U.soft.value, U.trip.value > 0.6 && priority <= 0 ? 1 : 0, 1.8, dt);
    U.live.value = towards(U.live.value, live ? 1 : 0, 3, dt);
    histClock += dt;
    while (histClock > 1 / 45) {
      histClock -= 1 / 45;
      U.hist.value.copyWithin(1, 0);
      U.hist.value[0] = level_;
    }

    // the near microphone leans towards the mouse and nods with the voice
    const lean = step === 1 && live_ ? 1 : 0;
    const nod = talker === 1 ? level_ * 0.012 * Math.sin(t * 9) : 0;
    U.bend.value.x = towards(U.bend.value.x, lean * (mouse.x - 0.35) * 0.11, 6, dt);
    U.bend.value.y = towards(U.bend.value.y, -lean * (mouse.y + 0.1) * 0.05 + nod, 6, dt);

    // microphones
    for (let i = 0; i < N; i++) {
      const on = i === talker && U.trip.value > 0.5 ? 0.75 + level_ * 0.5 : 0;
      level[i] = towards(level[i], on, on ? 10 : 6, dt);
    }
    paintRings();
    headAt(talker, tmp);
    voiceLamp.position.set(tmp.x * 0.97, tmp.y + 0.05, tmp.z * 0.97);
    voiceLamp.intensity = towards(voiceLamp.intensity, (U.trip.value > 0.5 ? 1 : 0) * (0.5 + level_ * 0.6), 5, dt);
    puffs.forEach((o, i) => {
      const f = (t * 0.55 + i / 4) % 1;
      const a = angleOf(talker);
      o.position.set(tmp.x + Math.cos(a) * 0.05, tmp.y + 0.03, tmp.z + Math.sin(a) * 0.05);
      tmp2.set(Math.cos(a), 0.55, Math.sin(a)).add(o.position);
      o.lookAt(tmp2);
      o.scale.setScalar(0.03 + f * (step === 2 ? 0.75 : 0.3));
      o.material.opacity = Math.sin(f * Math.PI) * (0.15 + level_ * 0.6) * (U.trip.value > 0.6 ? 1 : 0);
      o.visible = s.split < 0.5 || Math.sin(a) > -0.05;
    });

    // the camera on its stand looks at the speaker, or at the mouse
    if (step === 3 && over === "eye") {
      ray.ray.at(0.5, tmp2);
      aim.lerp(tmp2, 1 - Math.exp(-dt * 9));
    } else {
      // on its own screen it looks past the visitor now and then
      if (s.eye > 0.5) tmp2.set(s.x + Math.sin(t * 0.55) * 0.9, s.y - 0.1 + Math.sin(t * 0.8) * 0.2, s.z + Math.cos(t * 0.4) * 0.5);
      else tmp2.copy(tmp);
      aim.lerp(tmp2, still ? 1 : 1 - Math.exp(-dt * 3));
    }
    tmp2.copy(aim).sub(EYE);
    eye.rotation.y = Math.atan2(tmp2.x, tmp2.z);
    ball.rotation.x = -Math.atan2(tmp2.y - 0.03, Math.hypot(tmp2.x, tmp2.z));
    const showBeam = 1 - s.eye;
    look.visible = showBeam > 0.02 && step === 0;
    if (look.visible) {
      const d = tmp2.length();
      look.position.copy(EYE);
      look.position.y += 0.03;
      look.lookAt(aim);
      look.rotateY(Math.PI);
      look.scale.set(0.42, 0.42, d);
      look.material.uniforms.o.value = towards(look.material.uniforms.o.value, 0.75, 3, dt);
    }

    // the ring screen
    halo.position.y = 3.75 + s.h * 16 + (still ? 0 : Math.sin(t * 0.5) * 0.02);
    if (s.h < 0.9) {
      const title =
        priority > 0 ? "CHAIRMAN HAS THE FLOOR" : step === 4 && K[4].split ? "TWO CITIES, ONE TABLE" : (nameOf(talker) + " is speaking").toUpperCase();
      writeBoard(title);
    }

    // the other city
    U.split.value = s.split;
    react = towards(react, over === "people" ? 1 : 0, 6, dt);
    people.visible = U.split.value > 0.002;
    if (people.visible) {
      const u = people.material.uniforms;
      u.hov.value = react;
      if (live_) {
        ray.setFromCamera(mouse, C);
        u.ro.value.lerp(ray.ray.origin, 1 - Math.exp(-dt * 14));
        u.rd.value.lerp(ray.ray.direction, 1 - Math.exp(-dt * 14)).normalize();
      }
    }

    // the label beside the mouse
    if (over !== told) {
      told = over;
      tipOff = performance.now() + 2200;
      if (words[over]) tip.textContent = words[over];
      document.body.style.cursor = over && over !== "eye" && over !== "people" ? "pointer" : "";
    }
    const telling = !!words[over] && performance.now() < tipOff && !still;
    if (telling || tip.dataset.room) {
      tip.classList.toggle("on", telling);
      tip.dataset.room = telling ? "1" : "";
      if (telling) {
        const w = tip.offsetWidth;
        tip.style.transform = `translate(${Math.min(innerWidth - w - 8, px + 18)}px, ${Math.max(8, py - 40)}px)`;
      }
    }
  };

  const draw = (dt) => {
    const tall = W / H < 0.8;
    cx = towards(cx, mx, 3, dt || 1);
    cy = towards(cy, my, 3, dt || 1);
    const t = U.t.value;
    const drift = still ? 0 : 1;
    const near = s.eye > 0.5 || step === 1 ? 0.28 : 1;
    const a = (Math.sin(t * 0.16) * 0.09 * drift + cx * 0.22) * near;
    // small orbit around what the camera looks at
    const dx = s.x - s.a;
    const dz = s.z - s.c;
    C.position.set(s.a + dx * Math.cos(a) + dz * Math.sin(a), s.y - cy * 0.7 * near, s.c - dx * Math.sin(a) + dz * Math.cos(a));
    const back = tall ? [1.02, 0.86, 1, 1.05, 1.12][step] : W / H < 1.35 ? 1.18 : 1;
    zoom = towards(zoom, back, 3, dt || 1);
    tmp.set(s.a, s.b, s.c);
    C.position.sub(tmp).multiplyScalar(zoom).add(tmp);
    // never behind the wall
    const out = Math.hypot(C.position.x, C.position.z);
    if (out > 10.5) C.position.set((C.position.x / out) * 10.5, C.position.y, (C.position.z / out) * 10.5);
    C.lookAt(tmp);
    C.fov = tall ? 68 : 40;
    C.setViewOffset(W, H, tall ? 0 : s.sx * W, tall ? 0.17 * H : 0, W, H);
    comp.render(dt);
  };
  let zoom = 1;

  const setLook = (name) => {
    const look = LOOKS[name] || LOOKS.blue;
    wall.set(look.wall);
    fin.set(look.fin);
    floor.set(look.floor);
    main.set(look.main);
    deep.set(look.deep);
    mats.leather.color.copy(main);
    S.background.copy(wall);
    S.fog.color.copy(wall);
    dirty = true;
  };
  setLook(document.documentElement.dataset.look);

  // ---------- Public controls ----------
  const ORDER = [1, 0, 2, 3, 4]; // the screens as the visitor sees them: first one microphone, then the whole room
  const go = (i) => {
    i = ORDER[i];
    const jump = Math.abs(i - step);
    step = i;
    order = 0;
    priority = 0;
    if (i === 1) say(1);
    else if (since > 1) since = 2.4;
    move?.kill();
    if (still) {
      Object.assign(s, K[i]);
      dirty = true;
      return;
    }
    move = gsap.to(s, { ...K[i], duration: 1.9 + jump * 0.2, ease: "power2.inOut" });
  };
  const setOnline = (on) => {
    K[4].split = on ? 1 : 0;
    if (step !== 4) return;
    gsap.to(s, { split: K[4].split, duration: still ? 0 : 2.2, ease: "power2.inOut", onUpdate: () => (dirty = true) });
  };
  const setVoice = (fn) => {
    live = fn;
    if (fn) say(1);
  };

  // ---------- Runs only while the section is on the screen ----------
  let slow = 0;
  let drawn = 0;
  const guard = (ms) => {
    if (ms > 200) return;
    slow += ms;
    if (++drawn < 45) return;
    const each = slow / drawn;
    slow = drawn = 0;
    if (each > 26 && sharp > 0.45) {
      sharp *= 0.78;
      setSharp();
    }
  };
  let visible = true;
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    slow = drawn = 0;
  }).observe(section);
  const frame = (time, ms) => {
    if (!visible || document.hidden) return;
    const dt = Math.min(ms, 60) / 1000;
    if (still) {
      if (!dirty) return;
      dirty = false;
      U.hist.value.forEach((_, i) => (U.hist.value[i] = 0.3 + 0.28 * Math.sin(i * 0.33 + 1)));
      U.trip.value = 1;
      U.soft.value = 1;
      for (let i = 0; i < 3; i++) think(0.4);
      U.hist.value.forEach((_, i) => (U.hist.value[i] = 0.3 + 0.28 * Math.sin(i * 0.33 + 1)));
      draw(0);
      return;
    }
    guard(ms);
    think(dt);
    draw(dt);
  };
  size();
  R.shadowMap.autoUpdate = false;
  R.shadowMap.needsUpdate = true;
  const begin = () => {
    draw(0);
    gsap.ticker.add(frame);
    onReady();
  };
  R.compileAsync(S, C).then(begin, begin);
  return { go, setOnline, setVoice, setLook, press, debug: { s, U, think, draw, say, C, R, S } };
}
