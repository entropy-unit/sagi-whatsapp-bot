// ============================================
// SAGA-SAGI AI - FRONTEND ONLY
// ⚠️ NO SECRET HERE - UPI / Password / Licenses are on SERVER (api/)
// Even if someone copies this file, it will NOT work on other site
// ============================================

// ===== LANGUAGE - EN / HINDI =====
let lang = localStorage.getItem('saga_lang') || 'en';

function applyLang(){
  document.querySelectorAll('[data-en]').forEach(el=>{
    el.textContent = lang==='hi' ? (el.getAttribute('data-hi')||el.getAttribute('data-en')) : el.getAttribute('data-en');
  });
  const lbl = document.getElementById('langLabel');
  if(lbl) lbl.textContent = lang==='hi' ? 'English' : 'हिंदी';
}

function toggleLang(){
  lang = lang==='hi' ? 'en' : 'hi';
  localStorage.setItem('saga_lang', lang);
  applyLang();
}
applyLang();

// ===== COPY PROTECTION =====
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('copy', e => e.preventDefault());
document.addEventListener('cut', e => e.preventDefault());
document.addEventListener('dragstart', e => e.preventDefault());
document.addEventListener('keydown', e => {
  if(e.key === 'F12' || (e.ctrlKey && e.shiftKey && ['I','J','C'].includes(e.key.toUpperCase())) || (e.ctrlKey && e.key.toLowerCase()==='u')){
    e.preventDefault();
    alert("⛔ Copy Protected by SAGA-SAGI AI");
  }
});

let currentPlan = "Lifetime - ₹499";
let currentAmount = 499;

// ===== PAYMENT - UPI comes from SERVER, NOT here =====
async function openPay(plan, amount){
  currentPlan = plan; currentAmount = amount;
  const title = document.getElementById('payTitle');
  if(title) title.textContent = plan;
  try{
    const res = await fetch(`/api/payment?plan=${encodeURIComponent(plan)}&amount=${amount}`);
    const data = await res.json();
    if(!data.upiLink) throw new Error("Payment API Error");
    document.getElementById('qrImg').src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=${encodeURIComponent(data.upiLink)}`;
    document.getElementById('qrName').textContent = "Pay to " + (data.upiName || "SAGA SAGI AI");
    document.getElementById('qrUpiText').textContent = data.maskedUpi || "••••••@upi";
    document.getElementById('upiText').textContent = data.maskedUpi || "••••••@upi";
    document.getElementById('payModal').classList.add('show');
  }catch(e){
    alert("⚠️ Payment server busy. Please DM on Instagram @cyberix.code");
    window.open("https://instagram.com/cyberix.code", "_blank");
  }
}

function closePay(){
  document.getElementById('payModal').classList.remove('show');
}

function copyUPI(){
  // UPI is hidden for security - User must scan QR
  alert("⚠️ For security, UPI is hidden. Please scan QR Code to pay.");
}

document.getElementById('payModal')?.addEventListener('click', e=>{
  if(e.target.id==='payModal') closePay();
});

// ===== SCREENSHOT PREVIEW =====
function previewShot(e){
  const f = e.target.files[0];
  if(!f) return;
  const r = new FileReader();
  r.onload = ()=>{
    const img=document.getElementById('shotPreview');
    if(img){ img.src=r.result; img.style.display='block'; }
  };
  r.readAsDataURL(f);
}

// ===== REGISTER - Server e save hobe =====
async function registerUser(){
  const name=document.getElementById('rName').value.trim();
  const phone=document.getElementById('rPhone').value.trim();
  const serial=document.getElementById('rSerial').value.trim();
  const plan=document.getElementById('rPlan').value;
  const r=document.getElementById('regResult');
  if(!name||!phone||!serial){
    r.textContent="❌ Please fill Name, Phone & Serial!";
    r.style.color="#ef4444";
    return;
  }
  r.textContent="⏳ Creating Account...";
  r.style.color="#fff";
  try{
    const res = await fetch('/api/register', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({name, phone, serial, plan})
    });
    const data = await res.json();
    if(!data.success){
      r.textContent="⚠️ "+(data.message||"Account already exists");
      r.style.color="#fbbf24";
      return;
    }
    r.textContent="✅ Account Created! Now pay below.";
    r.style.color="#22c55e";
    const acc=document.getElementById('myAccount');
    if(acc){
      acc.style.display='block';
      acc.innerHTML=`<b>👤 My Account</b><br>Name: ${name}<br>Phone: ${phone}<br>Serial: ${serial}<br>Plan: ${plan}<br>Status: <span style="color:#fbbf24">⏳ Pending - Pay & Send Screenshot</span><br><small>Your account stays till Admin deletes it.</small>`;
    }
    // Gmail + Instagram
    const body=`New Registration:%0AName: ${name}%0APhone: ${phone}%0ASerial: ${serial}%0APlan: ${plan}`;
    window.open(`mailto:cyberix.code@gmail.com?subject=SAGA-SAGI AI New Registration - ${name}&body=${body}`);
    setTimeout(()=>window.open(`https://instagram.com/cyberix.code`,'_blank'),800);
    const amt = plan.includes('199')?199:plan.includes('999')?999:499;
    setTimeout(()=>openPay(plan,amt),1000);
  }catch(e){
    r.textContent="❌ Server Busy! Please try again in 1 minute.";
    r.style.color="#ef4444";
  }
}

