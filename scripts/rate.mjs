import puppeteer from "puppeteer-core"; import fs from "node:fs";
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
fs.rmSync("/tmp/f3",{recursive:true,force:true}); fs.mkdirSync("/tmp/f3",{recursive:true});
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-gpu","--hide-scrollbars"],defaultViewport:{width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true}});
const p=await b.newPage();
await p.setCookie({name:"touch_locale",value:"ar",domain:"127.0.0.1",path:"/"});
await p.goto("http://127.0.0.1:3100/",{waitUntil:"networkidle2"}); await sleep(4500);
const t0=Date.now(); const N=30;
for(let i=0;i<N;i++){ await p.screenshot({path:`/tmp/f3/s${String(i).padStart(4,"0")}.jpg`,type:"jpeg",quality:85,captureBeyondViewport:false}); }
const dt=(Date.now()-t0)/1000;
console.log("frames",N,"in",dt.toFixed(2),"s =>",(N/dt).toFixed(1),"fps");
await b.close();
