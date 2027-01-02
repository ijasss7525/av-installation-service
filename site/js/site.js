// Menu, card sliders, contact details and the enquiry form.
// You should not need to edit this file: contact details are in contact.js.

const site = window.SITE || {};
const byId = (id) => document.getElementById(id);

// ---------- Contact details ----------

// "98765 43210" becomes "919876543210", the form that call and WhatsApp links need
function cleanNumber(number) {
  const digits = String(number || "")
    .replace(/\D/g, "")
    .replace(/^0+/, "");
  return digits.length === 10 ? "91" + digits : digits;
}

const phone = cleanNumber(site.phone);
// More than one WhatsApp number can be listed, separated by commas. Enquiries go to the first.
const whatsappNumbers = String(site.whatsapp || "")
  .split(",")
  .map((number) => number.trim())
  .filter(Boolean);
const whatsapp = cleanNumber(whatsappNumbers[0]);

function addLine(listId, text, link) {
  const line = document.createElement("li");
  if (link) {
    const a = document.createElement("a");
    a.href = link;
    a.textContent = text;
    if (link.startsWith("https")) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    line.append(a);
  } else {
    line.textContent = text;
  }
  byId(listId).append(line);
}

if (site.name) {
  document.querySelectorAll("[data-name]").forEach((el) => (el.textContent = site.name));
  document.title = document.title.replace(/[^|]*$/, " " + site.name);
}

// "reach" is the list beside the form, "foot" is the list in the footer
for (const list of ["reach", "foot"]) {
  if (phone) addLine(list, "Call " + site.phone, "tel:+" + phone);
  for (const number of whatsappNumbers) {
    addLine(list, "WhatsApp " + number, "https://wa.me/" + cleanNumber(number));
  }
  if (site.email) addLine(list, site.email, "mailto:" + site.email);
}
if (site.address) addLine("foot", site.address);
if (site.hours) addLine("foot", site.hours);

// ---------- Enquiry form ----------

const form = byId("ask");
const formMessage = byId("f-out");
const formButton = form.querySelector("button");
const formKey = String(site.formKey || "").trim();
if (!formKey && whatsapp) formButton.textContent = "Send on WhatsApp";
else if (!formKey && site.email) formButton.textContent = "Send by email";

// Label in the message, and the id of the field it comes from
const formFields = [
  ["Enquiry from", "f-who"],
  ["Name", "f-name"],
  ["Company", "f-biz"],
  ["Phone", "f-phone"],
  ["City", "f-city"],
  ["Needs", "f-kind"],
  ["Details", "f-note"],
];

// Sends the enquiry to your email through web3forms.com, without leaving the page
async function sendEnquiry(answers) {
  formButton.disabled = true;
  formMessage.textContent = "Sending your enquiry.";
  try {
    const response = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: formKey,
        subject: "Website enquiry: " + (byId("f-kind").value || "general"),
        from_name: "Website enquiry",
        ...Object.fromEntries(answers),
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("The form service answered " + response.status);
    form.reset();
    formMessage.textContent = "Thank you. Your enquiry has been sent, and we will call you back.";
  } catch (error) {
    console.warn(error);
    formMessage.textContent = "Your enquiry could not be sent. Your details are still here, so please try again";
    if (phone) {
      const call = document.createElement("a");
      call.href = "tel:+" + phone;
      call.textContent = "call " + site.phone;
      formMessage.append(" or ", call);
    }
    formMessage.append(".");
  }
  formButton.disabled = false;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (byId("f-check").checked) return; // only spam robots tick this hidden box
  const answers = formFields
    .map(([label, id]) => [label, byId(id).value.trim()])
    .filter(([, value]) => value);
  const text = answers.map(([label, value]) => label + ": " + value).join("\n");

  if (formKey) {
    sendEnquiry(answers);
  } else if (whatsapp) {
    window.open("https://wa.me/" + whatsapp + "?text=" + encodeURIComponent(text), "_blank", "noopener");
    formMessage.textContent = "WhatsApp is opening with your details filled in. Press send there to finish.";
  } else if (site.email) {
    const subject = encodeURIComponent("Site enquiry: " + (byId("f-kind").value || "general"));
    location.href = "mailto:" + site.email + "?subject=" + subject + "&body=" + encodeURIComponent(text);
    formMessage.textContent =
      "Your email app is opening with your details filled in. Press send there to finish.";
  } else {
    formMessage.textContent = "Nothing was sent. The contact details have not been added yet.";
  }
});

