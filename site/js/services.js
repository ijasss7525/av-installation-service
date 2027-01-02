// The service pages: contact details, and the small helper in the blue section.
// Which helper a page has is written in <body data-helper="...">. The words of the helpers are in the lists below.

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
const link = (text, href) => {
  const a = document.createElement("a");
  a.textContent = text;
  a.href = href;
  if (href.startsWith("https")) Object.assign(a, { target: "_blank", rel: "noopener" });
  return a;
};
const inFooter = (a) => {
  const li = document.createElement("li");
  li.append(a);
  $("foot").append(li);
};
const numbers = String(site.whatsapp || "").split(",").map((n) => n.trim()).filter(Boolean);
if (site.phone) {
  inFooter(link("Call " + site.phone, "tel:+" + clean(site.phone)));
  $("call").append(link("Call " + site.phone, "tel:+" + clean(site.phone)));
}
numbers.forEach((n) => inFooter(link("WhatsApp " + n, "https://wa.me/" + clean(n))));
if (numbers[0]) $("call").append(link("WhatsApp", "https://wa.me/" + clean(numbers[0])));
if (site.email) inFooter(link(site.email, "mailto:" + site.email));

document.addEventListener("click", (event) => {
  if (!event.target.closest("summary")) $("menu").open = false;
});

// ---------- Small tools ----------
const picked = (name) => document.querySelector(`[name=${name}]:checked`);
const value = (id) => Number($(id).value);
const put = (id, text) => ($(id).textContent = text);
const add = (parent, tag, text) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  parent.append(el);
  return el;
};
const draw = $("draw");
const shape = (name, more, text) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const key in more) el.setAttribute(key, more[key]);
  if (text) el.textContent = text;
  draw.append(el);
  return el;
};
const font = { fill: "#fff", "font-weight": 700, "text-anchor": "middle", "font-family": "Big Shoulders, Arial Narrow, sans-serif" };
const units = { n: (v) => v, cams: (v) => v, days: (v) => v, near: (v) => v + " m", wide: (v) => v + " m" };

// ---------- The words of the helpers ----------
const FIRST_CHECKS = {
  power: ["It does not switch on", "Plug a lamp or a phone charger into the same socket, to see if the socket works.", "Look for a small light on the machine. Note its colour, and whether it blinks.", "Try the button on the machine itself, not only the remote."],
  signal: ["“No signal” or a black screen", "Press Source or Input, and pick the socket your cable is in.", "Pull the HDMI cable out at both ends and push it in again. Then try another cable.", "On a Windows laptop press Windows + P and choose Duplicate."],
  dim: ["Dim picture or wrong colours", "Turn off eco mode in the menu and compare.", "Wipe the lens with a soft lens cloth, with the machine off and cool.", "Look up the lamp hours in the menu, if your model has a lamp."],
  hot: ["It switches itself off", "Check that nothing covers the air openings, and that there is space around it.", "Clean the air filter as the manual shows, with the power unplugged.", "Let it cool fully before you start it again. If it stops again, leave it off and call us."],
  touch: ["Touch does not work or misses", "Restart the panel with its power switch, not only with the remote.", "Wipe the glass and the frame. Dust or tape at the edge can confuse the touch.", "If a laptop is connected, check that the USB cable is plugged in as well as the HDMI."],
  sound: ["No sound, hum or whistling", "Check mute and volume on the laptop, the mixer and the amplifier.", "For whistling, turn the microphone down and keep it behind the speakers.", "For hum, unplug one cable at a time until it stops. That cable is the clue."],
};
const HALLS = {
  speech: ["For speeches and assemblies", ["Sound", "Clear voices matter more than loud bass. Speakers that cover every row evenly."], ["Microphones", "One or two at the podium, two wireless for guests and questions."], ["Light", "Even white light on the podium and the stage, and no glare for the speaker."], ["Screen", "Large enough for the last row to read slides."]],
  show: ["For music, dance and drama", ["Sound", "Full range speakers with subwoofers, and monitors so performers hear themselves."], ["Microphones", "Handheld for singers, headsets for actors, and hanging ones for a choir."], ["Light", "Front light, coloured back light and moving lights, with a scene for each act."], ["Screen", "An LED wall works as a background that changes with the scene."]],
  film: ["For films and presentations", ["Sound", "Speakers beside the screen, so the voice comes from the picture."], ["Microphones", "One wireless microphone for the person who introduces the film."], ["Light", "Hall lights that dim slowly, and low lights on the steps."], ["Screen", "A projector if the hall can be dark, an LED wall if it can’t."]],
  meet: ["For seminars with people online", ["Sound", "Echo control, so callers don’t hear themselves come back."], ["Microphones", "Podium and panel table, plus one that is passed around for questions."], ["Light", "Front light that also suits the camera."], ["Cameras", "One on the speaker and one on the audience, sent to the call and to the recording."]],
};
const CHECKUPS = {
  projector: ["Projectors", "Air filter, lens, lamp or laser hours, focus and cables"],
  panel: ["Interactive panels", "Touch accuracy, ports, software updates and wall bracket"],
  led: ["LED wall", "Dead pixels, dark cabinets, power supplies, dust and colours"],
  sound: ["Sound system", "Every speaker, microphones, batteries, amplifier fans and settings"],
  conf: ["Conference room", "Each microphone unit, echo test, camera and a real call"],
  cctv: ["CCTV cameras", "Lens cleaning, night view, playback, disk health, date and time"],
  light: ["Stage lights", "Every fixture, safety cables, control and scenes"],
  pa: ["PA system", "Each zone, paging microphone, amplifier and announcements"],
};

