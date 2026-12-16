// SAGA-SAGI AI storefront interactions — stable, no third-party page translator
const PLAN_PRICES={"1 Month":199,"3 Months":499,"6 Months":899,"1 Year":1499,"2 Years":2199,"3 Years":2699,"Lifetime":3000};
let currentPlan="Lifetime",currentAmount=3000,currentPremiumAddon=false;
const byId=id=>document.getElementById(id);
function choosePlan(plan){const s=byId("rPlan");if(s)s.value=plan;location.hash="#screen-account";setTimeout(()=>byId("register")?.scrollIntoView({behavior:"smooth",block:"start"}),80);}
async function openPay(plan,amount,premiumAddon=false){
 currentPlan=String(plan);currentPremiumAddon=Boolean(premiumAddon);currentAmount=Number(amount);
 if(!Number.isSafeInteger(currentAmount)||currentAmount<=0){alert("Invalid plan amount.");return;}
 byId("payTitle").textContent=currentPlan+(currentPremiumAddon?" + Premium Command Pack":"");
 byId("payAmount").textContent="₹"+currentAmount.toLocaleString("en-IN");
 try{
  const response=await fetch("/api/payment?plan="+encodeURIComponent(currentPlan+(currentPremiumAddon?" + Premium Command Pack":""))+"&amount="+currentAmount);
  const data=await response.json();if(!response.ok||!data.success||!data.upiLink)throw new Error(data.message||"Payment service unavailable");
  byId("qrName").textContent=data.upiName||"SAGA-SAGI AI";byId("qrUpiText").textContent=data.maskedUpi||"UPI details are protected";
  const host=byId("qrCode"),img=byId("qrImg"),status=byId("qrStatus");if(host)host.innerHTML="";
  if(window.QRCode&&host){host.hidden=false;host.style.display="grid";new QRCode(host,{text:data.upiLink,width:220,height:220,colorDark:"#101010",colorLight:"#ffffff",correctLevel:QRCode.CorrectLevel.H});if(img)img.hidden=true;if(status)status.textContent="Scan with any UPI app";}
  else{if(host)host.style.display="none";if(img){img.hidden=false;img.src="https://quickchart.io/qr?size=240&text="+encodeURIComponent(data.upiLink);img.onerror=()=>{if(status)status.textContent="QR could not load. Please contact support.";};}}
  byId("payModal").classList.add("show");
 }catch(e){alert("Payment service unavailable: "+e.message+". Please contact cyberix.code.");}
}
function closePay(){byId("payModal")?.classList.remove("show");}
byId("payModal")?.addEventListener("click",e=>{if(e.target.id==="payModal")closePay();});
async function activateFreeTrial(){
 const name=byId("trialName")?.value.trim()||"",phone=byId("trialPhone")?.value.trim()||"",result=byId("trialResult"),credentials=byId("trialCredentials");
 if(!name||!phone){result.textContent="Enter your name and WhatsApp number to start the free trial.";return;}
 result.textContent="Activating your 7-day free trial...";
 if(credentials)credentials.hidden=true;
 const button=document.querySelector(".trial-submit");if(button)button.disabled=true;
 try{
  const response=await fetch("/api/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"free-trial",name,phone})});
  const data=await response.json();if(!response.ok||!data.success)throw new Error(data.message||"Trial activation failed");
  result.textContent=data.message||"Your free trial is active.";
  byId("trialSerial").textContent=data.trial.serial;
  byId("trialExpiry").textContent="Trial ends: "+new Date(data.trial.expiresAt).toLocaleString("en-IN");
  if(credentials)credentials.hidden=false;
 }catch(e){result.textContent=e.message;}
 finally{if(button)button.disabled=false;}
}
async function copyTrialSerial(){
 const serial=byId("trialSerial")?.textContent||"";
 if(!serial)return;
 try{await navigator.clipboard.writeText(serial);byId("trialResult").textContent="Serial Number copied. Save it for WhatsApp bot login.";}
 catch{byId("trialResult").textContent="Please select and copy the Serial Number manually.";}
}
async function registerUser(){
 const name=byId("rName").value.trim(),phone=byId("rPhone").value.trim(),serial=byId("rSerial").value.trim(),plan=byId("rPlan").value,premiumAddon=Boolean(byId("rPremiumAddon")?.checked),result=byId("regResult");
 if(!name||!phone||!serial){result.textContent="Please complete your name, WhatsApp number and Serial Number.";return;}
 const base=PLAN_PRICES[plan];if(!base){result.textContent="Please select a valid plan.";return;}
 const total=base+(premiumAddon?50:0);result.textContent="Creating your registration...";
 try{
  const response=await fetch("/api/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,phone,serial,plan,premiumAddon})});
  const data=await response.json();if(!response.ok||!data.success)throw new Error(data.message||"Registration failed");
  result.textContent="Registration saved. Payment approval is manual.";
  const account=byId("myAccount");if(account){account.style.display="block";account.textContent="Registered: "+name+" · "+plan+" · "+(premiumAddon?"Premium add-on included":"Core license only")+" · Pending verification";}
  await openPay(plan,total,premiumAddon);
 }catch(e){result.textContent="Registration error: "+e.message;}
}
function paymentDone(){
 const name=byId("rName")?.value.trim()||"Customer",phone=byId("rPhone")?.value.trim()||"";
 const body=encodeURIComponent("Payment submitted for manual verification.\nName: "+name+"\nWhatsApp: "+phone+"\nPlan: "+currentPlan+"\nPremium Command Pack: "+(currentPremiumAddon?"Yes — 50 AI credits":"No")+"\nAmount: ₹"+currentAmount+"\nI will attach my payment screenshot before sending.");
 location.href="mailto:cyberix.code@gmail.com?subject="+encodeURIComponent("SAGA-SAGI AI Payment Verification")+"&body="+body;
 alert("Your email app will open. Attach your payment screenshot and send it. The screenshot is not uploaded automatically.");closePay();
}
async function verifyLicense(){
 const phone=byId("phone").value.trim(),serial=byId("serial").value.trim(),result=byId("result");
 if(!phone||!serial){result.textContent="Enter your WhatsApp number and Serial Number.";return;}
 result.textContent="Checking license...";
 try{const response=await fetch("/api/verify?phone="+encodeURIComponent(phone)+"&serial="+encodeURIComponent(serial));const data=await response.json();if(!response.ok||!data.success)throw new Error(data.message||"License not found or expired");result.textContent="License active · "+(data.user.name||"Customer")+" · "+data.user.plan+" · "+data.user.status;}
 catch(e){result.textContent=e.message;}
}
function copySerialToRegister(){const v=byId("quickSerial")?.value.trim();if(!v){byId("quickSerial")?.focus();return;}const t=byId("rSerial");if(t)t.value=v;location.hash="#screen-account";setTimeout(()=>byId("register")?.scrollIntoView({behavior:"smooth"}),80);}
document.addEventListener("DOMContentLoaded",()=>{
 const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
 const hero=document.querySelector(".dashboard-hero"),chatWidget=byId("sagiChatWidget"),chatPanel=byId("chatPanel");
 // Refresh visual system: rotate both theme and background on every reload.
 document.documentElement.lang="en-IN";
 const themeSelect=byId("themeMode");
 const themes=["midnight","aurora","violet","ice"];
 const backgrounds=[
  "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=2200&q=90",
  "https://images.unsplash.com/photo-1534796636912-3b95b3ab5986?auto=format&fit=crop&w=2200&q=90",
  "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?auto=format&fit=crop&w=2200&q=90",
  "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=2200&q=90",
  "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2200&q=90"
 ];
 const chooseDifferent=(items,key)=>{let previous=Number(sessionStorage.getItem(key)??-1),next=Math.floor(Math.random()*items.length);if(items.length>1&&next===previous)next=(next+1+Math.floor(Math.random()*(items.length-1)))%items.length;sessionStorage.setItem(key,String(next));return items[next];};
 function setTheme(mode){
  const actual=mode==="auto"?chooseDifferent(themes,"sagi-last-theme"):mode==="dark"?"midnight":mode==="light"?"ice":mode==="default"?"aurora":mode;
  document.body.dataset.theme=actual;
  if(themeSelect)themeSelect.value=mode;
 }
 const saved=localStorage.getItem("sagi-theme")||"auto";
 setTheme(saved);
 const bg=chooseDifferent(backgrounds,"sagi-last-background");
 const wallpaper='url("'+bg+'")';
 document.documentElement.style.setProperty("--refresh-background",wallpaper);
 document.documentElement.style.setProperty("--water-wallpaper",wallpaper);
 document.body.style.setProperty("--scene-image",'url("'+bg+'")');
 if(hero)hero.style.setProperty("--hero-scene",'url("'+bg+'")');
 const fontStyles=[["DM Sans","Playfair Display"],["Outfit","Space Grotesk"],["Manrope","DM Sans"],["Plus Jakarta Sans","Playfair Display"]];
 const font=chooseDifferent(fontStyles,"sagi-last-font");
 document.documentElement.style.setProperty("--ui-font",'"'+font[0]+'",sans-serif');
 document.documentElement.style.setProperty("--display-font",'"'+font[1]+'",serif');
 document.body.dataset.fontMood=font[0].toLowerCase().replaceAll(" ","-");
 themeSelect?.addEventListener("change",()=>{localStorage.setItem("sagi-theme",themeSelect.value);setTheme(themeSelect.value);});
 const languageSelect=byId("languageMode"),defaultLang=localStorage.getItem("sagi-language")||"en-IN";
 const dictionaries={
 "en-IN":{"Get Started ↗":"Get Started ↗","CHOOSE YOUR ACCESS":"CHOOSE YOUR ACCESS","MEET YOUR AI COMPANION":"MEET YOUR AI COMPANION","SAGI SPEAKS":"SAGI SPEAKS"},
 "bn":{"Get Started ↗":"শুরু করুন ↗","CHOOSE YOUR ACCESS":"আপনার পরিকল্পনা বেছে নিন","MEET YOUR AI COMPANION":"আপনার AI সঙ্গীর সঙ্গে পরিচিত হন","SAGI SPEAKS":"সাগি বলছে"},
 "hi":{"Get Started ↗":"शुरू करें ↗","CHOOSE YOUR ACCESS":"अपना प्लान चुनें","MEET YOUR AI COMPANION":"अपने AI साथी से मिलें","SAGI SPEAKS":"सागी कहती है"},
 "sat-Olck":{"Get Started ↗":"ᱮᱦᱚᱵ ᱢᱮ ↗","CHOOSE YOUR ACCESS":"ᱟᱢᱟᱜ ᱯᱞᱟᱱ ᱵᱟᱪᱷᱟᱣ ᱢᱮ","MEET YOUR AI COMPANION":"ᱟᱢᱟᱜ AI ᱥᱟᱶ ᱵᱟᱰᱟᱭ ᱢᱮ","SAGI SPEAKS":"Sagi ᱨᱚᱲᱮᱫᱟ"}
 };
 function applyLanguage(code){const dict=dictionaries[code]||dictionaries["en-IN"];document.documentElement.lang=code;document.querySelectorAll("a,button,.eyebrow").forEach(el=>{const key=el.dataset.defaultText||(el.dataset.defaultText=el.textContent.trim());if(dict[key])el.textContent=dict[key];});if(languageSelect)languageSelect.value=code;}
 if(languageSelect){applyLanguage(defaultLang);languageSelect.addEventListener("change",()=>{localStorage.setItem("sagi-language",languageSelect.value);applyLanguage(languageSelect.value);});}
 // Floating image menu and settings panel.
 const menu=byId("menuToggle"),menuPanel=byId("navMenuPanel");
 const closeMenu=()=>{if(menuPanel)menuPanel.hidden=true;menu?.setAttribute("aria-expanded","false");};
 menu?.addEventListener("click",()=>{const opening=Boolean(menuPanel?.hidden);if(menuPanel)menuPanel.hidden=!opening;menu.setAttribute("aria-expanded",String(opening));});
 menuPanel?.querySelectorAll("a").forEach(a=>a.addEventListener("click",closeMenu));
 document.addEventListener("click",event=>{if(menuPanel&&!menuPanel.hidden&&!event.target.closest(".nav-menu-wrap"))closeMenu();});
 document.addEventListener("keydown",event=>{if(event.key==="Escape")closeMenu();});
 byId("navSettingsLink")?.addEventListener("click",()=>{const p=byId("settingsPanel");if(p)p.hidden=false;});
 byId("settingsToggle")?.addEventListener("click",()=>{location.hash="#screen-settings";});
 byId("settingsClose")?.addEventListener("click",()=>{location.hash="#screen-home";});
 // Ask Sagi knowledge assistant.
 const messages=byId("chatMessages"),input=byId("sagiChatInput"),chat=byId("chatPanel");
 byId("chatLauncher")?.addEventListener("click",()=>{chat.hidden=!chat.hidden;byId("chatLauncher").setAttribute("aria-expanded",String(!chat.hidden));if(!chat.hidden)input?.focus();});
 byId("chatClose")?.addEventListener("click",()=>{chat.hidden=true;byId("chatLauncher")?.setAttribute("aria-expanded","false");byId("chatLauncher")?.focus();});
 const knowledge=[
  [/saga|sagi|ᱥᱟᱜᱟ|ᱥᱟᱜᱤ/i,"ᱥᱟᱜᱟ-ᱥᱟᱜᱤ AI ᱫᱚ cyberXCode ᱨᱮᱭᱟᱜ ᱯᱨᱚᱡᱮᱠᱴ ᱠᱟᱱᱟ᱾ It is a community-centred AI initiative to preserve and share Santal language, culture, history and community knowledge. Everyone is welcome."],
  [/mission|vision|goal|purpose|ᱞᱟᱹᱠᱛᱤ/i,"ᱥᱟᱜᱟ-ᱥᱟᱜᱤ ᱨᱮᱭᱟᱜ ᱞᱟᱹᱠᱛᱤ ᱫᱚ ᱥᱟᱱᱛᱟᱲ ᱯᱟᱹᱨᱥᱤ, ᱥᱚᱢᱟᱡ ᱟᱨ ᱤᱛᱤᱦᱟᱹᱥ ᱵᱟᱹᱧᱪᱟᱣ ᱟᱨ ᱯᱟᱥᱱᱟᱣ᱾ The long-term vision includes AI chat, learning, creative tools and supported task automation; some are future goals."],
  [/baha/i,"Baha Parab is associated with flowers, renewal and the relationship between the community and nature. Customs and dates can differ across Santal villages; Sagi should share local knowledge with respect, not present one village's practice as universal."],
  [/sohrai/i,"Sohrai is a harvest and cattle-related celebration in many communities, with home decoration, art, gratitude and family traditions. The exact rituals differ by region and household."],
  [/sarhul/i,"Sarhul is a spring festival observed by several Adivasi communities, including Oraon and Munda communities; Santal practices and names can differ. Ask about the specific village or tradition for a more accurate explanation."],
  [/song|dance|music|ᱱᱟᱪ|ᱥᱮᱨᱮᱧ/i,"Santal songs and dances carry community memory, seasonal rhythms, relationships and celebration. If you share a song name or local context, I can help explain its meaning without claiming every version is the same."],
  [/culture|santal|santhal|festival|ᱥᱚᱢᱟᱡ/i,"ᱥᱟᱱᱛᱟᱲ ᱥᱚᱢᱟᱡ, Baha, Sohrai, Sarhul, ᱱᱟᱪ, ᱥᱮᱨᱮᱧ, ᱨᱤᱣᱟᱹᱡ, ᱯᱟᱹᱨᱥᱤ ᱟᱨ ᱤᱛᱤᱦᱟᱹᱥ ᱵᱟᱵᱚᱛ ᱤᱧ ᱥᱟᱦᱟᱭ ᱠᱟᱛᱮᱫᱟ᱾ Customs vary by place and family; tell me the village or topic to narrow it down."],
  [/plan|price|₹|lifetime|ᱯᱞᱟᱱ/i,"Plans: 1 Month ₹199, 3 Months ₹499, 6 Months ₹899, 1 Year ₹1,499, 2 Years ₹2,199, 3 Years ₹2,699 and Lifetime ₹3,000."],
  [/payment|pay|qr|upi|ᱯᱮᱢᱮᱱᱴ/i,"ᱯᱮᱢᱮᱱᱴ ᱫᱚ UPI QR ᱛᱮ ᱦᱩᱭᱩᱜᱼᱟ᱾ Admin checks payments manually. QR scan or screenshot does not automatically activate a license; wait for approval."],
  [/premium|50 credit|₹50/i,"₹50 Premium add-on gives 50 shared credits for supported Premium AI chat and image-generation actions. It is not unlimited and is tied to the main license validity."],
  [/whatsapp|bot|command/i,"SAGA-SAGI WhatsApp Bot includes AI chat, everyday commands, group tools, moderation, autoreplies and owner controls, depending on the enabled release. The WhatsApp connection runs on Termux or a VPS; Vercel hosts the website and APIs."],
  [/license|serial|activate|verify/i,"Registration and verification use your name, WhatsApp number and Serial Number. IMEI is not required. Payment is manually reviewed by the admin before license activation."],
  [/cyber.?x.?code|cyberx|developer|creator/i,"cyberXCode is the creator identity behind SAGA-SAGI, focusing on software development, web experiences, AI tools, automation, open-source learning and responsible technology."],
  [/entropy|cybersecurity|security/i,"ENTROPY UNIT is a cyber-awareness and digital-safety initiative focused on cybersecurity education, scam awareness, practical skills and responsible technology."],
  [/linux|termux|android|coding|programming/i,"The learning vision includes beginner-friendly Linux and Termux guidance, Android terminal workflows, programming basics, debugging and open-source collaboration."],
  [/project|projects|about|ecosystem/i,"The cyberXCode ecosystem includes SAGA-SAGI AI, the SAGA-SAGI WhatsApp Bot, the license and Premium platform, ENTROPY UNIT cyber-awareness, Linux/Termux learning and software/automation experiments. Some features are roadmap goals, not live services yet."],
  [/contact|support|help/i,"For private account or payment support, contact cyberix.code@gmail.com."]
 ];
 function answer(q){const hit=knowledge.find(([re])=>re.test(q));return hit?hit[1]:"ᱡᱚᱦᱟᱨ! ᱤᱧ Sagi ᱠᱟᱱᱟ᱾ Ask me about SAGA-SAGI, Santal culture, plans, payment, Premium, WhatsApp Bot, Serial Number, cyberXCode or ENTROPY UNIT. For account-specific help, contact cyberix.code@gmail.com.";}
 function send(q){if(!q?.trim()||!messages)return;const user=document.createElement("div");user.className="user-message";user.textContent=q;messages.append(user);const reply=document.createElement("div");reply.className="sagi-message";reply.textContent=answer(q);messages.append(reply);messages.scrollTop=messages.scrollHeight;}
 byId("sagiChatForm")?.addEventListener("submit",e=>{e.preventDefault();send(input.value);input.value="";});
 document.querySelectorAll(".chat-suggestions button").forEach(b=>b.addEventListener("click",()=>send(b.dataset.question||b.textContent)));
 // Dust-particle transition for Sagi's full-body welcome portrait on scroll.
 const portrait=byId("sagiWelcomePortrait"),canvas=document.querySelector(".sagi-dust-canvas");
 if(hero&&portrait&&canvas&&!reduce){
  const ctx=canvas.getContext("2d",{willReadFrequently:true});let particles=[],ready=false,progress=0,raf=0;
  const resize=()=>{const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,1.5);canvas.width=Math.max(1,Math.round(r.width*d));canvas.height=Math.max(1,Math.round(r.height*d));ctx.setTransform(d,0,0,d,0,0);};
  const build=()=>{const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!portrait.naturalWidth)return;const src=document.createElement("canvas"),sc=src.getContext("2d",{willReadFrequently:true});src.width=150;src.height=Math.round(150*portrait.naturalHeight/portrait.naturalWidth);sc.drawImage(portrait,0,0,src.width,src.height);const px=sc.getImageData(0,0,src.width,src.height).data,scale=Math.min(w/src.width,h/src.height),ox=(w-src.width*scale)/2,oy=h-src.height*scale;particles=[];for(let y=0;y<src.height;y+=3)for(let x=0;x<src.width;x+=3){const k=(y*src.width+x)*4,a=px[k+3];if(a<80)continue;const angle=Math.random()*Math.PI*2;particles.push({x:ox+x*scale,y:oy+y*scale,dx:Math.cos(angle)*(25+Math.random()*90),dy:-30-Math.random()*160,r:.5+Math.random()*1.2,a:a/255,c:"rgba("+px[k]+","+px[k+1]+","+px[k+2]+",",seed:Math.random()*7});}ready=true;draw();};
  const draw=()=>{if(!ready)return;const w=canvas.clientWidth,h=canvas.clientHeight;ctx.clearRect(0,0,w,h);for(const p of particles){const e=progress*progress*(3-2*progress),x=p.x+p.dx*e+Math.sin(p.seed+e*5)*10*e,y=p.y+p.dy*e,alpha=p.a*Math.min(1,progress*2.2)*Math.max(0,1-progress);if(alpha<.025)continue;ctx.fillStyle=p.c+alpha+")";ctx.beginPath();ctx.arc(x,y,p.r,0,Math.PI*2);ctx.fill();}};
  const update=()=>{raf=0;const r=hero.getBoundingClientRect();progress=Math.max(0,Math.min(1,-r.top/(Math.max(hero.offsetHeight,innerHeight)*.72)));portrait.style.opacity=String(Math.max(0,1-progress*1.2));draw();};
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(update);};
  if(portrait.complete)build();else portrait.addEventListener("load",build,{once:true});
  addEventListener("scroll",schedule,{passive:true});addEventListener("resize",()=>{resize();schedule();},{passive:true});resize();schedule();
 }
 // Reveal cards as they enter view.
 if(!reduce&&"IntersectionObserver" in window){const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add("is-visible");observer.unobserve(e.target);}}),{threshold:.12});document.querySelectorAll(".plan-card,.screen-card,.culture-mini").forEach((el,i)=>{el.style.transitionDelay=(i%6)*45+"ms";observer.observe(el);});}
});

