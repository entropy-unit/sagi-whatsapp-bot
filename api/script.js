// Ekhon script.js e kono UPI / Password nei - sudhu API call
async function verifyLicense(){
  const phone = document.getElementById('phone').value;
  const serial = document.getElementById('serial').value;
  // Server ke jigges korbe, server bolbe Yes/No
  const res = await fetch(`/api/verify?phone=${phone}&serial=${serial}`);
  const data = await res.json();
  if(data.success) alert("✅ License Active - " + data.user.name);
  else alert("❌ Not Found");
}

async function openPay(plan, amount){
  // UPI server theke anbe, frontend e lekha nei
  const res = await fetch(`/api/payment?plan=${plan}&amount=${amount}`);
  const data = await res.json();
  document.getElementById('qrImg').src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(data.upiLink)}`;
  document.getElementById('payModal').classList.add('show');
}