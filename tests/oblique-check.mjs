import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9337, URL = "http://127.0.0.1:8104/index.html";
const results = [];
function log(name, ok, extra = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`);
}
const server = spawn(process.execPath, ["-e", `
  const http=require('http'),fs=require('fs'),path=require('path');
  http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p==='/')p='/index.html';
    const f=path.join(process.cwd(),p);fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);res.end();return;}
    const ext=path.extname(f);const ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[ext]||'application/octet-stream';
    res.writeHead(200,{'Content-Type':ct});res.end(d);});}).listen(8104,'127.0.0.1');
`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(400);
const edge = spawn(EDGE, ["--headless=new","--no-first-run",`--remote-debugging-port=${PORT}`,
  "--user-data-dir=C:/Temp/edge-oblique-check","--disable-gpu","--window-size=1400,950",URL], { stdio: "ignore" });
await sleep(1400);
const tabs = await fetch(`http://127.0.0.1:${PORT}/json/list`).then(r=>r.json());
const page = tabs.find(t=>t.type==="page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pend=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async e=>{const r=await send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true});return r.result?.result?.value;};
await send("Page.enable");

// 导航到书内第17页（PDF第22页）：ci=0 第五章, si=3 第4节
await ev(`location.hash='#/ebook/b2/0/3/22'`);
await sleep(700);
let spotInfo = await ev(`JSON.stringify({hash:location.hash, img:document.getElementById('ebookImg')?.getAttribute('src'), spots:[...document.querySelectorAll('.hotspot')].map(b=>b.title), tabs:[...document.querySelectorAll('.section-tab')].map(b=>b.textContent)})`);
console.log("DEBUG:", spotInfo);

// 验证第22页 hotspot 存在且 label 正确
let hasSpot = await ev(`[...document.querySelectorAll('.hotspot')].some(b=>/图5.4-5/.test(b.title))`);
log("第22页存在图5.4-5热点", hasSpot === true);

// 点击该热点打开动画
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5.4-5/.test(x.title)); if(b)b.click();})()`);
await sleep(600);
let lab = await ev(`JSON.stringify({hidden:document.getElementById('labModal').hidden, title:document.getElementById('labTitle').textContent, params:document.querySelectorAll('#paramList .param-row').length})`);
let L = JSON.parse(lab);
log("热点打开斜抛动画", L.hidden === false && /斜抛/.test(L.title), JSON.stringify(L));
log("四个参数滑块", L.params === 4, String(L.params));

// 画布非空（有绘制）
let hasDraw = await ev(`(function(){var c=document.getElementById('labCanvas');var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var n=0;for(var i=0;i<d.length;i+=4){if(d[i]||d[i+1]||d[i+2]){n++;if(n>500)break;}}return n>500;})()`);
log("画布已绘制内容", hasDraw === true);

// 读取落地射程读数（metrics 里"水平射程 X"）随 θ 变化：θ=30 与 θ=60 射程应不同
function setParam(key, val) {
  return ev(`(function(){var row=document.querySelector('[data-param="${key}"]');var r=row.querySelector('[data-role=range]');r.value=${val};r.dispatchEvent(new Event('input',{bubbles:true}));})()`);
}
async function readRange() {
  return ev(`(function(){var els=[...document.querySelectorAll('#metricList .metric')];var m=els.find(e=>/水平射程/.test(e.textContent));return m?parseFloat(m.querySelector('.m-value').textContent):null;})()`);
}
await ev(`(function(){var b=document.getElementById('playBtn'); if(b.textContent.indexOf('暂停')>=0) b.click();})()`);
await setParam("theta", 30); await sleep(150);
let r30 = await readRange();
await setParam("theta", 60); await sleep(150);
let r60 = await readRange();
log("θ 实时改变轨迹射程", typeof r30 === "number" && typeof r60 === "number" && Math.abs(r30 - r60) > 0.5, `θ30=${r30} θ60=${r60}`);

// φ 改变射程
await setParam("theta", 55); await sleep(100);
let rFlat = await readRange();
await setParam("phi", 25); await sleep(150);
let rUp = await readRange();
log("地面倾角实时改变射程", rUp < rFlat, `φ0=${rFlat} φ25=${rUp}`);

// h 改变射程
await setParam("phi", 0); await sleep(100);
let hLow = await readRange();
await setParam("h0", 20); await sleep(150);
let hHigh = await readRange();
log("高度实时改变射程", hHigh > hLow, `h6=${hLow} h20=${hHigh}`);

// 截图
const shot = await send("Page.captureScreenshot",{format:"png",fromSurface:true});
const fs = await import("node:fs");
const shotPath = process.env.OBLIQUE_SHOT || "C:/Temp/oblique_shot.png";
fs.writeFileSync(shotPath, Buffer.from(shot.result.data,"base64"));
console.log("SHOT saved:", shotPath);

ws.close();
try{edge.kill("SIGKILL");}catch{}
try{server.kill("SIGKILL");}catch{}
const fail=results.filter(r=>!r.ok).length;
console.log(`\n总计 ${results.length} 项，失败 ${fail} 项`);
process.exit(fail?1:0);