// Buttons with data-who or data-kind choose the matching answer in the form
document.querySelectorAll("[data-who]").forEach((button) => {
  button.addEventListener("click", () => (byId("f-who").value = button.dataset.who));
});
document.querySelectorAll("[data-kind]").forEach((button) => {
  button.addEventListener("click", () => (byId("f-kind").value = button.dataset.kind));
});

// A hall drawn on the expertise page arrives in the address, and is written into the form
let hallText = location.search;
try {
  if (!hallText.includes("long=")) hallText = sessionStorage.getItem("hall") || "";
  sessionStorage.removeItem("hall");
} catch {}
const hall = new URLSearchParams(hallText);
if (hall.has("long") && hall.has("wide")) {
  const size = (name) => Math.min(99, Math.max(1, Number(hall.get(name)) || 1));
  byId("f-kind").value = "Auditorium planning";
  byId("f-note").value =
    `Hall size: ${size("long")} m long, ${size("wide")} m wide. ` +
    (hall.get("screen") === "text" ? "The screen shows small text and data." : "The screen shows slides and videos.");
}

// A question from a service page (js/services.js) chooses the service and starts the message
let ask = { kind: new URLSearchParams(location.search).get("kind") };
try {
  ask = JSON.parse(sessionStorage.getItem("ask")) || ask;
  sessionStorage.removeItem("ask");
} catch {}
if ([...byId("f-kind").options].some((option) => option.value && option.value === ask.kind)) {
  byId("f-kind").value = ask.kind;
  if (ask.note) byId("f-note").value = ask.note;
}

// ---------- Slides that change by themselves when nobody touches the page ----------

const lessMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const IDLE_SECONDS = 10; // change this number to make the slides wait longer or shorter

const autoplay = (() => {
  const all = []; // { box, row, ready, next }: everything on the page that has slides
  const buttons = [];
  const pausePicture = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5v14M15.5 5v14" /></svg>';
  const playPicture = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg>';
  let playing = !lessMotion; // visitors who asked their device for less motion can still press play
  let since = performance.now();
  let current = null;
  const restart = () => (since = performance.now());

  // Anything the visitor does starts the wait again. A mouse that lies still does not count
  let mouse = "";
  addEventListener(
    "pointermove",
    (event) => {
      const place = event.screenX + "," + event.screenY;
      if (place !== mouse) restart();
      mouse = place;
    },
    { passive: true },
  );
  ["pointerdown", "touchmove", "keydown", "wheel", "scroll", "input"].forEach((name) =>
    addEventListener(name, restart, { passive: true }),
  );
  document.addEventListener("visibilitychange", restart);

  const busy = () =>
    document.hidden ||
    stopVoice || // the visitor is speaking into the conference room
    voiceButton.disabled ||
    document.querySelector("header details[open]") ||
    document.activeElement?.closest("form");
  const showButtons = () =>
    buttons.forEach((button) => {
      button.innerHTML = playing ? pausePicture : playPicture;
      button.setAttribute("aria-label", playing ? "Stop the slides from changing by themselves" : "Let the slides change by themselves");
      button.title = playing ? "Pause the slides" : "Play the slides";
    });

  setInterval(() => {
    // the slides in the middle of the window are the ones the visitor is looking at
    const middle = innerHeight / 2;
    const seen = all.find(({ box }) => {
      const place = box.getBoundingClientRect();
      return place.top < middle && place.bottom > middle;
    });
    if (seen !== current) {
      current?.row?.style.removeProperty("--wait");
      current = seen;
      restart();
    }
    if (!seen || !playing || busy() || !seen.ready()) restart();
    const waited = (performance.now() - since) / 1000;
    // the line under the slide's name fills while the wait runs
    seen?.row?.style.setProperty("--wait", Math.min(1, Math.max(0, (waited - 1) / (IDLE_SECONDS - 1))).toFixed(3));
    if (waited < IDLE_SECONDS) return;
    restart();
    seen.next();
  }, 200);

  return {
    add(slides) {
      all.push(slides);
      if (!slides.row) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "hold";
      button.addEventListener("click", () => {
        playing = !playing;
        showButtons();
      });
      slides.row.append(button);
      buttons.push(button);
      showButtons();
    },
  };
})();

