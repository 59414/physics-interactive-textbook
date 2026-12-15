import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9341, URL = "http://127.0.0.1:8107/index.html";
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
    res.writeHead(200,{'Content-Type':ct});res.end(d);});}).listen(8107,'127.0.0.1');
`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(400);
const edge = spawn(EDGE, ["--headless=new","--no-first-run",`--remote-debugging-port=${PORT}`,
  "--user-data-dir=C:/Temp/edge-incline-check","--disable-gpu","--window-size=1400,950",URL], { stdio: "ignore" });
await sleep(1400);
const tabs = await fetch(`http://127.0.0.1:${PORT}/json/list`).then(r=>r.json());
const page = tabs.find(t=>t.type==="page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pend=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async e=>{const r=await send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true});
  if(r.result?.exceptionDetails) return {__err:r.result.exceptionDetails.text};
  return r.result?.result?.value;};
await send("Page.enable");

const btnState = () => ev(`(function(){var b=document.querySelector('#extraTools .tool-btn.pop-in');if(!b)return null;
  var r=b.getBoundingClientRect();return JSON.stringify({hidden:b.hidden,label:b.textContent,primary:b.classList.contains('primary'),vis:getComputedStyle(b).display!=='none',w:Math.round(r.width)});})()`);
const noteTitle = () => ev(`document.querySelector('#labNotes .note-title')?.textContent||''`);
const metricLabels = () => ev(`JSON.stringify([...document.querySelectorAll('#metricList .m-label')].map(e=>e.textContent))`);
const canvasSig = () => ev(`(function(){var c=document.getElementById('labCanvas');var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var s=0;for(var i=0;i<d.length;i+=97)s=(s*31+d[i])>>>0;return s;})()`);
function setParam(key,val){return ev(`(function(){var r=document.querySelector('[data-param="${key}"] [data-role=range]');r.value=${val};r.dispatchEvent(new Event('input',{bubbles:true}));})()`);}

// 打开斜抛动画
await ev(`location.hash='#/ebook/b2/0/3/22'`);
await sleep(700);
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5.4-5/.test(x.title));if(b)b.click();})()`);
await sleep(600);
let opened = await ev(`document.getElementById('labModal').hidden===false && /斜抛/.test(document.getElementById('labTitle').textContent)`);
log("打开斜抛动画", opened === true);

// 暂停动画以固定画面
await ev(`(function(){var b=document.getElementById('playBtn');if(b.textContent.indexOf('暂停')>=0)b.click();})()`);
await sleep(120);

// φ=0：按钮隐藏
let s0 = JSON.parse(await btnState());
log("φ=0 时按钮隐藏", s0 && s0.hidden === true && s0.vis === false, JSON.stringify(s0));
log("φ=0 说明为水平分解", /运动的合成与分解/.test(await noteTitle()), await noteTitle());

// φ=20：按钮弹出
await setParam("phi", 20); await sleep(180);
let s20 = JSON.parse(await btnState());
log("φ=20 按钮弹出", s20 && s20.hidden === false && s20.vis === true && s20.w > 40, JSON.stringify(s20));
log("按钮默认文案为改用斜面分解", /改用斜面分解/.test(s20.label), s20.label);

// 点击按钮：切换斜面分解
const sigBefore = await canvasSig();
await ev(`document.querySelector('#extraTools .tool-btn.pop-in').click()`);
await sleep(200);
let sOn = JSON.parse(await btnState());
log("点击后按钮高亮并改为切回文案", sOn.hidden === false && sOn.primary === true && /水平\/竖直分解/.test(sOn.label), JSON.stringify(sOn));
log("点击后说明切换为斜面分解", /沿斜面 \/ 垂直斜面分解/.test(await noteTitle()), await noteTitle());
const labels = JSON.parse(await metricLabels());
log("读数含 a∥/a⊥ 加速度分解", labels.some(x=>/a∥/.test(x)) && labels.some(x=>/a⊥/.test(x)), labels.slice(6,10).join(" / "));
const sigAfter = await canvasSig();
log("点击后画布重绘（分解视图改变）", sigBefore !== sigAfter, `${sigBefore} → ${sigAfter}`);

// 斜面参数仍实时生效：φ 从 20→30，v∥ 读数应变化
const vBefore = await ev(`(function(){var e=[...document.querySelectorAll('#metricList .metric')].find(x=>/沿斜面分速度/.test(x.textContent));return e?parseFloat(e.querySelector('.m-value').textContent):null;})()`);
await setParam("phi", 30); await sleep(160);
const vAfter = await ev(`(function(){var e=[...document.querySelectorAll('#metricList .metric')].find(x=>/沿斜面分速度/.test(x.textContent));return e?parseFloat(e.querySelector('.m-value').textContent):null;})()`);
log("斜面模式下 φ 实时改变 v∥", typeof vBefore === "number" && typeof vAfter === "number" && Math.abs(vBefore - vAfter) > 0.05, `φ20=${vBefore} φ30=${vAfter}`);

// 点击切回水平/竖直
await ev(`document.querySelector('#extraTools .tool-btn.pop-in').click()`);
await sleep(180);
let sBack = JSON.parse(await btnState());
log("再次点击切回水平/竖直分解", sBack.primary === false && /改用斜面分解/.test(sBack.label), JSON.stringify(sBack));
log("切回后说明恢复水平分解", /运动的合成与分解/.test(await noteTitle()), await noteTitle());

// 斜面模式下把 φ 归零：按钮自动隐藏且模式复位
await ev(`document.querySelector('#extraTools .tool-btn.pop-in').click()`); await sleep(150);
await setParam("phi", 0); await sleep(180);
let sZero = JSON.parse(await btnState());
log("斜面模式 φ→0 按钮自动隐藏", sZero.hidden === true && sZero.vis === false, JSON.stringify(sZero));
log("φ→0 说明自动回水平分解", /运动的合成与分解/.test(await noteTitle()), await noteTitle());
await setParam("phi", 25); await sleep(180);
let sAgain = JSON.parse(await btnState());
log("φ 再倾斜时按钮以默认文案重新弹出", sAgain.hidden === false && /改用斜面分解/.test(sAgain.label), JSON.stringify(sAgain));

// 截图（斜面模式）
await ev(`document.querySelector('#extraTools .tool-btn.pop-in').click()`); await sleep(250);
const shot = await send("Page.captureScreenshot",{format:"png",fromSurface:true});
const fs = await import("node:fs");
const shotPath = process.env.INCLINE_SHOT || "C:/Temp/incline_shot.png";
fs.writeFileSync(shotPath, Buffer.from(shot.result.data,"base64"));
console.log("SHOT saved:", shotPath);

ws.close();
try{edge.kill("SIGKILL");}catch{}
try{server.kill("SIGKILL");}catch{}
const fail=results.filter(r=>!r.ok).length;
console.log(`\n总计 ${results.length} 项，失败 ${fail} 项`);
process.exit(fail?1:0);
