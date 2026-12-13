import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args:["--no-sandbox"], defaultViewport:{width:390,height:844,isMobile:true,hasTouch:true} });
const p = await b.newPage();
const r = await p.goto("http://127.0.0.1:3100/salon/orchid-spa",{waitUntil:"networkidle0"});
console.log("status", r.status());
await new Promise(r=>setTimeout(r,4000));
console.log((await p.evaluate(()=>document.body.innerText)).slice(0,300));
console.log("buttons", await p.evaluate(()=>[...document.querySelectorAll('[role=button]')].map(e=>e.getAttribute('aria-label')).slice(0,8)));
await b.close();
