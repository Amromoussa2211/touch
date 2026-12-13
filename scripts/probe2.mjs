import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args:["--no-sandbox"], defaultViewport:{width:390,height:844,isMobile:true,hasTouch:true} });
const p = await b.newPage();
p.on("console", m => console.log("console:", m.text().slice(0,120)));
await p.goto("http://127.0.0.1:3100/salon/orchid-spa",{waitUntil:"networkidle0"});
await new Promise(r=>setTimeout(r,2500));
const info = await p.evaluate(() => {
  const t = document.body.innerText;
  const els = [...document.querySelectorAll('button,a,[role=button]')].map(e => ({tag:e.tagName, txt:(e.textContent||"").trim().slice(0,30), aria:e.getAttribute('aria-label')}));
  return {len: t.length, tail: t.slice(-200), els: els.slice(0,20), html: document.body.innerHTML.length};
});
console.log(JSON.stringify(info,null,1).slice(0,2000));
await b.close();
