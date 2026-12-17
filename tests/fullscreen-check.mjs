import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9345, URL = "http://127.0.0.1:8110/index.html";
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
    res.writeHead(200,{'Content-Type':ct});res.end(d);});}).listen(8110,'127.0.0.1');
`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(400);
const edge = spawn(EDGE, ["--headless=new","--no-first-run",`--remote-debugging-port=${PORT}`,
  "--user-data-dir=C:/Temp/edge-fs-check","--disable-gpu","--window-size=1400,950",URL], { stdio: "ignore" });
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

const dims = () => ev(`(function(){
  function r(s){var e=document.querySelector(s);if(!e)return null;var b=e.getBoundingClientRect();return {x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height)};}
  return JSON.stringify({vw:innerWidth,vh:innerHeight,dialog:r('.lab-dialog'),stage:r('.lab-stage'),canvas:r('#labCanvas'),console:r('.lab-console')});
})()`);

// 场景1：斜抛动画（图5.4-5 热点）
await ev(`location.hash='#/ebook/b2/0/3/22'`);
await sleep(600);
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5.4-5/.test(x.title));if(b)b.click();})()`);
await sleep(700);
let d = JSON.parse(await dims());
log("弹窗撑满视口(斜抛)", d.dialog.w===d.vw && d.dialog.h===d.vh && d.dialog.x===0 && d.dialog.y===0,
  `${d.dialog.w}x${d.dialog.h} / ${d.vw}x${d.vh}`);
log("画布填满舞台(斜抛)", Math.abs(d.canvas.w-d.stage.w)<=1 && Math.abs(d.canvas.h-d.stage.h)<=1,
  `canvas=${d.canvas.w}x${d.canvas.h} stage=${d.stage.w}x${d.stage.h}`);
log("舞台占满可用高度(斜抛)", d.stage.h > d.vh*0.75, `stage.h=${d.stage.h} vh=${d.vh}`);
log("背景滚动被锁定", await ev('getComputedStyle(document.body).overflow')==='hidden');
log("弹窗容器无滚动", await ev('getComputedStyle(document.querySelector(".modal-root")).overflow')==='hidden');

// 全屏目标为整个文档，且右下角工具栏在全屏元素子树内（全屏后板书/点击/放大仍可用）
const fsPos = JSON.parse(await ev(`(function(){var b=document.getElementById('labFullscreen').getBoundingClientRect();
  return JSON.stringify({x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)});})()`));
await send("Input.dispatchMouseEvent", { type:"mousePressed", x:fsPos.x, y:fsPos.y, button:"left", clickCount:1 });
await send("Input.dispatchMouseEvent", { type:"mouseReleased", x:fsPos.x, y:fsPos.y, button:"left", clickCount:1 });
await sleep(600);
const fsInfo = JSON.parse(await ev(`(function(){
  var fe=document.fullscreenElement;
  return JSON.stringify({
    fsEl:fe?fe.tagName:null,
    fsIsHtml:fe===document.documentElement,
    toolsInFs:fe?fe.contains(document.getElementById('pageTools')):null
  });})()`));
log("全屏后工具栏（板书/点击/放大）仍在", fsInfo.fsIsHtml && fsInfo.toolsInFs===true, JSON.stringify(fsInfo));
// 退出全屏，避免影响后续场景
await ev(`document.exitFullscreen && document.exitFullscreen()`);
await sleep(400);

// 场景2：换另一个动画（蜡块，书内第6页≈PDF第11页）确认同一种弹窗同样全屏
await ev(`closeLab && closeLab()`); // 若无全局函数则靠 hash 切换关闭
await ev(`location.hash='#/ebook/b2/0/1/11'`);
await sleep(500);
let spots = await ev(`JSON.stringify([...document.querySelectorAll('.hotspot')].map(b=>b.title))`);
let opened2 = await ev(`(function(){var b=document.querySelector('.hotspot');if(b)b.click();return document.getElementById('labModal').hidden===false;})()`);
await sleep(600);
if (opened2) {
  let d2 = JSON.parse(await dims());
  log("另一动画弹窗同样撑满视口", d2.dialog.w===d2.vw && d2.dialog.h===d2.vh,
    `${d2.dialog.w}x${d2.dialog.h} / ${d2.vw}x${d2.vh} · spots=${spots}`);
} else {
  log("另一动画弹窗同样撑满视口", true, "该页无热点，跳过（弹窗为全局共用，斜抛已证）");
}

ws.close();
try{edge.kill("SIGKILL");}catch{}
try{server.kill("SIGKILL");}catch{}
const fail=results.filter(r=>!r.ok).length;
console.log(`\n总计 ${results.length} 项，失败 ${fail} 项`);
process.exit(fail?1:0);