// ---------- Card sliders (Services and reviews) ----------

document.querySelectorAll(".nav").forEach((nav) => {
  const slider = byId(nav.dataset.for);
  const [previous, next] = nav.children;

  function move(direction) {
    const cardWidth = slider.children[1].offsetLeft - slider.children[0].offsetLeft;
    slider.scrollBy({ left: direction * cardWidth, behavior: lessMotion ? "auto" : "smooth" });
  }
  function updateArrows() {
    previous.disabled = slider.scrollLeft < 8;
    next.disabled = slider.scrollLeft > slider.scrollWidth - slider.clientWidth - 8;
  }

  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  slider.addEventListener("scroll", updateArrows, { passive: true });
  addEventListener("resize", updateArrows);
  slider.addEventListener("keydown", (event) => {
    if (event.target !== slider || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowRight" ? 1 : -1);
  });
  updateArrows();
  autoplay.add({
    box: slider,
    ready: () => true,
    next: () => (next.disabled ? slider.scrollTo({ left: 0, behavior: lessMotion ? "auto" : "smooth" }) : move(1)),
  });
});

// ---------- Phone menu and loading note ----------

const menu = byId("menu");
document.addEventListener("click", (event) => {
  if (!event.target.closest("summary")) menu.open = false;
});

// ---------- Screens that change sideways: the conference room and the hall ----------

const scenes = {}; // the 3D scenes, once they have started

function makeStage(stage, name) {
  const shots = [...stage.querySelectorAll(":scope > .shot")];
  let at = 0;
  const arrow = (side, label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "arrow " + side;
    button.setAttribute("aria-label", label);
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4.5 16.5 12 9 19.5" /></svg>';
    stage.append(button);
    return button;
  };
  const back = arrow("back", "Previous screen");
  const next = arrow("next", "Next screen");
  const row = document.createElement("div");
  row.className = "row";
  const dots = shots.map((shot, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.innerHTML = "<span></span>";
    dot.firstChild.textContent = shot.dataset.label;
    dot.addEventListener("click", () => go(i));
    row.append(dot);
    return dot;
  });
  stage.append(row);

  const show = () => {
    shots.forEach((shot, i) => {
      shot.classList.toggle("on", i === at);
      shot.classList.toggle("before", i < at);
      shot.inert = i !== at;
      if (i === at) dots[i].setAttribute("aria-current", "true");
      else dots[i].removeAttribute("aria-current");
    });
    back.disabled = at === 0;
    next.disabled = at === shots.length - 1;
  };
  function go(i) {
    i = Math.max(0, Math.min(shots.length - 1, i));
    if (i === at) return;
    at = i;
    stage.classList.add("used");
    show();
    scenes[name]?.go(at);
    stage.dispatchEvent(new CustomEvent("change", { detail: at }));
  }
  back.addEventListener("click", () => go(at - 1));
  next.addEventListener("click", () => go(at + 1));

  // swipe on a phone
  let from = null;
  stage.addEventListener("pointerdown", (event) => {
    from = event.pointerType === "mouse" || event.target.closest("input") ? null : [event.clientX, event.clientY];
  });
  stage.addEventListener("pointerup", (event) => {
    if (!from) return;
    const x = event.clientX - from[0];
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(event.clientY - from[1]) * 1.4) go(at + (x < 0 ? 1 : -1));
    from = null;
  });
  stage.addEventListener("pointercancel", () => (from = null));
  // two fingers sideways on a laptop: one screen for each movement
  let pushed = 0;
  let quiet = 0;
  let done = false;
  stage.addEventListener(
    "wheel",
    (event) => {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      clearTimeout(quiet);
      quiet = setTimeout(() => {
        pushed = 0;
        done = false;
      }, 160);
      pushed += event.deltaX;
      if (done || Math.abs(pushed) < 45) return;
      done = true;
      go(at + Math.sign(pushed));
    },
    { passive: false },
  );
  // arrow keys, while this part fills the screen
  addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest("input, select, textarea, details")) return;
    const box = stage.getBoundingClientRect();
    if (box.top > innerHeight / 2 || box.bottom < innerHeight / 2) return;
    if (event.key === "ArrowRight") go(at + 1);
    if (event.key === "ArrowLeft") go(at - 1);
  });
  show();
  autoplay.add({
    box: stage,
    row,
    ready: () => scenes[name] || performance.now() > 20000, // wait for the 3D scene, but not for ever
    next: () => go(at === shots.length - 1 ? 0 : at + 1),
  });
  return { now: () => at };
}
const planStage = makeStage(byId("plan"), "plan");
const roomStage = makeStage(byId("conf"), "room");
const hallStage = makeStage(byId("shots"), "hall");

