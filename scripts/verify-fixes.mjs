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
async function shot(route, locale, file, checkArabic=false){
  await p.setCookie({name:"touch_locale",value:locale,domain:"127.0.0.1",path:"/"});
  await p.setCookie({name:"touch_theme",value:"light",domain:"127.0.0.1",path:"/"});
  await p.goto("http://127.0.0.1:3100"+route,{waitUntil:"networkidle2"}); await sleep(3800);
  const info = await p.evaluate(() => {
    const de=document.documentElement;
    const ar=(document.body.innerText.match(/[\u0600-\u06FF]/g)||[]).length;
    let over=[];
    for (const el of document.querySelectorAll("*")) {
      const r=el.getBoundingClientRect();
      if (r.width && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === "auto") over.push(el.className.toString().slice(0,40));
    }
    return {ar, scrollW:de.scrollWidth, clientW:de.clientWidth, over:over.slice(0,3)};
  });
  console.log(file, JSON.stringify(info));
  await p.screenshot({path:file,captureBeyondViewport:false});
}
await login("01000000001");
await shot("/admin","en","/downloads/v-admin-en.png");
await login("01000001001");
await shot("/owner/card","en","/downloads/v-ownercard-en.png");
await shot("/reminders","en","/downloads/v-rem-owner-en.png");
await shot("/reminders","ar","/downloads/v-rem-owner-ar.png");
await login("01000002008");
await shot("/reminders","en","/downloads/v-rem-cust-en.png");
await b.close();
