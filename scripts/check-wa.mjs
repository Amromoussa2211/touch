import puppeteer from "puppeteer-core";
const BASE="http://127.0.0.1:3100"; const HOST="127.0.0.1";
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-gpu","--hide-scrollbars"],defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p=await b.newPage();
await p.goto(BASE+"/login",{waitUntil:"networkidle0"});
await p.evaluate(()=>{const i=document.querySelector('input[name="phone"]'); if(i){i.value="";i.dispatchEvent(new Event("input",{bubbles:true}));}});
await p.type('input[name="phone"]',"01000002001",{delay:8});
await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click());
await p.waitForSelector('input[maxlength="1"]',{timeout:25000});
const code=await p.evaluate(()=>document.body.innerText.match(/(\d{6})/)?.[1]??"");
await p.focus('input[maxlength="1"]'); await p.keyboard.type(code,{delay:15});
await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click()); await sleep(2200);
async function grab(slug, tag){
  await p.setCookie({name:"touch_locale",value:"ar",domain:HOST,path:"/"});
  await p.goto(`${BASE}/salon/${slug}`,{waitUntil:"networkidle2"}); await sleep(2600);
  const info = await p.evaluate(()=>{
    const links=[...document.querySelectorAll("a[href]")].map(a=>({href:a.getAttribute("href"), text:a.innerText.trim().replace(/\n+/g," ")}));
    return {wa:links.filter(l=>/wa\.me|whatsapp/i.test(l.href)), tel:links.filter(l=>l.href.startsWith("tel:")), visible:(document.body.innerText.match(/\+?\d[\d\s]{8,}\d/g)||[])};
  });
  // flip the card so the contact face is visible for the screenshot
  const c=await p.$('[role="button"][aria-label]'); if(c) await c.click(); await sleep(1200);
  await p.screenshot({path:`/downloads/wa-${tag}.png`,captureBeyondViewport:false});
  console.log(tag, JSON.stringify(info));
}
await grab("jamila-dubai","uae");
await grab("layla-beauty","cairo");
await b.close();