/* Crystal interaction: subtle pointer tilt and touch feedback */
(function(){
 const reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 if(reduce)return;
 const targets=document.querySelectorAll(".plan-card,.screen-card,.contact-button,.quick-license,.verify-panel,.register-panel,.premium-copy,.premium-art,.ai-feature");
 targets.forEach(el=>{
  el.addEventListener("pointermove",ev=>{
   if(ev.pointerType!=="mouse")return;
   const r=el.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width-.5,y=(ev.clientY-r.top)/r.height-.5;
   el.style.setProperty("--crystal-x",(x*100).toFixed(1)+"%");
   el.style.setProperty("--crystal-y",(y*100).toFixed(1)+"%");
   if(el.classList.contains("plan-card")||el.classList.contains("screen-card"))el.style.transform="perspective(900px) translateY(-6px) rotateX("+(-y*4).toFixed(2)+"deg) rotateY("+(x*5).toFixed(2)+"deg)";
  });
  el.addEventListener("pointerleave",()=>{el.style.transform="";});
  el.addEventListener("pointerdown",()=>{el.classList.add("crystal-pressed");});
  ["pointerup","pointercancel"].forEach(type=>el.addEventListener(type,()=>el.classList.remove("crystal-pressed")));
 });
})();

// Small global helper used by the quick-license form.
function copySerialToRegister(){const v=document.getElementById("quickSerial")?.value.trim();if(!v){document.getElementById("quickSerial")?.focus();return;}const target=document.getElementById("rSerial");if(target)target.value=v;document.getElementById("register")?.scrollIntoView({behavior:"smooth"});}

