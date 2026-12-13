import puppeteer from "puppeteer-core";
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-gpu","--hide-scrollbars"],defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p=await b.newPage();
await p.goto("http://127.0.0.1:3100/login",{waitUntil:"networkidle0"});
await p.evaluate(()=>{const i=document.querySelector('input[name="phone"]'); if(i){i.value="";i.dispatchEvent(new Event("input",{bubbles:true}));}});
await p.type('input[name="phone"]',"01000002001",{delay:8});
await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click());
await p.waitForSelector('input[maxlength="1"]',{timeout:25000});
const code=await p.evaluate(()=>document.body.innerText.match(/(\d{6})/)?.[1]??"");
await p.focus('input[maxlength="1"]'); await p.keyboard.type(code,{delay:15});
await p.evaluate(()=>document.querySelector("form button[type=submit]")?.click()); await sleep(2000);
for (const loc of ["ar","en"]) {
  await p.setCookie({name:"touch_locale",value:loc,domain:"127.0.0.1",path:"/"});
  await p.goto("http://127.0.0.1:3100/salon/layla-beauty",{waitUntil:"networkidle2"}); await sleep(3000);
  await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight)); await sleep(800);
  const m = await p.evaluate(()=>{
    const bar=[...document.querySelectorAll('div,a,button')].find(e=>{const s=getComputedStyle(e);return s.position==='fixed'&&s.bottom==='0px'&&e.getBoundingClientRect().height>40&&/Book|احجزي|حجز/.test(e.innerText);});
    const last=[...document.querySelectorAll('div')].filter(e=>e.children.length===0&&e.innerText&&e.innerText.trim()).pop();
    return {bar: bar?Math.round(bar.getBoundingClientRect().top):null, last: last?Math.round(last.getBoundingClientRect().bottom):null, lastText: last?last.innerText.slice(0,40):null, sh:document.body.scrollHeight, vh:innerHeight};
  });
  console.log(loc, JSON.stringify(m));
  await p.screenshot({path:`/downloads/salon-bottom-${loc}.png`,captureBeyondViewport:false});
}
await b.close();