// ---------- The three 3D scenes: loaded after the first picture, so the page opens quickly ----------

byId("gl").classList.add("near"); // the still picture of the hall shows until the hall is ready
function startHallSoon() {
  if (scenes.hall || !window.SCENES) return;
  try {
    scenes.hall = SCENES.startHall({
      onReady() {
        if (hallStage.now()) scenes.hall.go(hallStage.now());
        byId("gl").classList.add("live");
      },
      onLost: () => byId("gl").classList.remove("live"),
    });
    SCENES.paintHall(scenes.hall.scene, document.documentElement.dataset.look);
  } catch (error) {
    console.error(error);
    scenes.hall = { go() {} }; // no 3D on this device: the still picture stays
    byId("wait")?.remove();
  }
}
function startRoomSoon() {
  if (scenes.room || !window.SCENES) return;
  try {
    scenes.room = SCENES.startRoom({
      canvas: byId("room"),
      section: byId("conf"),
      tip: byId("tip"),
      onReady() {
        if (roomStage.now()) scenes.room?.go(roomStage.now());
        byId("conf").classList.add("live");
      },
      onLost: () => byId("conf").classList.remove("live"),
    });
  } catch (error) {
    console.error(error);
    scenes.room = { go() {}, press() {}, setLook() {}, setOnline() {}, setVoice() {} };
  }
}
// no 3D on this device, or the graphics card gave up: the still picture stays
function planWithout3d() {
  byId("plan").classList.remove("live");
  byId("plan").classList.add("flat");
  byId("plan").querySelectorAll("source, picture img").forEach((el) => (el[el.srcset ? "srcset" : "src"] = "img/plan/full.webp"));
}
document.addEventListener("scenes", () => {
  // The other two start when the visitor comes near them, one by one, and never for somebody who stays at the top or leaves
  let touched = performance.now();
  ["pointermove", "pointerdown", "keydown"].forEach((name) =>
    addEventListener(name, () => (touched = performance.now()), { passive: true }),
  );
  const near = (id) => byId(id).getBoundingClientRect().top < innerHeight * 1.7;
  const prepareOthers = () => {
    const onScroll = () => {
      startRoomSoon();
      if (near("shots")) startHallSoon();
      if (scenes.hall) removeEventListener("scroll", onScroll);
    };
    addEventListener("scroll", onScroll, { passive: true });
    if (scrollY > 30) onScroll();
    const watch = setInterval(() => {
      if (performance.now() - touched < 1800) return;
      if (!scenes.room) startRoomSoon();
      else if (near("shots") && (byId("conf").classList.contains("live") || !scenes.room.debug)) startHallSoon();
      if (scenes.hall) clearInterval(watch);
    }, 900);
  };
  try {
    scenes.plan = SCENES.startPlan({
      canvas: byId("model"),
      section: byId("plan"),
      tip: byId("tip"),
      onReady() {
        if (planStage.now()) scenes.plan?.go(planStage.now());
        byId("plan").classList.add("live");
        // the others wait until the drawing has risen
        setTimeout(prepareOthers, 5200);
        addEventListener("scroll", startRoomSoon, { once: true, passive: true });
      },
      onLost: planWithout3d,
    });
  } catch (error) {
    console.error(error);
    planWithout3d();
    startRoomSoon();
    startHallSoon();
  }
});
function loadScenes() {
  const script = document.createElement("script");
  script.src = "js/scenes.js?v=3";
  script.onerror = () => byId("wait")?.remove();
  document.body.append(script);
}
if (document.readyState === "complete") setTimeout(loadScenes, 60);
else addEventListener("load", () => setTimeout(loadScenes, 60));
setTimeout(() => byId("wait")?.remove(), 20000);

