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
for (const phone of ["01000002008","01000002001","01000002002"]) {
  await login(phone);
  await p.setCookie({name:"touch_locale",value:"ar",domain:HOST,path:"/"});
  await p.goto(BASE+"/bookings",{waitUntil:"networkidle2"}); await sleep(2200);
  const href = await p.evaluate(()=>{const a=[...document.querySelectorAll("a")].find(a=>/^قيّمي$/.test(a.innerText.trim())); return a?a.getAttribute("href"):null;});
  console.log(phone, "rate href:", href);
  if(!href) continue;
  await p.goto(BASE+href,{waitUntil:"networkidle2"}); await sleep(1800);
  await p.evaluate(()=>{const l=[...document.querySelectorAll('label')].find(l=>l.querySelector('input[value="3"]')); if(l) l.click();}); await sleep(500);
  await p.screenshot({path:"/downloads/rv-12-stars-3.png",captureBeyondViewport:false});
  const filled = await p.evaluate(()=>[...document.querySelectorAll('label')].filter(l=>getComputedStyle(l).color==='rgb(183, 132, 47)'||getComputedStyle(l).color==='rgb(217, 154, 43)').length);
  const colors = await p.evaluate(()=>[...document.querySelectorAll('label')].map(l=>getComputedStyle(l).color));
  console.log("star colors after clicking 3:", JSON.stringify(colors));
  break;
}
await b.close();
