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
await p.setCookie({name:"touch_locale",value:"ar",domain:HOST,path:"/"});
await p.setCookie({name:"touch_theme",value:"light",domain:HOST,path:"/"});

// 1. stylist page: header count + see-all link
await p.goto(BASE+"/salon/nour-freelance",{waitUntil:"networkidle2"}); await sleep(2500);
const before = await p.evaluate(()=>{
  const t=document.body.innerText;
  const m=t.match(/([\d.]+)\s*\n?\s*(\d+)\s*تقييم/);
  const links=[...document.querySelectorAll("a")].map(a=>({t:a.innerText.trim(),h:a.getAttribute("href")})).filter(l=>/تقييم/.test(l.t));
  return {header:m?m.slice(0,3):null, links};
});
console.log("stylist before:", JSON.stringify(before));
await p.evaluate(()=>{const el=[...document.querySelectorAll("h2")].find(e=>/آخر التقييمات/.test(e.innerText)); if(el) window.scrollTo(0, el.getBoundingClientRect().top+window.scrollY-140);});
await sleep(700); await p.screenshot({path:"/downloads/rv-1-stylist-page.png",captureBeyondViewport:false});

// 2. all reviews page
const seeAll = await p.$('a[href="/salon/nour-freelance/reviews"]');
if (seeAll) { await Promise.all([p.waitForNavigation({waitUntil:"networkidle2"}), seeAll.click()]); } else { await p.goto(BASE+"/salon/nour-freelance/reviews",{waitUntil:"networkidle2"}); }
await sleep(2200);
const allCount = await p.evaluate(()=>document.body.innerText.match(/(\d+)\s*تقييم/)?.[1]);
console.log("all-reviews page count:", allCount, "url:", p.url());
await p.screenshot({path:"/downloads/rv-2-all-list.png",captureBeyondViewport:false});

// 3. bookings -> rate
await p.goto(BASE+"/bookings",{waitUntil:"networkidle2"}); await sleep(2500);
const rate = await p.evaluate(()=>{const a=[...document.querySelectorAll("a")].find(a=>/^قيّمي$/.test(a.innerText.trim())); return a?a.getAttribute("href"):null;});
console.log("rate link:", rate);
await p.evaluate(()=>{const a=[...document.querySelectorAll("a")].find(a=>/^قيّمي$/.test(a.innerText.trim())); if(a) window.scrollTo(0, a.getBoundingClientRect().top+window.scrollY-500);});
await sleep(600); await p.screenshot({path:"/downloads/rv-3-bookings-rate.png",captureBeyondViewport:false});

await p.goto(BASE+rate,{waitUntil:"networkidle2"}); await sleep(2200);
await p.screenshot({path:"/downloads/rv-4-form.png",captureBeyondViewport:false});

// choose 4 stars and write text
await p.evaluate(()=>{const labels=[...document.querySelectorAll('label')]; const four=labels.find(l=>l.querySelector('input[value="4"]')); if(four) four.click();});
await p.type('textarea[name="text"]',"الخدمة كانت ممتازة والميعاد مظبوط، هرجع تاني.",{delay:10});
await sleep(300);
await p.screenshot({path:"/downloads/rv-5-form-filled.png",captureBeyondViewport:false});
await Promise.all([
  p.waitForNavigation({waitUntil:"networkidle2",timeout:30000}).catch(()=>{}),
  p.evaluate(()=>[...document.querySelectorAll("button")].find(b=>/إرسال التقييم/.test(b.innerText))?.click()),
]);
await sleep(2600);
console.log("after submit url:", p.url());
const after = await p.evaluate(()=>{
  const t=document.body.innerText;
  const m=t.match(/([\d.]+)\s*\n?\s*(\d+)\s*تقييم/);
  return {header:m?m.slice(0,3):null, hasText:/الخدمة كانت ممتازة والميعاد/.test(t)};
});
console.log("stylist after:", JSON.stringify(after));
await p.evaluate(()=>{const el=[...document.querySelectorAll("h2")].find(e=>/آخر التقييمات/.test(e.innerText)); if(el) window.scrollTo(0, el.getBoundingClientRect().top+window.scrollY-140);});
await sleep(700); await p.screenshot({path:"/downloads/rv-6-after.png",captureBeyondViewport:false});

// 4. my reviews
await p.goto(BASE+"/reviews",{waitUntil:"networkidle2"}); await sleep(2200);
await p.screenshot({path:"/downloads/rv-7-my-reviews.png",captureBeyondViewport:false});
console.log("my reviews has text:", await p.evaluate(()=>/الخدمة كانت ممتازة/.test(document.body.innerText)));

// 5. layla full list + pagination
await p.goto(BASE+"/salon/layla-beauty/reviews",{waitUntil:"networkidle2"}); await sleep(2400);
const layla = await p.evaluate(()=>({count:document.body.innerText.match(/(\d+)\s*تقييم/)?.[1], more:!!document.body.innerText.match(/عرض المزيد/)}));
console.log("layla reviews page:", JSON.stringify(layla));
await p.screenshot({path:"/downloads/rv-8-layla-list.png",captureBeyondViewport:false});
await b.close();
