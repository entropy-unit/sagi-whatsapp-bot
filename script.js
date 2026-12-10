// SAGA-SAGI AI public storefront
const PLAN_PRICES={"1 Month":199,"3 Months":499,"6 Months":899,"1 Year":1499,"2 Years":2199,"3 Years":2699,"Lifetime":3000};
let currentPlan="Lifetime",currentAmount=3000,currentPremiumAddon=false;
const byId=id=>document.getElementById(id);
function choosePlan(plan){const select=byId("rPlan");if(select)select.value=plan;byId("register")?.scrollIntoView({behavior:"smooth",block:"start"});}
async function openPay(plan,amount,premiumAddon=false){
 currentPlan=String(plan);currentPremiumAddon=Boolean(premiumAddon);currentAmount=Number(amount);
 if(!Number.isSafeInteger(currentAmount)||currentAmount<=0){alert("Invalid plan amount.");return;}
 byId("payTitle").textContent=currentPlan+(currentPremiumAddon?" + Premium Command Pack":"");
 byId("payAmount").textContent="₹"+currentAmount.toLocaleString("en-IN");
 try{
  const response=await fetch("/api/payment?plan="+encodeURIComponent(currentPlan+(currentPremiumAddon?" + Premium Command Pack":""))+"&amount="+currentAmount);
  const data=await response.json();if(!response.ok||!data.success||!data.upiLink)throw new Error(data.message||"Payment service unavailable");
  byId("qrName").textContent=data.upiName||"SAGA-SAGI AI";
  byId("qrUpiText").textContent=data.maskedUpi||"UPI details are protected";
  const qrHost=byId("qrCode"),qrImage=byId("qrImg"),qrStatus=byId("qrStatus");
  if(qrHost)qrHost.innerHTML="";
  if(window.QRCode&&qrHost){
   qrHost.hidden=false;qrHost.style.display="grid";
   new QRCode(qrHost,{text:data.upiLink,width:220,height:220,colorDark:"#101010",colorLight:"#ffffff",correctLevel:QRCode.CorrectLevel.H});
   if(qrImage)qrImage.hidden=true;
   if(qrStatus)qrStatus.textContent="Scan with any UPI app";
  }else{
   if(qrHost)qrHost.style.display="none";
   if(qrImage){qrImage.hidden=false;qrImage.src="https://quickchart.io/qr?size=240&text="+encodeURIComponent(data.upiLink);qrImage.onerror=()=>{if(qrStatus)qrStatus.textContent="QR could not load. Please try again or contact support.";};}
  }
  byId("payModal").classList.add("show");
 }catch(error){alert("Payment service unavailable: "+error.message+". Please contact @cyberix.code.");}
}
function closePay(){byId("payModal")?.classList.remove("show");}
byId("payModal")?.addEventListener("click",e=>{if(e.target.id==="payModal")closePay();});
async function registerUser(){
 const name=byId("rName").value.trim(),phone=byId("rPhone").value.trim(),serial=byId("rSerial").value.trim(),plan=byId("rPlan").value,premiumAddon=Boolean(byId("rPremiumAddon")?.checked);
 const result=byId("regResult");
 if(!name||!phone||!serial){result.textContent="Please complete your name, WhatsApp number and device serial.";return;}
 const baseAmount=PLAN_PRICES[plan];if(!baseAmount){result.textContent="Please select a valid plan.";return;}
 const total=baseAmount+(premiumAddon?50:0);result.textContent="Creating your registration...";
 try{
  const response=await fetch("/api/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,phone,serial,plan,premiumAddon})});
  const data=await response.json();if(!response.ok||!data.success)throw new Error(data.message||"Registration failed");
  result.textContent="Registration saved. Please complete payment; license activation is manual.";
  const account=byId("myAccount");account.style.display="block";account.textContent="Registered: "+name+" · "+plan+" · "+(premiumAddon?"Premium add-on included":"Core license only")+" · Pending payment verification";
  const mailBody=encodeURIComponent("New SAGA-SAGI registration\nName: "+name+"\nWhatsApp: "+phone+"\nDevice serial: "+serial+"\nPlan: "+plan+"\nPremium Command Pack: "+(premiumAddon?"Yes (+₹50 / 50 AI credits)":"No")+"\nTotal: ₹"+total+"\nPlease verify payment manually.");
  window.__sagiPaymentEmail = { subject: "SAGA-SAGI AI Registration & Payment", body: mailBody };
  await openPay(plan,total,premiumAddon);
 }catch(error){result.textContent="Registration error: "+error.message;}
}
function paymentDone(){
 const name=byId("rName")?.value.trim()||"Customer",phone=byId("rPhone")?.value.trim()||"";
 const body=encodeURIComponent("Payment submitted for manual verification.\nName: "+name+"\nWhatsApp: "+phone+"\nPlan: "+currentPlan+"\nPremium Command Pack: "+(currentPremiumAddon?"Yes — 50 AI credits":"No")+"\nAmount: ₹"+currentAmount+"\nI will attach my payment screenshot before sending.");
 window.location.href="mailto:cyberix.code@gmail.com?subject="+encodeURIComponent("SAGA-SAGI AI Payment Verification")+"&body="+body;
 alert("Your email app will open. Attach your payment screenshot and send it. The screenshot is not uploaded automatically.");
 closePay();
}
async function verifyLicense(){
 const phone=byId("phone").value.trim(),serial=byId("serial").value.trim(),result=byId("result");
 if(!phone||!serial){result.textContent="Enter your WhatsApp number and registered device serial.";return;}
 result.textContent="Checking license...";
 try{const response=await fetch("/api/verify?phone="+encodeURIComponent(phone)+"&serial="+encodeURIComponent(serial));const data=await response.json();if(!response.ok||!data.success)throw new Error(data.message||"License not found or expired");result.textContent="License active · "+(data.user.name||"Customer")+" · "+data.user.plan+" · "+data.user.status;}
 catch(error){result.textContent=error.message;}
}


/* Scroll reveal and subtle card depth */
document.addEventListener("DOMContentLoaded",()=>{
 const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 if(!reduce&&"IntersectionObserver" in window){
  document.body.classList.add("reveal-ready");
  const observer=new IntersectionObserver(entries=>{
   entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target);}});
  },{threshold:.12});
  document.querySelectorAll(".feature-card,.plan-card,.culture-tile,.screen-card").forEach((el,i)=>{el.style.transitionDelay=(i%6)*55+"ms";observer.observe(el);});
 }
 if(!reduce&&window.matchMedia("(pointer:fine)").matches){
  document.querySelectorAll(".screen-card,.culture-tile,.feature-card").forEach(card=>{
   card.addEventListener("pointermove",e=>{
    const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
    card.style.transform="perspective(900px) translateY(-5px) rotateX("+(-y*5)+"deg) rotateY("+(x*6)+"deg)";
   });
   card.addEventListener("pointerleave",()=>{card.style.transform="";});
  });
 }
});