/* Page loader and animated intro are intentionally disabled during customization. */



/* Multi-screen app navigation. Existing forms and API workflows stay in place. */
document.addEventListener("DOMContentLoaded",()=>{
 const main=document.querySelector("main");
 if(!main||document.getElementById("screen-home"))return;
 const screenDefs=[
  {id:"home",title:"Home",sections:["home"]},
  {id:"account",title:"Register / Verify",sections:["verify","register"]},
  {id:"plans",title:"Plans & Pricing",sections:["pricing","premium"]},
  {id:"about",title:"About SAGA-SAGI",sections:["sagi-ai","screens"]},
  {id:"help",title:"Help & Contact",sections:["contact"]},
  {id:"settings",title:"Settings",sections:[]},
  {id:"status",title:"Status",sections:[]}
 ];
 const screens={};
 screenDefs.forEach(def=>{
  const panel=document.createElement("div");
  panel.className="app-screen";
  panel.id="screen-"+def.id;
  panel.dataset.screen=def.id;
  panel.setAttribute("aria-label",def.title);
  if(def.id==="settings"){
   const heading=document.createElement("header");
   heading.className="screen-intro";
   heading.innerHTML='<div class="eyebrow">PERSONALIZE YOUR EXPERIENCE</div><h1>App <em>Settings</em></h1><p>Choose your preferred language and visual appearance.</p>';
   panel.append(heading);
   const settings=byId("settingsPanel");
   if(settings){settings.hidden=false;panel.append(settings);}
  }else if(def.id==="status"){
   const status=byId("statusPanel");
   if(status)panel.append(status);
  }
  main.append(panel);screens[def.id]=panel;
 });
 screenDefs.forEach(def=>def.sections.forEach(id=>{
  const section=byId(id);if(section)screens[def.id].append(section);
 }));
 const routeMap={home:"home",pricing:"plans",premium:"plans","sagi-ai":"about",screens:"about",contact:"help",help:"help",verify:"account",register:"account"};
 const route=()=>{
  const raw=(location.hash||"#screen-home").slice(1);
  const legacy=routeMap[raw];
  const id=raw.startsWith("screen-")?raw.slice(7):(legacy||"home");
  const active=screens[id]?id:"home";
  Object.entries(screens).forEach(([key,node])=>{
   const on=key===active;node.classList.toggle("is-active",on);node.setAttribute("aria-hidden",String(!on));
  });
  document.querySelectorAll("[data-screen-link]").forEach(link=>{
   const on=link.dataset.screenLink===active;link.classList.toggle("is-current",on);if(on)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
  });
  document.body.dataset.activeScreen=active;
  if(legacy){requestAnimationFrame(()=>byId(raw)?.scrollIntoView({behavior:"smooth",block:"start"}));}
  else window.scrollTo({top:0,behavior:"smooth"});
  const toggle=byId("menuToggle");toggle?.setAttribute("aria-expanded","false");
  const menuPanel=byId("navMenuPanel");if(menuPanel)menuPanel.hidden=true;
 };
 document.querySelectorAll('a[href^="#"]').forEach(link=>{
  link.addEventListener("click",()=>{
   const target=(link.getAttribute("href")||"").slice(1);
   if(routeMap[target]||target.startsWith("screen-"))setTimeout(route,0);
  });
 });
 window.addEventListener("hashchange",route);
 route();
});

