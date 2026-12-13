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
await login("01000002008");
await p.setCookie({name:"touch_locale",value:"ar",domain:HOST,path:"/"});
await p.setCookie({name:"touch_theme",value:"light",domain:HOST,path:"/"});
await p.goto(BASE+"/bookings",{waitUntil:"networkidle2"}); await sleep(2400);
const href = await p.evaluate(()=>{const a=[...document.querySelectorAll("a")].find(a=>/^قيّمي$/.test(a.innerText.trim())); return a?a.getAttribute("href"):null;});
console.log("rate href:", href);
if(!href){ await b.close(); process.exit(0); }
await p.goto(BASE+href,{waitUntil:"networkidle2"}); await sleep(2000);
// pick 3 stars, then screenshot to see filled stars
await p.evaluate(()=>document.querySelector('#star-3')?.click());
await sleep(300);
await p.screenshot({path:"/downloads/rv-9-stars-3.png",captureBeyondViewport:false});
await p.type('textarea[name="text"]',"منيكير مرتب جداً والمكان نضيف، تجربة حلوة.",{delay:8});
await Promise.all([
  p.waitForNavigation({waitUntil:"networkidle2",timeout:30000}).catch(()=>{}),
  p.evaluate(()=>[...document.querySelectorAll("button")].find(b=>/إرسال التقييم/.test(b.innerText))?.click()),
]);
await sleep(2400);
console.log("after url:", p.url());
const info = await p.evaluate(()=>({count:document.body.innerText.match(/(\d+)\s*تقييم/)?.[1], text:/منيكير مرتب جداً/.test(document.body.innerText)}));
console.log("provider page:", JSON.stringify(info));
await p.evaluate(()=>{const el=[...document.querySelectorAll("h2")].find(e=>/آخر التقييمات/.test(e.innerText)); if(el) window.scrollTo(0, el.getBoundingClientRect().top+window.scrollY-140);});
await sleep(700);
await p.screenshot({path:"/downloads/rv-10-after2.png",captureBeyondViewport:false});
// english view of the same page reviews block
await p.setCookie({name:"touch_locale",value:"en",domain:HOST,path:"/"});
await p.goto(BASE+"/reviews",{waitUntil:"networkidle2"}); await sleep(2000);
await p.screenshot({path:"/downloads/rv-11-my-reviews-en.png",captureBeyondViewport:false});
await b.close();
