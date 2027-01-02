// The expertise page: contact details, the pictures with a line to drag, and the drawing of the visitor's hall.

const site = window.SITE || {};
const $ = (id) => document.getElementById(id);
const clean = (number) => {
  const digits = String(number || "").replace(/\D/g, "").replace(/^0+/, "");
  return digits.length === 10 ? "91" + digits : digits;
};

// ---------- Contact details, from contact.js ----------
if (site.name) {
  document.querySelectorAll("[data-name]").forEach((el) => (el.textContent = site.name));
  document.title = document.title.replace(/[^|]*$/, " " + site.name);
}
const line = (text, href) => {
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.textContent = text;
  a.href = href;
  if (href.startsWith("https")) Object.assign(a, { target: "_blank", rel: "noopener" });
  li.append(a);
  $("foot").append(li);
};
if (site.phone) line("Call " + site.phone, "tel:+" + clean(site.phone));
String(site.whatsapp || "").split(",").map((n) => n.trim()).filter(Boolean)
  .forEach((n) => line("WhatsApp " + n, "https://wa.me/" + clean(n)));
if (site.email) line(site.email, "mailto:" + site.email);

document.addEventListener("click", (event) => {
  if (!event.target.closest("summary")) $("menu").open = false;
});

// ---------- Pictures with a line to drag ----------
document.querySelectorAll(".cmp input").forEach((input) => {
  const move = () => input.parentElement.style.setProperty("--x", input.value + "%");
  input.addEventListener("input", move);
  move();
});

// ---------- Your hall ----------
const SVG = "http://www.w3.org/2000/svg";
const draw = $("draw");
const shape = (name, more) => {
  const el = document.createElementNS(SVG, name);
  for (const key in more) el.setAttribute(key, more[key]);
  draw.append(el);
  return el;
};
const stroke = { fill: "none", stroke: "#fff", "stroke-width": 2 };
const thin = { fill: "none", stroke: "#ffffff99", "stroke-width": 1 };
const words = (text, x, y, size, turn) => {
  const el = shape("text", {
    x, y, fill: "#fff", "font-size": size, "font-weight": 700, "text-anchor": "middle",
    "font-family": "Big Shoulders, Arial Narrow, sans-serif", ...(turn ? { transform: `rotate(-90 ${x} ${y})` } : {}),
  });
  el.textContent = text;
};

