// Contact details and the enquiry form. The details themselves are in ../contact.js.
{
  const site = window.SITE || {};
  const $ = (id) => document.getElementById(id);

  // "98765 43210" becomes "919876543210", the form that call and WhatsApp links need
  const clean = (number) => {
    const digits = String(number || "")
      .replace(/\D/g, "")
      .replace(/^0+/, "");
    return digits.length === 10 ? "91" + digits : digits;
  };
  const phone = clean(site.phone);
  const whatsappNumbers = String(site.whatsapp || "")
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);
  const whatsapp = clean(whatsappNumbers[0]);
  const formKey = String(site.formKey || "").trim();

  // ---------- Contact details ----------
  if (site.name) document.querySelectorAll(".logo").forEach((el) => (el.textContent = site.name));
  document.querySelectorAll("[data-call]").forEach((a) => {
    a.hidden = !phone;
    a.href = "tel:+" + phone;
    if (a.dataset.call) a.textContent = a.dataset.call.replace("#", site.phone);
  });
  document.querySelectorAll("[data-whatsapp]").forEach((a) => {
    const number = whatsappNumbers[a.dataset.whatsapp];
    a.hidden = !number;
    a.href = "https://wa.me/" + clean(number);
    if (a.closest("footer")) a.textContent = "WhatsApp " + number;
  });

  // ---------- Enquiry form ----------
  const form = $("ask"),
    message = $("f-out"),
    button = form.querySelector("button");
  if (!formKey && whatsapp) button.textContent = "Send on WhatsApp";

  // The buttons with data-kind choose the matching answer in the form
  document.addEventListener("click", (event) => {
    const kind = event.target.closest("[data-kind]");
    if (kind) $("f-kind").value = kind.dataset.kind;
  });

  // Label in the message, and the id of the field it comes from
  const fields = [
    ["Enquiry from", "f-who"],
    ["Name", "f-name"],
    ["Company", "f-biz"],
    ["Phone", "f-phone"],
    ["City", "f-city"],
    ["Needs", "f-kind"],
    ["Details", "f-note"],
  ];

  // Sends the enquiry to your email through web3forms.com, without leaving the page
  async function send(answers) {
    button.disabled = true;
    message.textContent = "Sending your enquiry.";
    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          access_key: formKey,
          subject: "Website enquiry: " + $("f-kind").value,
          from_name: "Website enquiry",
          ...Object.fromEntries(answers),
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error("The form service answered " + response.status);
      form.reset();
      message.textContent = "Thank you. Your enquiry has been sent, and we will call you back.";
    } catch (error) {
      console.warn(error);
      message.textContent =
        "Your enquiry could not be sent. Your details are still here, so please try again" +
        (phone ? " or call " + site.phone : "") +
        ".";
    }
    button.disabled = false;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if ($("f-check").checked) return; // only spam robots tick this hidden box
    const answers = fields.map(([label, id]) => [label, $(id).value.trim()]).filter(([, value]) => value);
    if (formKey) return send(answers);
    if (!whatsapp)
      return void (message.textContent = "Nothing was sent. The contact details have not been added yet.");
    const text = answers.map(([label, value]) => label + ": " + value).join("\n");
    window.open("https://wa.me/" + whatsapp + "?text=" + encodeURIComponent(text), "_blank", "noopener");
    message.textContent = "WhatsApp is opening with your details filled in. Press send there to finish.";
  });
}