// The header is light over the plan and the conference room, red over the hall and plain after it
const header = document.querySelector("header");
const colourHeader = () => {
  const inRoom = byId("conf").getBoundingClientRect().bottom > 70;
  const inPlan = byId("plan").getBoundingClientRect().bottom > 40;
  header.classList.toggle("blue", inPlan);
  header.classList.toggle("teal", inRoom && !(inPlan && byId("plan").classList.contains("night")));
  header.classList.toggle("solid", byId("shots").getBoundingClientRect().bottom < 80);
  const note = byId("wait");
  if (note) note.hidden = inRoom || header.classList.contains("solid");
  // the row of names leaves before it slides under the menu
  document.querySelectorAll(".stage").forEach((stage) => stage.classList.toggle("past", stage.getBoundingClientRect().bottom < 124));
};
addEventListener("scroll", colourHeader, { passive: true });
colourHeader();

// ---------- Planning: the sliders and the view from the back ----------

const plan = byId("plan");
const planOut = (id) => plan.querySelector(`output[for="${id}"]`);
const angleWords = (a) =>
  a < 31 ? "too flat, the screen washes out" : a > 64 ? "too steep, only the top is lit" : "the stage is lit, the screen stays clear";
plan.addEventListener("plan:news", ({ detail: news }) => {
  planOut("t-high").textContent = `Even sound in ${news.well}% of the hall`;
  planOut("t-tall").textContent =
    `${news.tall.toFixed(1)} m: ` + (news.far >= news.hall ? "easy to read in the whole hall" : `easy to read up to ${Math.round(news.far)} m`);
  planOut("t-angle").textContent = `${news.angle}°: ${angleWords(news.angle)}`;
});
const evening = (on) => {
  plan.classList.toggle("night", on);
  colourHeader();
};
const timeSlider = byId("t-time");
plan.querySelectorAll("[data-set]").forEach((slider) => {
  const fill = () =>
    slider.style.setProperty("--at", ((slider.value - slider.min) / (slider.max - slider.min)) * 100 + "%");
  slider.addEventListener("input", () => {
    fill();
    scenes.plan?.set(slider.dataset.set, Number(slider.value));
    if (slider === timeSlider) evening(slider.value > 0.76);
  });
  fill();
});
let evenings = 0;
plan.addEventListener("change", (event) => {
  if (!(event instanceof CustomEvent)) return; // the sliders send their own "change"
  clearTimeout(evenings);
  const last = event.detail === 4;
  if (last) {
    timeSlider.value = 1;
    timeSlider.style.setProperty("--at", "100%");
  }
  if (scenes.plan) evenings = setTimeout(() => evening(last), lessMotion ? 0 : last ? 1100 : 900);
});
byId("from-back").addEventListener("click", () => scenes.plan?.standAtBack());
byId("stand").addEventListener("click", () => scenes.plan?.stand());

// ---------- Conference room: priority button, Offline and Online, the visitor's own voice ----------

const priorityButton = byId("priority");
priorityButton.addEventListener("click", () => scenes.room?.press());
byId("conf").addEventListener("room:priority", () => (priorityButton.textContent = "Every other microphone is off"));
byId("conf").addEventListener("room:open", () => (priorityButton.textContent = "Press the priority button"));

// Colour choice (js/look.js): the two light 3D scenes follow it, and the hall is painted by source/hall-look.js
document.addEventListener("look", ({ detail: look }) => {
  scenes.plan?.setLook?.(look);
  scenes.room?.setLook(look);
  if (scenes.hall?.scene) SCENES.paintHall(scenes.hall.scene, look);
});

const modeTitle = byId("mode-text").previousElementSibling;
const modeTitles = { room: "One room, every voice", online: modeTitle.textContent };
const modeWords = {
  room: "Everyone in one room. Everyone has a microphone, and the system works without internet.",
  online: byId("mode-text").textContent.trim(),
};
document.querySelectorAll("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    document
      .querySelectorAll("[data-mode]")
      .forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
    modeTitle.textContent = modeTitles[button.dataset.mode];
    byId("mode-text").textContent = modeWords[button.dataset.mode];
    scenes.room?.setOnline(button.dataset.mode === "online");
  });
});