// Each helper draws its answer and returns one line for the enquiry form
const helpers = {
  repair() {
    const [title, ...checks] = FIRST_CHECKS[picked("pick").value];
    add($("sheet"), "h3", title);
    const list = add($("sheet"), "ol");
    checks.forEach((text) => add(list, "li", text));
    add($("sheet"), "p", "Still the same? Send us the model number and a photo or short video.");
    return "Problem: " + title + ". I tried the first checks on your website. Brand and model: ";
  },
  hall() {
    const [title, ...rows] = HALLS[picked("pick").value];
    add($("sheet"), "h3", title);
    const list = add($("sheet"), "ul");
    rows.forEach(([name, text]) => {
      const li = add(list, "li");
      add(li, "b", name);
      li.append(text);
    });
    return "Our hall is mostly used " + title[0].toLowerCase() + title.slice(1) + ". Size of the hall: ";
  },
  list() {
    const have = [...document.querySelectorAll("[name=have]:checked")].map((box) => CHECKUPS[box.value]);
    add($("sheet"), "h3", "What a check-up looks at");
    if (!have.length) add($("sheet"), "p", "Tick at least one kind of equipment.");
    const list = add($("sheet"), "ul");
    have.forEach(([name, text]) => {
      const li = add(list, "li");
      add(li, "b", name);
      li.append(text);
    });
    return have.length ? "Equipment for the AMC: " + have.map(([name]) => name).join(", ") + ". How many of each: " : "";
  },
  table() {
    const people = value("n");
    const online = picked("online").value === "yes";
    // two at each end from ten people on, the rest along the sides, about 70 cm each
    const ends = people >= 10 ? 2 : 1;
    const side = Math.ceil((people - ends * 2) / 2);
    const long = Math.max(1.6, side * 0.7 + 0.4);
    const wide = ends === 2 ? 1.6 : 1.2;
    put("o-chair", "1");
    put("o-del", String(people - 1));
    put("o-cam", online ? (people > 12 ? "1 or 2" : "1") : "Not needed");
    put("o-len", long.toFixed(1) + " m");

    draw.replaceChildren();
    draw.setAttribute("viewBox", `-1.5 -1.25 ${long + 3} ${wide + 2.5}`);
    shape("rect", { x: 0, y: 0, width: long, height: wide, rx: 0.35, fill: "#ffffff14", stroke: "#fff", "stroke-width": 3 });
    const seat = (x, y, dx, dy, chair) => {
      const colour = chair ? "#ffd08a" : "#fff";
      shape("circle", { cx: x + dx * 0.42, cy: y + dy * 0.42, r: 0.2, fill: "none", stroke: colour, "stroke-width": 2 });
      shape("circle", { cx: x - dx * 0.2, cy: y - dy * 0.2, r: 0.085, fill: colour });
      shape("line", { x1: x - dx * 0.2, y1: y - dy * 0.2, x2: x + dx * 0.04, y2: y + dy * 0.04, stroke: colour, "stroke-width": 2 });
    };
    let left = people;
    for (let i = 0; i < ends; i++, left--) seat(0, (wide * (i + 1)) / (ends + 1), -1, 0, i === 0);
    for (let i = 0; i < ends; i++, left--) seat(long, (wide * (i + 1)) / (ends + 1), 1, 0);
    const top = Math.ceil(left / 2);
    for (let i = 0; i < top; i++) seat((long * (i + 0.5)) / top, 0, 0, -1);
    for (let i = 0; i < left - top; i++) seat((long * (i + 0.5)) / (left - top), wide, 0, 1);
    if (online) {
      const x = long + 1.15;
      shape("line", { x1: x, x2: x, y1: wide / 2 - 0.6, y2: wide / 2 + 0.6, stroke: "#ffd08a", "stroke-width": 7 });
      shape("path", { d: `M${x} ${wide / 2}L${long * 0.3} ${-0.1}V${wide + 0.1}Z`, fill: "#ffd08a1f", stroke: "#ffd08a", "stroke-width": 1 });
    }
    return `Conference table for ${people} people, ` + (online ? "with people joining by video call." : "everyone in the room.");
  },
  days() {
    const perDay = value("cams") * Number(picked("rate").value) * 10.8; // GB: 1 megabit a second is 10.8 GB a day
    const need = (perDay * value("days")) / 1000;
    const size = (gb) => (gb >= 1000 ? (gb / 1000).toFixed(1) + " TB" : Math.round(gb) + " GB");
    put("o-tb", size(need * 1000));
    put("o-day", size(perDay));
    add($("bars"), "h3", "How many days each disk keeps");
    const most = Math.max(value("days") * 1.25, 10);
    for (const disk of [1, 2, 4, 6, 8, 10, 16]) {
      const days = Math.floor((disk * 1000) / perDay);
      const row = add($("bars"), "div");
      row.className = "bar" + (days >= value("days") ? " ok" : "");
      add(row, "span", disk + " TB");
      add(add(row, "span"), "i").style.width = Math.min(100, (days / most) * 100) + "%";
      add(row, "span", days + (days === 1 ? " day" : " days"));
    }
    add($("bars"), "p", need > 16 ? "You need more than one disk, or a recorder with several disk slots." : "The bright bars keep as many days as you asked for.");
    return `CCTV: about ${value("cams")} cameras, recordings kept for ${value("days")} days, ` + (picked("rate").value === "2" ? "quiet rooms." : "busy or outdoor places.");
  },
  wall() {
    const pitch = Math.floor((value("near") / 3) * 10) / 10;
    const wide = value("wide");
    const high = Math.max(1, Math.round((wide * 9) / 16 / 0.5) * 0.5); // whole cabinets, close to a 16:9 picture
    put("o-pitch", pitch.toFixed(1) + " mm or finer");
    put("o-size", `${wide} × ${high} m`);
    put("o-cab", String((wide / 0.5) * (high / 0.5)));
    put("o-px", `${Math.round((wide * 1000) / pitch)} × ${Math.round((high * 1000) / pitch)} dots`);

    draw.replaceChildren();
    const foot = 0.8; // metres from the floor to the wall
    const floor = high + foot;
    const size = Math.max(0.2, wide / 22);
    draw.setAttribute("viewBox", `-0.9 ${-size * 2.4} ${wide + 3} ${floor + size * 4}`);
    shape("rect", { x: 0, y: 0, width: wide, height: high, fill: "#ffd08a33", stroke: "#ffd08a", "stroke-width": 3 });
    for (let x = 0.5; x < wide; x += 0.5) shape("line", { x1: x, x2: x, y1: 0, y2: high, stroke: "#ffd08a", "stroke-width": 1 });
    for (let y = 0.5; y < high; y += 0.5) shape("line", { x1: 0, x2: wide, y1: y, y2: y, stroke: "#ffd08a", "stroke-width": 1 });
    shape("line", { x1: -0.7, x2: wide + 1.9, y1: floor, y2: floor, stroke: "#fff", "stroke-width": 2 });
    // a person of 1.7 m, for scale
    const x = wide + 0.9;
    shape("circle", { cx: x, cy: floor - 1.57, r: 0.13, fill: "#fff" });
    shape("path", { d: `M${x - 0.21} ${floor - 0.8}V${floor - 1.25}Q${x - 0.21} ${floor - 1.4} ${x} ${floor - 1.4}T${x + 0.21} ${floor - 1.25}V${floor - 0.8}H${x + 0.13}V${floor}H${x - 0.13}V${floor - 0.8}Z`, fill: "#fff" });
    shape("text", { x: wide / 2, y: -size * 0.8, "font-size": size * 1.3, ...font }, wide + " m");
    shape("text", { x: -0.3, y: high / 2, "font-size": size * 1.3, ...font, transform: `rotate(-90 -0.3 ${high / 2})` }, high + " m");
    return `LED wall about ${wide} × ${high} m, nearest viewer at ${value("near")} m. Indoor or outdoor: `;
  },
};

