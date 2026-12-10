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

function setWebsiteLanguage(language){
 if(!language)return;
 const attempt=()=>{const combo=document.querySelector(".goog-te-combo");if(combo){combo.value=language;combo.dispatchEvent(new Event("change"));return true;}return false;};
 if(attempt())return;
 let tries=0;const timer=setInterval(()=>{tries++;if(attempt()||tries>20)clearInterval(timer);},350);
}
document.addEventListener("DOMContentLoaded",()=>{const selector=document.getElementById("siteLanguage");if(selector)selector.addEventListener("change",()=>setWebsiteLanguage(selector.value));});


/* Sagi's welcome portrait dissolves into fine luminous dust as the visitor scrolls */
document.addEventListener("DOMContentLoaded",()=>{
 const hero=document.querySelector(".dashboard-hero");
 const portrait=document.getElementById("sagiWelcomePortrait");
 const canvas=document.querySelector(".sagi-dust-canvas");
 if(!hero||!portrait||!canvas||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
 const ctx=canvas.getContext("2d",{willReadFrequently:true});
 if(!ctx)return;
 let particles=[],ready=false,frame=0,raf=0,progress=0;
 const resize=()=>{
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,1.5);
  canvas.width=Math.max(1,Math.round(rect.width*dpr));canvas.height=Math.max(1,Math.round(rect.height*dpr));
  ctx.setTransform(dpr,0,0,dpr,0,0);
  if(particles.length)draw();
 };
 const build=()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const source=document.createElement("canvas"),sctx=source.getContext("2d",{willReadFrequently:true});
  source.width=220;source.height=Math.max(1,Math.round(220*portrait.naturalHeight/portrait.naturalWidth));
  sctx.drawImage(portrait,0,0,source.width,source.height);
  const pixels=sctx.getImageData(0,0,source.width,source.height).data;
  const scale=Math.min(w/source.width,h/source.height),dw=source.width*scale,dh=source.height*scale,ox=(w-dw)/2,oy=h-dh;
  particles=[];
  for(let y=0;y<source.height;y+=3)for(let x=0;x<source.width;x+=3){
   const k=(y*source.width+x)*4,a=pixels[k+3];if(a<90)continue;
   const px=ox+x*scale,py=oy+y*scale;
   const angle=(x*12.9898+y*78.233)%Math.PI*2;
   particles.push({x:px,y:py,r:Math.random()*1.35+.35,a:a/255,color:"rgba("+pixels[k]+","+pixels[k+1]+","+pixels[k+2]+",",dx:Math.cos(angle)*(25+Math.random()*95),dy:-25-Math.random()*145,drift:(Math.random()-.5)*36,seed:Math.random()*6.28});
  }
  ready=true;draw();
 };
 const draw=()=>{
  if(!ready)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;ctx.clearRect(0,0,w,h);
  const p=progress;
  for(const q of particles){
   const eased=p*p*(3-2*p),x=q.x+q.dx*eased+q.drift*eased+Math.sin(q.seed+eased*5)*eased*10,y=q.y+q.dy*eased;
   const alpha=q.a*Math.min(1,p*2.2)*Math.max(0,1-p*.9);
   if(alpha<.025)continue;
   ctx.fillStyle=q.color+alpha+")";ctx.beginPath();ctx.arc(x,y,q.r*(1-.35*p),0,Math.PI*2);ctx.fill();
   if(p>.08&&p<.94&&q.r>1.1){ctx.fillStyle="rgba(139,210,255,"+(alpha*.22)+")";ctx.fillRect(x-2,y-2,4,4);}
  }
 };
 const update=()=>{
  raf=0;
  const rect=hero.getBoundingClientRect(),vh=window.innerHeight;
  progress=Math.max(0,Math.min(1,(-rect.top)/(Math.max(hero.offsetHeight,vh)*.72)));
  if(progress>.015){portrait.style.opacity=String(Math.max(0,1-progress*1.2));draw();}
  else{portrait.style.opacity="1";ctx.clearRect(0,0,canvas.clientWidth,canvas.clientHeight);}
 };
 const schedule=()=>{if(!raf)raf=requestAnimationFrame(update);};
 if(portrait.complete&&portrait.naturalWidth)build();else portrait.addEventListener("load",build,{once:true});
 window.addEventListener("resize",()=>{resize();schedule()},{passive:true});
 window.addEventListener("scroll",schedule,{passive:true});
 resize();schedule();
});
