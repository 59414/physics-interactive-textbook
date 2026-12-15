import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9357, URL = "http://127.0.0.1:8117/index.html";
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
    res.writeHead(200,{'Content-Type':ct});res.end(d);});}).listen(8117,'127.0.0.1');
`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(400);
const edge = spawn(EDGE, ["--headless=new","--no-first-run",`--remote-debugging-port=${PORT}`,
  "--user-data-dir=C:/Temp/edge-noheader-check","--disable-gpu","--window-size=1400,950",URL], { stdio: "ignore" });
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

await ev(`location.hash='#/ebook/b2/0/3/22'`);
await sleep(600);
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5.4-5/.test(x.title));if(b)b.click();})()`);
await sleep(700);

const style = await ev(`(function(){
  var t=document.querySelector('.lab-titlebar'),o=document.querySelector('.stage-overlay'),a=document.querySelector('.stage-actions');
  return JSON.stringify({title:getComputedStyle(t).display, overlay:getComputedStyle(o).display, actions:getComputedStyle(a).display,
    overlayText:o.textContent.slice(0,30)});
})()`);
const st = JSON.parse(style);
log("顶部黄色标题栏不显示", st.title === "none", `display=${st.title}`);
log("画布左上角说明文字不显示", st.overlay === "none", `display=${st.overlay} text="${st.overlayText}"`);
log("悬浮按钮组可见", st.actions !== "none" && st.actions !== undefined, `display=${st.actions}`);

const geom = JSON.parse(await ev(`(function(){
  function r(s){var e=document.querySelector(s);var b=e.getBoundingClientRect();return {x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height)};}
  return JSON.stringify({vh:innerHeight,stage:r('.lab-stage'),fb:r('#labFullscreen'),close:r('.stage-actions .close-btn')});
})()`));
log("黑色演示区从弹窗顶部开始", geom.stage.y === 0, `stage.y=${geom.stage.y}`);
log("黑色演示区高度占满可用空间", geom.stage.h > geom.vh * 0.8, `stage.h=${geom.stage.h} vh=${geom.vh}`);
log("全屏/关闭按钮位于画布右上角", geom.fb.y < 40 && geom.close.y < 40 && geom.fb.x > geom.stage.w * 0.85,
  `fb=(${geom.fb.x},${geom.fb.y}) close=(${geom.close.x},${geom.close.y})`);

const canvasOk = await ev(`(function(){var c=document.getElementById('labCanvas');var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n>1000;})()`);
log("动画仍正常绘制", canvasOk === true);

const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
fs.writeFileSync("C:/Temp/noheader_shot.png", Buffer.from(shot.result.data, "base64"));

// 点击关闭按钮确认仍可退出
await ev(`document.querySelector('.stage-actions .close-btn').click()`);
await sleep(250);
log("悬浮关闭按钮可关闭弹窗", await ev(`document.getElementById('labModal').hidden===true`));

// 场景2：换另一个动画（蜡块）确认共用弹窗同样无标题栏/说明文字
await ev(`location.hash='#/ebook/b2/0/1/11'`);
await sleep(600);
await ev(`(function(){var b=document.querySelector('.hotspot');if(b)b.click();})()`);
await sleep(600);
const st2 = JSON.parse(await ev(`(function(){
  var t=document.querySelector('.lab-titlebar'),o=document.querySelector('.stage-overlay');
  return JSON.stringify({opened:document.getElementById('labModal').hidden===false,
    title:getComputedStyle(t).display,overlay:getComputedStyle(o).display,
    stageY:Math.round(document.querySelector('.lab-stage').getBoundingClientRect().y)});
})()`));
log("另一动画同样无标题栏且画布从顶部开始",
  st2.opened && st2.title === "none" && st2.overlay === "none" && st2.stageY === 0,
  JSON.stringify(st2));

ws.close();
try{edge.kill("SIGKILL");}catch{}
try{server.kill("SIGKILL");}catch{}
const fail=results.filter(r=>!r.ok).length;
console.log(`\n总计 ${results.length} 项，失败 ${fail} 项`);
process.exit(fail?1:0);
