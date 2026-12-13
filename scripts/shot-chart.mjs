import puppeteer from "puppeteer-core";
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-gpu"],defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p=await b.newPage();
await p.goto("http://127.0.0.1:3100/login",{waitUntil:"networkidle0"});
await p.evaluate(()=>{const i=document.querySelector('input[name="phone"]'); if(i){i.value="";i.dispatchEvent(new Event("input",{bubbles:true}));}});
await p.type('input[name="phone"]',"01000000001",{delay:8});
await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click());
await p.waitForSelector('input[maxlength="1"]',{timeout:25000});
const code=await p.evaluate(()=>document.body.innerText.match(/(\d{6})/)?.[1]??"");
await p.focus('input[maxlength="1"]'); await p.keyboard.type(code,{delay:15});
await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click()); await sleep(2200);
for (const loc of ["en","ar"]) {
  await p.setCookie({name:"touch_locale",value:loc,domain:"127.0.0.1",path:"/"});
  await p.setCookie({name:"touch_theme",value:"light",domain:"127.0.0.1",path:"/"});
  await p.goto("http://127.0.0.1:3100/admin",{waitUntil:"networkidle2"}); await sleep(3600);
  await p.evaluate(()=>window.scrollTo({top:520,behavior:"instant"})); await sleep(900);
  const labels = await p.evaluate(()=>Array.from(document.querySelectorAll('.num.w-full.truncate')).map(e=>e.textContent));
  console.log(loc, JSON.stringify(labels));
  await p.screenshot({path:`/downloads/chart-${loc}.png`,captureBeyondViewport:false});
}
await b.close();