// ---------- Run the helper of this page, and write its answer into the enquiry ----------
const send = $("send");
function run() {
  document.querySelectorAll(".try input").forEach((input) => {
    input.style.setProperty("--at", ((input.value - input.min) / (input.max - input.min)) * 100 + "%");
    document.querySelector(`output[for="${input.id}"]`).textContent = units[input.id](input.value);
  });
  ($("sheet") || $("bars"))?.replaceChildren();
  send.dataset.note = helpers[document.body.dataset.helper]();
}
document.querySelectorAll("#helper input").forEach((input) => input.addEventListener("input", run));
run();
// Kept for this visit only. The main page reads it and fills in the form (js/site.js)
document.querySelectorAll('a[href*="#talk"]').forEach((a) =>
  a.addEventListener("click", () => {
    try {
      sessionStorage.setItem("ask", JSON.stringify({ kind: document.body.dataset.kind, note: a === send ? send.dataset.note : "" }));
    } catch {}
  })
);

// ---------- The 3D picture of the hall follows the colour choice (js/look.js) ----------
const follow = document.querySelector("[data-follow]");
if (follow) {
  const name = follow.getAttribute("src").split("/").pop();
  const dress = () => {
    const look = document.documentElement.dataset.look;
    const src = `img/expert/${look === "blue" ? "" : look + "/"}${name}`;
    if (follow.getAttribute("src") !== src) follow.src = src;
  };
  dress();
  document.addEventListener("look", dress);
}
