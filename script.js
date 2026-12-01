// SAGA-SAGI AI - Public website scripts
let lang = localStorage.getItem("saga_lang") || "en";
function applyLang() {
  document.querySelectorAll("[data-en]").forEach(el => {
    el.textContent = lang === "hi" ? (el.getAttribute("data-hi") || el.getAttribute("data-en")) : el.getAttribute("data-en");
  });
  const label = document.getElementById("langLabel");
  if (label) label.textContent = lang === "hi" ? "English" : "हिंदी";
}
function toggleLang() {
  lang = lang === "hi" ? "en" : "hi";
  localStorage.setItem("saga_lang", lang); applyLang();
}
applyLang();

document.addEventListener("contextmenu", e => e.preventDefault());
document.addEventListener("copy", e => e.preventDefault());
document.addEventListener("cut", e => e.preventDefault());
document.addEventListener("dragstart", e => e.preventDefault());
document.addEventListener("keydown", e => {
  if (e.key === "F12" || (e.ctrlKey && e.shiftKey && ["I","J","C"].includes(e.key.toUpperCase())) || (e.ctrlKey && e.key.toLowerCase() === "u")) {
    e.preventDefault(); alert("⛔ Copy Protected by SAGA-SAGI AI");
  }
});

let currentPlan = "Lifetime - ₹499";
let currentAmount = 499;
async function openPay(plan, amount) {
  currentPlan = plan; currentAmount = amount;
  const title = document.getElementById("payTitle");
  if (title) title.textContent = plan;
  try {
    const response = await fetch("/api/payment?plan=" + encodeURIComponent(plan) + "&amount=" + amount);
    const data = await response.json();
    if (!response.ok || !data.success || !data.upiLink) throw new Error(data.message || "Payment API error");
    document.getElementById("qrImg").src = "https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=" + encodeURIComponent(data.upiLink);
    document.getElementById("qrName").textContent = "Pay to " + (data.upiName || "SAGA SAGI AI");
    document.getElementById("qrUpiText").textContent = data.maskedUpi || "••••••@upi";
    document.getElementById("upiText").textContent = data.maskedUpi || "••••••@upi";
    document.getElementById("payModal").classList.add("show");
  } catch (error) {
    alert("Payment service is unavailable. Please contact @cyberix.code.");
  }
}
function closePay() { document.getElementById("payModal").classList.remove("show"); }
function copyUPI() { alert("Please scan the QR code. The full UPI ID is not displayed."); }
document.getElementById("payModal")?.addEventListener("click", e => { if (e.target.id === "payModal") closePay(); });

function previewShot(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
    alert("Choose an image smaller than 5 MB."); event.target.value = ""; return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const image = document.getElementById("shotPreview");
    if (image) { image.src = reader.result; image.style.display = "block"; }
  };
  reader.readAsDataURL(file);
}
async function registerUser() {
  const name = document.getElementById("rName").value.trim();
  const phone = document.getElementById("rPhone").value.trim();
  const serial = document.getElementById("rSerial").value.trim();
  const plan = document.getElementById("rPlan").value;
  const result = document.getElementById("regResult");
  if (!name || !phone || !serial) { result.textContent = "Please fill Name, Phone and Serial."; return; }
  result.textContent = "Creating account...";
  try {
    const response = await fetch("/api/register", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, serial, plan })
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Registration failed");
    result.textContent = "Account created successfully. Your status is Pending Payment Verification.";
    const account = document.getElementById("myAccount");
    if (account) {
      account.style.display = "block";
      account.textContent = "Account: " + name + " | " + phone + " | Plan: " + plan + " | Status: Pending Payment Verification";
    }
    const mailBody = encodeURIComponent("New registration\nName: " + name + "\nPhone: " + phone + "\nPlan: " + plan + "\nPlease check the Admin panel.");
    window.location.href = "mailto:cyberix.code@gmail.com?subject=" + encodeURIComponent("SAGA-SAGI AI Registration") + "&body=" + mailBody;
    const amount = plan.includes("199") ? 199 : plan.includes("999") ? 999 : 499;
    setTimeout(() => openPay(plan, amount), 900);
  } catch (error) {
    result.textContent = "Registration error: " + error.message;
  }
}
function paymentDone() {
  const name = document.getElementById("rName")?.value || "Customer";
  const phone = document.getElementById("rPhone")?.value || "";
  const body = encodeURIComponent("Payment submitted for manual verification.\nName: " + name + "\nPhone: " + phone + "\nPlan: " + currentPlan + "\nAmount: Rs." + currentAmount + "\nI will attach my payment screenshot before sending.");
  window.location.href = "mailto:cyberix.code@gmail.com?subject=" + encodeURIComponent("SAGA-SAGI AI Payment Verification") + "&body=" + body;
  alert("Email app opened. Please attach your payment screenshot manually before sending. It has not been uploaded automatically.");
  closePay();
}

async function verifyLicense() {
  const phone = document.getElementById("phone").value.trim();
  const serial = document.getElementById("serial").value.trim();
  const result = document.getElementById("result");
  if (!phone || !serial) { result.textContent = "Enter your phone and serial."; return; }
  result.textContent = "Checking license...";
  try {
    const response = await fetch("/api/verify?phone=" + encodeURIComponent(phone) + "&serial=" + encodeURIComponent(serial));
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "License not found or expired");
    result.textContent = "License Active! Welcome " + (data.user.name || "Customer") + " | Plan: " + data.user.plan + " | Status: " + data.user.status;
  } catch (error) { result.textContent = error.message; }
}
async function verifyOwnerLicense() {
  const keyInput = document.getElementById("ownerLicenseKey");
  const result = document.getElementById("ownerResult");
  const ownerKey = keyInput.value.trim();
  if (!ownerKey) { result.textContent = "Enter Owner Secret Key."; return; }
  result.textContent = "Verifying Owner Key...";
  try {
    const response = await fetch("/api/verify", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ownerKey })
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Owner verification failed");
    result.textContent = "Owner Verified | SAGA-SAGI AI | Lifetime | Permanent";
    keyInput.value = "";
  } catch (error) { result.textContent = error.message; }
}
function sendMsg(event) {
  event.preventDefault();
  const name = document.getElementById("cName").value;
  const message = document.getElementById("cMsg").value;
  document.getElementById("cResult").textContent = "Email app opened. Send your message there.";
  window.location.href = "mailto:cyberix.code@gmail.com?subject=" + encodeURIComponent("SAGA-SAGI AI - " + name) + "&body=" + encodeURIComponent(message);
}


/* SAGA-SAGI touch ripple: lightweight, works with mouse and mobile taps */
(function(){
  if(window.__sagaTouchFxReady) return;
  window.__sagaTouchFxReady=true;
  document.addEventListener("pointerdown",function(event){
    const target=event.target.closest("button,a,.card,.price-card,.contact-card,.lang-btn,.admin-btn");
    if(!target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect=target.getBoundingClientRect();
    const ripple=document.createElement("span");
    ripple.className="touch-ripple";
    ripple.style.left=(event.clientX-rect.left)+"px";
    ripple.style.top=(event.clientY-rect.top)+"px";
    if(getComputedStyle(target).position==="static") target.style.position="relative";
    target.appendChild(ripple);
    ripple.addEventListener("animationend",()=>ripple.remove(),{once:true});
  },{passive:true});
})();