const voiceButton = byId("voice");
const voiceNote = byId("voice-note");
const voiceWords = [voiceButton.textContent, voiceNote.textContent];
let stopVoice = null;
let voiceTry = 0; // leaving the screen calls off a request that is still waiting
function endVoice() {
  voiceTry += 1;
  stopVoice?.();
  stopVoice = null;
  voiceButton.disabled = false;
  voiceButton.textContent = voiceWords[0];
}
// Where the browser has no microphone to give, the room shows a sample voice instead
function sampleVoice(why) {
  const start = performance.now();
  scenes.room?.setVoice(() => {
    const t = (performance.now() - start) / 1000;
    const beat = Math.max(0, Math.sin(t * 7.3) * 0.7 + Math.sin(t * 12.7) * 0.5 + 0.3);
    return Math.min(1.1, beat * (Math.sin(t * 1.5) > -0.55 ? 1.1 : 0.05));
  });
  // spoken by the visitor's own device, where it can
  const words = window.speechSynthesis && new SpeechSynthesisUtterance("Good morning. In this room, every voice is heard.");
  if (words) {
    words.lang = "en-IN";
    words.rate = 0.95;
    speechSynthesis.cancel();
    speechSynthesis.speak(words);
  }
  const timer = setTimeout(() => {
    endVoice();
    voiceNote.textContent = voiceWords[1];
  }, 7000);
  stopVoice = () => {
    clearTimeout(timer);
    window.speechSynthesis?.cancel();
    scenes.room?.setVoice(null);
  };
  voiceButton.textContent = "Stop";
  voiceNote.textContent = why + " The room is showing a sample voice instead.";
}
// Plays the visitor's voice through their speaker with the small echo of a hall. Returns the volume control
function playThroughRoom(audio, source) {
  const clean = new BiquadFilterNode(audio, { type: "highpass", frequency: 140 }); // takes out rumble
  const soft = new BiquadFilterNode(audio, { type: "lowpass", frequency: 5200 }); // takes out the pitch that whistles
  const first = new DelayNode(audio, { delayTime: 0.2 });
  const again = new DelayNode(audio, { delayTime: 0.24 });
  const fade = new GainNode(audio, { gain: 0.34 });
  const volume = new GainNode(audio, { gain: 0 });
  const limit = new DynamicsCompressorNode(audio, { threshold: -20, ratio: 12, attack: 0.004, release: 0.2 });
  source.connect(clean).connect(soft).connect(first).connect(volume);
  first.connect(again).connect(fade).connect(volume);
  fade.connect(again);
  volume.connect(limit).connect(audio.destination);
  volume.gain.setTargetAtTime(1, audio.currentTime, 0.15);
  return volume;
}
// The sound stays in the visitor's browser: it is played back and its loudness moves the picture
voiceButton.addEventListener("click", async () => {
  if (stopVoice) {
    endVoice();
    voiceNote.textContent = voiceWords[1];
    return;
  }
  const mine = ++voiceTry;
  voiceButton.disabled = true;
  voiceNote.textContent = "Choose Allow if your browser asks for the microphone.";
  let audio;
  try {
    audio = new AudioContext(); // made during the click, because Safari keeps it silent otherwise
    audio.resume();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
    });
    const close = () => {
      stream.getTracks().forEach((track) => track.stop());
      audio.close();
    };
    if (mine !== voiceTry) return close();
    await audio.resume();
    const meter = audio.createAnalyser();
    meter.fftSize = 512;
    const source = audio.createMediaStreamSource(stream);
    source.connect(meter);
    const volume = playThroughRoom(audio, source);
    let steady = 0; // seconds without a pause: speech has pauses, a whistling speaker has none
    let last = performance.now();
    const wave = new Uint8Array(meter.fftSize);
    let loudest = 0.05; // follows the visitor's microphone, so a quiet one works too
    scenes.room?.setVoice(() => {
      meter.getByteTimeDomainData(wave);
      let sum = 0;
      for (const v of wave) sum += ((v - 128) / 128) ** 2;
      const loud = Math.max(0, Math.sqrt(sum / wave.length) - 0.006);
      loudest = Math.max(0.05, loudest * 0.998, loud);
      const now = performance.now();
      steady = loud > loudest * 0.45 && loud > 0.05 ? steady + (now - last) / 1000 : 0;
      last = now;
      if (steady > 1.6) {
        volume.gain.cancelScheduledValues(audio.currentTime);
        volume.gain.setTargetAtTime(0, audio.currentTime, 0.04);
        volume.gain.setTargetAtTime(0.45, audio.currentTime + 1, 0.3);
        steady = 0;
      }
      return Math.min(1.1, (loud / loudest) * 1.1);
    });
    stopVoice = () => {
      scenes.room?.setVoice(null);
      close();
    };
    voiceButton.textContent = "Stop";
    voiceNote.textContent = "Say something and hear it in the room. Headphones sound best.";
  } catch (error) {
    audio?.close();
    if (mine !== voiceTry) return;
    sampleVoice(error?.name === "NotFoundError" ? "No microphone was found." : "The microphone is blocked here.");
  }
  voiceButton.disabled = false;
});
byId("conf").addEventListener("change", () => {
  endVoice();
  voiceNote.textContent = voiceWords[1];
});

