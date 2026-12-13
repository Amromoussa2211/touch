import puppeteer from "puppeteer-core";
const BASE = process.env.BASE || "https://touch-eight-orpin.vercel.app";
const HOST = new URL(BASE).hostname;
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-gpu","--hide-scrollbars"],defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p=await b.newPage();
async function login(phone){
  await p.goto(BASE+"/login",{waitUntil:"networkidle2"});
  await p.evaluate(()=>{const i=document.querySelector('input[name="phone"]'); if(i){i.value="";i.dispatchEvent(new Event("input",{bubbles:true}));}});
  await p.type('input[name="phone"]',phone,{delay:10});
  await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click());
  await p.waitForSelector('input[maxlength="1"]',{timeout:30000});
  const code=await p.evaluate(()=>document.body.innerText.match(/(\d{6})/)?.[1]??"");
  await p.focus('input[maxlength="1"]'); await p.keyboard.type(code,{delay:15});
  await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click()); await sleep(3000);
  console.log("logged in as", phone);
}
await login("01000002001");
async function probe(route, locale, tag){
  await p.setCookie({name:"touch_locale",value:locale,domain:HOST,path:"/"});
  await p.setCookie({name:"touch_theme",value:"light",domain:HOST,path:"/"});
  await p.goto(BASE+route,{waitUntil:"networkidle2"}); await sleep(2500);
  const before = await p.evaluate(()=>{
    const txt=document.body.innerText;
    const heads=[...document.querySelectorAll("h1,h2,h3")].map(e=>e.innerText.trim());
    const clickables=[...document.querySelectorAll("a,button,[role=button]")].map(e=>e.innerText.trim()).filter(Boolean);
    const revHeads = heads.filter(h=>/تقييم|مراجعة|review/i.test(h));
    const more = clickables.filter(t=>/مزيد|المزيد|كل التقييمات|more|all review/i.test(t));
    return {heads, revHeads, more, reviewish: clickables.filter(t=>/تقييم|review/i.test(t)), sh:document.body.scrollHeight};
  });
  // scroll to the reviews block if present
  const scrolled = await p.evaluate(()=>{
    const el=[...document.querySelectorAll("h2,h3")].find(e=>/تقييم|review/i.test(e.innerText));
    if(el){ window.scrollTo(0, el.getBoundingClientRect().top+window.scrollY-140); return true;} return false;
  });
  await sleep(900);
  await p.screenshot({path:`/downloads/live-${tag}-${locale}.png`,captureBeyondViewport:false});
  console.log(tag, locale, JSON.stringify({foundReviewsHeading:scrolled, revHeads:before.revHeads, more:before.more, reviewish:before.reviewish, sh:before.sh}));
  return before;
}
await probe("/salon/nour-freelance","ar","stylist");
await probe("/salon/nour-freelance","en","stylist");
await probe("/salon/layla-beauty","ar","salon");
await probe("/salon/layla-beauty","en","salon");
await b.close();
