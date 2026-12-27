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
        subject: "Website enquiry: " + byId("f-kind").value,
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
    const subject = encodeURIComponent("Site enquiry: " + byId("f-kind").value);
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

// ---------- Card slider (Services) ----------

const lessMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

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
});

// ---------- Phone menu and loading note ----------

const menu = byId("menu");
document.addEventListener("click", (event) => {
  if (!event.target.closest("summary")) menu.open = false;
});

// If the 3D hall can't start, its still picture stays and this note goes away
setTimeout(() => {
  const note = byId("wait");
  if (!note) return;
  note.hidden = true;
  document.querySelector("header").classList.add("solid"); // keeps the menu readable without the hall
}, 15000);