// ---------- PA system: press a zone to send the announcement there ----------

const zones = [...document.querySelectorAll(".zones button")];
const allZones = byId("all-zones");
function setZones(chosen) {
  zones.forEach((zone) => zone.setAttribute("aria-pressed", String(chosen.includes(zone))));
  const every = chosen.length === zones.length;
  allZones.setAttribute("aria-pressed", String(every));
  allZones.textContent = every ? "Stop the announcement" : "Call every zone";
  document.querySelector(".desk").classList.toggle("live", chosen.length > 0);
}
const calledZones = () => zones.filter((zone) => zone.getAttribute("aria-pressed") === "true");
zones.forEach((zone) => {
  zone.addEventListener("click", () => {
    const now = calledZones();
    setZones(now.includes(zone) ? now.filter((other) => other !== zone) : [...now, zone]);
  });
});
allZones.addEventListener("click", () => setZones(calledZones().length === zones.length ? [] : zones));

// ---------- Products: filters, "show all", turning pictures, and the enquiry ----------

const shelf = byId("shelf");
const products = [...shelf.children];
const more = byId("more");

document.querySelectorAll("[data-show]").forEach((button) => {
  button.addEventListener("click", () => {
    document
      .querySelectorAll("[data-show]")
      .forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
    const set = button.dataset.show;
    products.forEach((item) => (item.hidden = set !== "all" && item.dataset.set !== set));
    shelf.classList.remove("short");
    more.hidden = true;
  });
});
more.addEventListener("click", () => {
  shelf.classList.remove("short");
  more.hidden = true;
});

const VIEWS = 7; // pictures of each product in img/products/*-turn.webp, from left to right
products.forEach((item) => {
  const pic = item.querySelector(".pic");
  const turn = (clientX) => {
    const box = pic.getBoundingClientRect();
    const share = Math.min(0.999, Math.max(0, (clientX - box.left) / box.width));
    pic.style.setProperty("--view", Math.floor(share * VIEWS));
  };
  const ready = () => {
    if (pic.dataset.asked) return;
    pic.dataset.asked = "yes";
    const strip = new Image();
    strip.src = `img/products/${pic.dataset.spin}-turn.webp`;
    strip.decode().then(
      () => {
        pic.style.setProperty("--strip", `url("${strip.src}")`);
        pic.classList.add("ready");
      },
      () => {},
    );
  };
  item.addEventListener("pointerenter", (event) => event.pointerType === "mouse" && !lessMotion && ready());
  item.addEventListener("pointermove", (event) => event.pointerType === "mouse" && turn(event.clientX));
  item.addEventListener("pointerleave", () => pic.classList.contains("ready") && pic.style.removeProperty("--view"));
  item.querySelector("a").addEventListener("click", () => {
    const box = byId("f-note");
    if (!box.value || box.dataset.auto === box.value) {
      box.value = "I want to ask about: " + item.querySelector("a").dataset.item;
      box.dataset.auto = box.value;
    }
  });
});

// ---------- Service cards: light and picture follow the mouse ----------

document.querySelectorAll("#work li").forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const box = card.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    card.style.setProperty("--mx", x * 100 + "%");
    card.style.setProperty("--my", y * 100 + "%");
    card.style.setProperty("--tx", (0.5 - x) * 4 + "%");
    card.style.setProperty("--ty", (0.5 - y) * 4 + "%");
  });
});