function plan() {
  const long = Number($("h-long").value);
  const wide = Number($("h-wide").value);
  const ratio = Number(document.querySelector("[name=use]:checked").value);
  for (const input of [$("h-long"), $("h-wide")]) {
    input.style.setProperty("--at", ((input.value - input.min) / (input.max - input.min)) * 100 + "%");
    document.querySelector(`output[for="${input.id}"]`).textContent = input.value + " m";
  }

  // the hall: a stage at one end, and how near and how far from the screen people will be
  const stage = Math.min(7, Math.max(3, long * 0.2));
  const first = stage + 2.5; // from the screen wall to the nearest people
  const last = long - 1; // to the people at the back
  const high = last / ratio;
  const pitch = first / 3;
  const delay = last / 343; // sound travels about 343 m in a second
  const size = (n) => n.toFixed(1);
  $("o-area").textContent = Math.round(long * wide) + " m²";
  $("o-screen").textContent = high > 5 ? "5 m, plus screens further back" : `${size(high)} m or more`;
  $("o-pitch").textContent = `${size(Math.floor(pitch * 10) / 10)} mm or finer`;
  $("o-delay").textContent = `${delay.toFixed(2)} seconds`;
  $("send-hall").href =
    "index.html?" + new URLSearchParams({ long, wide, screen: ratio === 4 ? "text" : "slides" }) + "#talk";

  // the drawing, in metres
  draw.replaceChildren();
  const edge = 3;
  draw.setAttribute("viewBox", `${-edge} ${-edge * 0.5} ${wide + edge * 1.5} ${long + edge * 1.6}`);
  const text = Math.max(0.8, long / 26);
  for (let x = Math.ceil(-edge); x < wide + edge; x += 1) shape("line", { x1: x, x2: x, y1: -edge, y2: long + edge, stroke: "#ffffff14", "stroke-width": 1 });
  for (let y = -edge; y < long + edge; y += 1) shape("line", { x1: -edge, x2: wide + edge, y1: y, y2: y, stroke: "#ffffff14", "stroke-width": 1 });
  shape("rect", { x: 0, y: 0, width: wide, height: long, ...stroke, "stroke-width": 3 });
  shape("path", { d: `M${wide * 0.06} 0V${stage * 0.86}Q${wide / 2} ${stage * 1.14} ${wide * 0.94} ${stage * 0.86}V0`, ...stroke });
  // the picture is drawn 16:9, and never wider than the stage
  const picture = Math.min(wide * 0.8, (Math.min(high, 5) * 16) / 9);
  shape("line", { x1: (wide - picture) / 2, x2: (wide + picture) / 2, y1: 0.3, y2: 0.3, stroke: "#ffd08a", "stroke-width": 6 });
  words("SCREEN", wide / 2, text * 1.5, text * 0.8);
  // distance from the screen, every 5 metres
  for (let d = 5; d < long - 0.5; d += 5) {
    if (d > stage * 1.05) shape("line", { x1: 0.4, x2: wide - 2, y1: d, y2: d, stroke: "#fff", "stroke-width": 1.5, "stroke-dasharray": "7 6", opacity: 0.75 });
    if (d > stage * 1.05) words(d + " m", wide - 1.1, d + text * 0.28, text * 0.72);
  }
  // the control desk, and its cable to the stage
  const back = long - 2.6;
  shape("path", { d: `M${wide / 2} ${back}H${wide - 0.5}V${stage * 0.8}`, ...stroke, stroke: "#8fd0f2", "stroke-width": 2.5 });
  shape("rect", { x: wide / 2 - 1.3, y: back - 0.5, width: 2.6, height: 1, fill: "#fff" });
  words("DESK", wide / 2, back + 0.9 + text * 0.5, text * 0.72);
  // speakers and what each has to reach
  for (const side of [0.13, 0.87]) {
    const x = wide * side;
    const y = stage * 0.95;
    shape("path", { d: `M${x} ${y}L${side < 0.5 ? 0.3 : wide * 0.3} ${last}L${side < 0.5 ? wide * 0.7 : wide - 0.3} ${last}Z`, fill: "#ffd08a1f", stroke: "#ffd08a", "stroke-width": 1 });
    shape("rect", { x: x - 0.5, y: y - 0.3, width: 1, height: 0.6, fill: "#ffd08a" });
  }
  // sizes
  const tick = (x, y) => shape("line", { x1: x - 0.25, x2: x + 0.25, y1: y + 0.25, y2: y - 0.25, ...stroke });
  shape("line", { x1: 0, x2: wide, y1: long + 1, y2: long + 1, ...thin });
  shape("line", { x1: -1, x2: -1, y1: 0, y2: long, ...thin });
  tick(0, long + 1), tick(wide, long + 1), tick(-1, 0), tick(-1, long);
  words(wide + " m", wide / 2, long + 1.3 + text, text);
  words(long + " m", -1.4, long / 2, text, true);
}
// Some browsers drop what follows the "?" in an address, so it is also kept for this visit
$("send-hall").addEventListener("click", (event) => {
  try {
    sessionStorage.setItem("hall", new URL(event.currentTarget.href).search);
  } catch {}
});
document.querySelectorAll("#yours input").forEach((input) => input.addEventListener("input", plan));
plan();

// ---------- The pictures follow the colour choice (js/look.js) ----------
const pictures = [...document.querySelectorAll(".cmp img")].map((img) => [img, img.getAttribute("src").split("/").pop()]);
const dress = () => {
  const look = document.documentElement.dataset.look;
  pictures.forEach(([img, name]) => {
    const src = `img/expert/${look === "blue" ? "" : look + "/"}${name}`;
    if (img.getAttribute("src") !== src) img.src = src;
  });
};
dress();
document.addEventListener("look", dress);