/* Native lightweight language packs: no Google Translate widget or third-party page translation */
(()=>{
, with persistent manual override */
 const themeSelect=document.getElementById("themeMode"),themeSaved=localStorage.getItem("sagi-theme")||"auto";
 const themes=["midnight","aurora","violet"];
 function setTheme(mode){const actual=mode==="auto"?themes[Math.floor(Math.random()*themes.length)]:mode==="dark"?"midnight":mode;document.body.dataset.theme=actual;if(themeSelect)themeSelect.value=mode;}
 setTheme(themeSaved);if(themeSelect){themeSelect.value=themeSaved;themeSelect.addEventListener("change",()=>{localStorage.setItem("sagi-theme",themeSelect.value);setTheme(themeSelect.value);});}
 const menu=document.getElementById("menuToggle"),links=document.getElementById("mainNavLinks");
 menu?.addEventListener("click",()=>{const open=links.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));menu.querySelector("span").textContent=open?"Close":"Menu";});
 links?.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{links.classList.remove("open");menu?.setAttribute("aria-expanded","false");}));
 const panel=document.getElementById("settingsPanel");document.getElementById("settingsToggle")?.addEventListener("click",()=>panel.hidden=!panel.hidden);document.getElementById("settingsClose")?.addEventListener("click",()=>panel.hidden=true);
 const chat=document.getElementById("chatPanel"),messages=document.getElementById("chatMessages");
 document.getElementById("chatLauncher")?.addEventListener("click",()=>chat.hidden=!chat.hidden);document.getElementById("chatClose")?.addEventListener("click",()=>chat.hidden=true);
 const knowledge=[
  [/what is saga|saga-sagi|sagi ai|সাগা|সাগি কী/i,"SAGA-SAGI AI is a community-centred AI initiative created by cyberXCode. Its purpose is to help preserve and share Santal/Santhali language, culture, history and community knowledge while welcoming everyone. The guiding idea is: Preserving Our Roots, Empowering Our Future."],
  [/mission|vision|goal|উদ্দেশ্য|লক্ষ্য/i,"The long-term vision is a multilingual AI companion and cultural knowledge guardian for Santal/Santhali people and everyone else. Planned capabilities include language support, cultural learning, creative storytelling, voice, image/video generation, coding help and an agent that can plan and carry out supported tasks with permission. These are roadmap goals, not all currently live."],
  [/language|multilingual|বাংলা|santali|ol chiki|ᱚᱞ ᱪᱤᠠᠤ|roman/i,"SAGA-SAGI is designed to welcome Roman Santali, Ol Chiki, Bengali, Hindi and English. Users can ask Sagi in the language they are comfortable with. This website no longer has a language-switcher; language support refers to the assistant and project vision."],
  [/culture|santal|santhal|baha|sohrai|sarhul|festival|tradition|সংস্কৃতি/i,"The cultural knowledge vision covers Santal/Santhali history, Baha, Sohrai, Sarhul and other festivals; traditional clothing, rituals, customs, stories, songs, community knowledge, and the meaning behind practices. Traditions can differ by region and community, so answers should respect local variation."],
  [/plan|price|দাম|প্ল্যান|lifetime/i,"Website license plans: 1 Month ₹199 (30 days), 3 Months ₹499 (90 days), 6 Months ₹899 (180 days), 1 Year ₹1,499 (365 days), 2 Years ₹2,199 (730 days), 3 Years ₹2,699 (1,095 days), and Lifetime ₹3,000 (no fixed expiry)."],
  [/payment|pay|qr|পেমেন্ট|টাকা/i,"Payment is requested through the UPI QR shown after registration. Payment is manually reviewed by the admin; it is not automatically verified. Keep payment proof and wait for confirmation. A payment request or screenshot alone does not activate a license."],
  [/premium|₹50|50 credit/i,"The optional ₹50 Premium add-on provides a one-time Premium ID with 50 shared credits for supported Premium AI chat and image-generation actions. It is not unlimited. Premium access is separate from the core license and is tied to the main license validity and service capacity."],
  [/whatsapp|bot|হোয়াটসঅ্যাপ/i,"The SAGA-SAGI WhatsApp Bot is designed for AI chat, everyday commands, group moderation/protection, media and sticker utilities, autoreplies, and owner controls. Feature availability depends on the bot version and enabled settings. The bot itself needs an always-on runtime such as Android/Termux or a VPS; Vercel hosts the website and APIs, not a persistent WhatsApp socket."],
  [/command|menu|help|autoread|autoreact|antidelete|group|admin/i,"The WhatsApp bot roadmap includes help/menu/alive commands, AI chat, group administration and protection, autoreply, autoread/autoreact, antidelete, antitag, autodelete, always-online and owner-only settings. Not every planned command is guaranteed to be enabled in every release."],
  [/license|serial|activate|verify|লাইসেন্স/i,"License registration and verification use the user's name, WhatsApp number and Serial Number. IMEI is not required. The admin manually reviews payment before approving the license. Keep your .auth WhatsApp session safe; do not share credentials or private keys."],
  [/vercel|website|hosting|deploy/i,"The SAGA-SAGI website and licensing APIs are hosted on Vercel. The WhatsApp bot runs separately on an always-on Android/Termux device or VPS. The website handles registration, payment requests, license verification and admin workflows."],
  [/cyber.?x.?code|cyberx|developer|maker|সাইবার/i,"cyberXCode is the creator/developer identity behind SAGA-SAGI. The work explores software development, web experiences, AI tools, automation, open-source learning and responsible technology, with the aim of helping people understand and build practical digital tools."],
  [/entropy|red team|cybersecurity|ethical hacking|security/i,"ENTROPY UNIT is a separate cyber-awareness and digital-security initiative focused on cybersecurity education, digital safety, scam awareness, practical technical skills and responsible technology use."],
  [/linux|termux|android|coding|programming|learn to code/i,"The learning vision includes beginner-friendly Linux and Termux guidance, Android terminal workflows, programming basics, debugging, coding education and open-source collaboration."],
  [/creative|image|video|voice|story|song|poem/i,"The Creative AI Studio is a future goal: turn a user's idea into stories, poems, songs, images, voice and video with fewer follow-up steps. Availability depends on implemented tools and Premium access."],
  [/agent|self.?fulfilling|automation|tool/i,"The long-term self-fulfilling AI agent vision is to understand a goal, plan steps, use connected tools and complete supported tasks only with appropriate user permission. It is a roadmap goal, not a claim that every workflow is already automated."],
  [/bachha|child|poribar|family|bondhu|mode/i,"The planned assistant modes are Bachha Mode for child-friendly learning and safe exploration, Poribar Mode for family-friendly help and cultural discovery, and Bondhu Mode as a general companion for creativity, research and productivity."],
  [/contact|support|help|যোগাযোগ/i,"For account-specific support, use the Contact section or email cyberix.code@gmail.com."],
  [/about|project|projects|what are you building|কি বানাচ্ছ/i,"The cyberXCode ecosystem includes: (1) SAGA-SAGI AI, a multilingual and culture-centred AI companion; (2) SAGA-SAGI WhatsApp Bot, with commands, AI chat, group tools and automation; (3) the license and Premium platform for registration, serial verification, manual UPI payment review and 50-credit Premium IDs; (4) ENTROPY UNIT cyber-awareness and digital safety; (5) Linux/Termux learning; and (6) CyberXCode development, automation and open-source experiments."],
  [/how do i activate|activate my|registration|register/i,"Choose a license plan, complete the registration form with your name, WhatsApp number and Serial Number, then use the UPI QR shown in the payment step. Admin approval is manual. Wait for your license details before using the licensed bot."]
 ];
 function answer(q){const hit=knowledge.find(([re])=>re.test(q));return hit?hit[1]:"I can help with SAGA-SAGI AI, website plans, payment and QR, Premium credits, WhatsApp Bot, license Serial Number, languages or cyberXCode. Please ask a more specific question. For account-specific issues, contact cyberix.code@gmail.com.";}
 function send(q){if(!q.trim())return;const u=document.createElement("div");u.className="user-message";u.textContent=q;messages.append(u);const a=document.createElement("div");a.className="sagi-message";a.textContent=answer(q);messages.append(a);messages.scrollTop=messages.scrollHeight;}
 document.getElementById("sagiChatForm")?.addEventListener("submit",e=>{e.preventDefault();const input=document.getElementById("sagiChatInput");send(input.value);input.value="";});
 document.querySelectorAll(".chat-suggestions button").forEach(b=>b.addEventListener("click",()=>send(b.dataset.question||b.textContent)));
})();