// ===== PAYMENT DONE =====
function paymentDone(){
  const name=document.getElementById('rName')?.value || "Customer";
  const phone=document.getElementById('rPhone')?.value || "";
  const body=`Payment Done!%0AName: ${name}%0APhone: ${phone}%0APlan: ${currentPlan}%0AAmount: Rs.${currentAmount}%0A%0AI have paid. Please check screenshot and activate my license.`;
  window.open(`mailto:cyberix.code@gmail.com?subject=SAGA-SAGI AI Payment Done - ${name}&body=${body}`);
  setTimeout(()=>window.open(`https://instagram.com/cyberix.code`,'_blank'),600);
  alert("✅ Screenshot sent! Admin will activate within 5 minutes.");
  closePay();
}

// ===== VERIFY - Server check korbe =====
async function verifyLicense(){
  const phone=document.getElementById('phone').value.trim();
  const serial=document.getElementById('serial').value.trim();
  const r=document.getElementById('result');
  if(!phone||!serial){
    r.textContent="❌ Enter Number & Serial!";
    r.style.color="#ef4444";
    return;
  }
  r.textContent="⏳ Checking from Server...";
  r.style.color="#fff";
  try{
    const res = await fetch(`/api/verify?phone=${encodeURIComponent(phone)}&serial=${encodeURIComponent(serial)}`);
    const data = await res.json();
    if(data.success){
      r.textContent=`✅ License Active! Welcome ${data.user.name||phone} 👑 | Plan: ${data.user.plan||'Lifetime'} | Status: ${data.user.status||'Active'}`;
      r.style.color="#22c55e";
    } else {
      r.textContent="❌ License Not Found! Register first @cyberix.code";
      r.style.color="#ef4444";
    }
  }catch(e){
    r.textContent="❌ Server Busy! Please try again.";
    r.style.color="#ef4444";
  }
}

// ===== CONTACT =====
function sendMsg(e){
  e.preventDefault();
  const name=document.getElementById('cName').value;
  const msg=document.getElementById('cMsg').value;
  document.getElementById('cResult').textContent=`Thanks ${name}! Message received. Reply on Instagram @cyberix.code.`;
  window.open(`mailto:cyberix.code@gmail.com?subject=SAGA-SAGI AI - ${name}&body=${encodeURIComponent(msg)}`);
  setTimeout(()=>window.open(`https://instagram.com/cyberix.code`,'_blank'),600);
}