/* FAQ navigation opens Sagi help without changing the app screen structure. */
document.addEventListener("DOMContentLoaded",()=>{document.querySelectorAll("[data-open-faq]").forEach(link=>link.addEventListener("click",()=>document.getElementById("chatLauncher")?.click()));});


/* Extreme elastic drag: delegated pointer tracking, full travel, and directional shape deformation. */
(function initRubberButtonPhysics(){
  if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const selector="button,.button,.nav-image-link,.nav-text-link,.nav-menu-item,.menu-toggle,[role='button']";
  let active=null;
  const finish=event=>{
    if(!active||(event.pointerId!==undefined&&event.pointerId!==active.pointerId))return;
    const el=active.el;
    active=null;
    el.classList.remove("rubber-pressed","rubber-dragging");
    el.classList.add("rubber-return");
    el.style.setProperty("--rubber-x","0px");
    el.style.setProperty("--rubber-y","0px");
    el.style.setProperty("--rubber-sx","1");
    el.style.setProperty("--rubber-sy","1");
    el.style.setProperty("--rubber-angle","0deg");
    window.setTimeout(()=>el.classList.remove("rubber-return"),950);
  };
  document.addEventListener("pointerdown",event=>{
    const el=event.target.closest?.(selector);
    if(!el||active||(event.pointerType==="mouse"&&event.button!==0))return;
    active={el,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY};
    el.classList.remove("rubber-return");
    el.classList.add("rubber-pressed");
    try{el.setPointerCapture(event.pointerId)}catch(_){}
    if(event.cancelable)event.preventDefault();
  },true);
  window.addEventListener("pointermove",event=>{
    if(!active||event.pointerId!==active.pointerId)return;
    const {el,startX,startY}=active;
    const dx=event.clientX-startX,dy=event.clientY-startY;
    const distance=Math.hypot(dx,dy);
    if(distance>4){
      el.classList.remove("rubber-pressed");
      el.classList.add("rubber-dragging");
      el.dataset.rubberDragged="true";
    }
    /* No travel cap: button position follows the pointer 1:1. Shape elongates along pull direction. */
    const stretch=1+distance/48;
    const squeeze=Math.max(.12,1-distance/420);
    const angle=distance>1?Math.atan2(dy,dx)*180/Math.PI:0;
    el.style.setProperty("--rubber-x",dx.toFixed(1)+"px");
    el.style.setProperty("--rubber-y",dy.toFixed(1)+"px");
    el.style.setProperty("--rubber-sx",stretch.toFixed(3));
    el.style.setProperty("--rubber-sy",squeeze.toFixed(3));
    el.style.setProperty("--rubber-angle",angle.toFixed(2)+"deg");
  },{capture:true,passive:true});
  document.addEventListener("click",event=>{
    const el=event.target.closest?.(selector);
    if(el?.dataset.rubberDragged==="true"){
      event.preventDefault();
      event.stopImmediatePropagation();
      el.dataset.rubberDragged="false";
    }
  },true);
  window.addEventListener("pointerup",finish,true);
  window.addEventListener("pointercancel",finish,true);
})();
/* Random, colourful twinkle stars. */
(function initTwinkleStars(){
  const start=()=>{
    if(document.querySelector(".twinkle-stars-layer"))return;
    const layer=document.createElement("div");
    layer.className="twinkle-stars-layer";
    layer.setAttribute("aria-hidden","true");
    const starImages=["/assets/twinkle/twinkle1.png"];
    const count=38;
    for(let i=0;i<count;i++){
      const star=document.createElement("img");
      star.className="twinkle-star";
      star.alt="";
      star.decoding="async";
      star.draggable=false;
      star.src=starImages[i%starImages.length];
      star.style.left=(Math.random()*96+2)+"%";
      star.style.top=(Math.random()*94+3)+"%";
      const size=9+Math.random()*24;
      star.style.width=size+"px";
      star.style.height=size+"px";
      star.style.setProperty("--twinkle-delay",(-Math.random()*7)+"s");
      star.style.setProperty("--twinkle-duration",(1.5+Math.random()*3.8)+"s");
      star.style.setProperty("--twinkle-peak",(0.72+Math.random()*.28).toFixed(2));
      star.style.setProperty("--twinkle-hue",Math.floor(Math.random()*360)+"deg");
      star.style.setProperty("--twinkle-glow",Math.floor(Math.random()*360)+"deg");
      layer.appendChild(star);
    }
    document.body.appendChild(layer);
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();


/* Always-on aurora atmosphere and upward-floating jelly bubbles. */
(function initAuroraAndJellyBubbles(){
  const start=()=>{
    if(!document.querySelector(".aurora-screen")){
      const aurora=document.createElement("div");
      aurora.className="aurora-screen";
      aurora.setAttribute("aria-hidden","true");
      document.body.appendChild(aurora);
    }
    if(!document.querySelector(".jelly-bubbles-layer")){
      const layer=document.createElement("div");
      layer.className="jelly-bubbles-layer";
      layer.setAttribute("aria-hidden","true");
      const bubbleImages=[
        "/assets/bubble/bubble1.png","/assets/bubble/bubble2.png",
        "/assets/bubble/bubble3.png","/assets/bubble/bubble4.png",
        "/assets/bubble/bubble5.png","/assets/bubble/bubble6.png"
      ];
      const count=18;
      for(let i=0;i<count;i++){
        const bubble=document.createElement("img");
        bubble.className="jelly-bubble";
        bubble.src=bubbleImages[i%bubbleImages.length];
        bubble.alt="";
        bubble.draggable=false;
        bubble.style.setProperty("--bubble-x",(Math.random()*96+2).toFixed(2)+"%");
        bubble.style.setProperty("--bubble-size",(28+Math.random()*20).toFixed(0)+"px");
        bubble.style.setProperty("--bubble-duration",(42+Math.random()*26).toFixed(2)+"s");
        bubble.style.setProperty("--bubble-delay",(-Math.random()*68).toFixed(2)+"s");
        layer.appendChild(bubble);
      }
      document.body.appendChild(layer);
    }
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();


/* Touch interaction: water ripple rings plus many tiny bubbles at the contact point. */
(function initTouchWaterEffects(){
  const start=()=>{
    if(document.querySelector(".touch-water-layer"))return;
    const layer=document.createElement("div");
    layer.className="touch-water-layer";
    layer.setAttribute("aria-hidden","true");
    document.body.appendChild(layer);
    const images=[
      "/assets/bubble/bubble1.png","/assets/bubble/bubble2.png",
      "/assets/bubble/bubble3.png","/assets/bubble/bubble4.png",
      "/assets/bubble/bubble5.png","/assets/bubble/bubble6.png"
    ];
    let lastTouch=0;
    document.addEventListener("pointerdown",event=>{
      if(event.pointerType!=="touch"&&event.pointerType!=="pen")return;
      const now=performance.now();
      if(now-lastTouch<90)return;
      lastTouch=now;
      const x=event.clientX,y=event.clientY;
      const addRipple=className=>{
        const ring=document.createElement("span");
        ring.className="touch-water-ripple"+(className?" "+className:"");
        ring.style.setProperty("--touch-x",x+"px");
        ring.style.setProperty("--touch-y",y+"px");
        layer.appendChild(ring);
        ring.addEventListener("animationend",()=>ring.remove(),{once:true});
      };
      addRipple("");
      addRipple("ripple-two");
      const count=18;
      for(let i=0;i<count;i++){
        const bubble=document.createElement("img");
        const angle=(Math.PI*2*i/count)+(Math.random()-.5)*.55;
        const distance=42+Math.random()*105;
        bubble.className="touch-bubble";
        bubble.src=images[Math.floor(Math.random()*images.length)];
        bubble.alt="";
        bubble.draggable=false;
        bubble.style.setProperty("--touch-x",x+"px");
        bubble.style.setProperty("--touch-y",y+"px");
        bubble.style.setProperty("--touch-size",(7+Math.random()*12).toFixed(1)+"px");
        bubble.style.setProperty("--touch-dx",(Math.cos(angle)*distance).toFixed(1)+"px");
        bubble.style.setProperty("--touch-dy",(-45-Math.random()*125).toFixed(1)+"px");
        bubble.style.setProperty("--touch-duration",(1.05+Math.random()*.8).toFixed(2)+"s");
        bubble.style.animationDelay=(Math.random()*.18).toFixed(2)+"s";
        layer.appendChild(bubble);
        bubble.addEventListener("animationend",()=>bubble.remove(),{once:true});
      }
    },{passive:true});
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start,{once:true});
  else start();
})();
