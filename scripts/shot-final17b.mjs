import puppeteer from "puppeteer-core";
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-gpu"],defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p=await b.newPage();
async function login(phone){
  await p.goto("http://127.0.0.1:3100/login",{waitUntil:"networkidle0"});
  await p.evaluate(()=>{const i=document.querySelector('input[name="phone"]'); if(i){i.value="";i.dispatchEvent(new Event("input",{bubbles:true}));}});
  await p.type('input[name="phone"]',phone,{delay:8});
  await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click());
  await p.waitForSelector('input[maxlength="1"]',{timeout:25000});
  const code=await p.evaluate(()=>document.body.innerText.match(/(\d{6})/)?.[1]??"");
  await p.focus('input[maxlength="1"]'); await p.keyboard.type(code,{delay:15});
  await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click()); await sleep(2200);
}
async function shot(file, path, locale, y){
  await p.setCookie({name:"touch_locale",value:locale,domain:"127.0.0.1",path:"/"});
  await p.setCookie({name:"touch_theme",value:"light",domain:"127.0.0.1",path:"/"});
  await p.goto("http://127.0.0.1:3100"+path,{waitUntil:"networkidle2"}); await sleep(3000);
  if (typeof y==="number") { await p.evaluate((yy)=>window.scrollTo(0,yy),y); await sleep(600); }
  if (y==="bottom") { await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await sleep(600); }
  const info=await p.evaluate(()=>{const t=document.body.innerText;return {ar:(t.match(/[\u0600-\u06FF]/g)||[]).length};});
  console.log(file, JSON.stringify(info));
  await p.screenshot({path:file,captureBeyondViewport:false});
}
await login("01000001001");
await shot("/downloads/g-rem-owner-en.png","/reminders","en",0);
await shot("/downloads/g-rem-owner-ar.png","/reminders","ar",0);
await shot("/downloads/g-card-owner-en.png","/owner/card","en",1000);
await shot("/downloads/g-offers-owner-en.png","/owner/offers","en",0);
await login("01000002001");
await shot("/downloads/g-rem-cust-en.png","/reminders","en",0);
await shot("/downloads/g-salon-en.png","/salon/layla-beauty","en",700);
await login("01000000001");
await shot("/downloads/g-admin-en.png","/admin","en",900);
await b.close();
