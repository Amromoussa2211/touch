import puppeteer from "puppeteer-core";
const BASE="http://127.0.0.1:3100"; const HOST="127.0.0.1";
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-gpu","--hide-scrollbars"],defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p=await b.newPage();
async function login(phone){
  await p.goto(BASE+"/login",{waitUntil:"networkidle0"});
  await p.evaluate(()=>{const i=document.querySelector('input[name="phone"]'); if(i){i.value="";i.dispatchEvent(new Event("input",{bubbles:true}));}});
  await p.type('input[name="phone"]',phone,{delay:8});
  await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click());
  await p.waitForSelector('input[maxlength="1"]',{timeout:25000});
  const code=await p.evaluate(()=>document.body.innerText.match(/(\d{6})/)?.[1]??"");
  await p.focus('input[maxlength="1"]'); await p.keyboard.type(code,{delay:15});
  await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click()); await sleep(2200);
}
await login("01000002001");
async function probe(route, locale, tag){
  await p.setCookie({name:"touch_locale",value:locale,domain:HOST,path:"/"});
  await p.setCookie({name:"touch_theme",value:"light",domain:HOST,path:"/"});
  await p.goto(BASE+route,{waitUntil:"networkidle2"}); await sleep(2600);
  const info = await p.evaluate(()=>{
    const heads=[...document.querySelectorAll("h1,h2,h3")].map(e=>e.innerText.trim());
    const revHead=[...document.querySelectorAll("h2,h3")].find(e=>/تقييم|مراجعة|review/i.test(e.innerText));
    let cards=0, sectionText="";
    if(revHead){
      const sec=revHead.closest("div")?.parentElement ?? revHead.parentElement;
      sectionText=sec.innerText.replace(/\n+/g," | ").slice(0,600);
      cards=[...sec.querySelectorAll("span")].filter(s=>/^\d\.\d$/.test(s.innerText.trim())).length;
    }
    const click=[...document.querySelectorAll("a,button,[role=button]")].map(e=>e.innerText.trim()).filter(Boolean);
    const more=click.filter(t=>/مزيد|المزيد|كل التقييمات|more|all review/i.test(t));
    const reviewish=click.filter(t=>/تقييم|مراجعة|review|قيّمي|rate/i.test(t));
    const forms=document.querySelectorAll("form").length;
    const inputs=document.querySelectorAll("textarea,input").length;
    const phones=(document.body.innerText.match(/(\+?\d[\d\s\-()]{8,}\d)/g)||[]).map(s=>s.trim());
    const hrefs=[...document.querySelectorAll("a[href]")].map(a=>a.getAttribute("href")).filter(h=>/wa\.me|tel:|whatsapp/i.test(h));
    return {heads, hasReviewsHeading: !!revHead, cards, sectionText, more, reviewish, forms, inputs, phones:[...new Set(phones)], hrefs:[...new Set(hrefs)]};
  });
  const scrolled = await p.evaluate(()=>{
    const el=[...document.querySelectorAll("h2,h3")].find(e=>/تقييم|مراجعة|review/i.test(e.innerText));
    if(el){ window.scrollTo(0, el.getBoundingClientRect().top+window.scrollY-160); return true;} return false;
  });
  await sleep(800);
  await p.screenshot({path:`/downloads/rev-${tag}-${locale}.png`,captureBeyondViewport:false});
  console.log("\n###", tag, locale, JSON.stringify(info));
  return info;
}
await probe("/salon/nour-freelance","ar","stylist");
await probe("/salon/nour-freelance","en","stylist");
await probe("/salon/layla-beauty","ar","salon");
await probe("/salon/layla-beauty","en","salon");
await probe("/account","ar","account");
await probe("/bookings","ar","bookings");
await b.close();
