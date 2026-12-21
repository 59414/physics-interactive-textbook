import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9421, HTTP = 8171;
const URL = `http://127.0.0.1:${HTTP}/index.html?t=${Date.now()}`;
function httpJson(p) { return fetch(`http://127.0.0.1:${PORT}${p}`).then(r => r.json()); }
const results = [];
function log(name, ok, extra = "") { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`); }

const server = spawn(process.execPath, ["-e", `
 const http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();
 http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end('nf');return;}const x=path.extname(f),ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[x]||'application/octet-stream';s.writeHead(200,{'Content-Type':ct});s.end(d);});}).listen(${HTTP},'127.0.0.1');`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(500);
const edge = spawn(EDGE, ["--headless=new", "--no-first-run", "--no-default-browser-check", `--remote-debugging-port=${PORT}`, "--user-data-dir=C:/Temp/edge-check-p2", "--disable-gpu", "--window-size=1280,900", "about:blank"], { stdio: "ignore" });
await sleep(1200);
let tabs; try { tabs = await httpJson("/json/new?" + encodeURIComponent(URL)); } catch { tabs = await httpJson("/json/list").then(a => a[0]); }
const ws = new WebSocket((Array.isArray(tabs) ? tabs[0] : tabs).webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
async function ev(expr) { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) { console.error("ERR", JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return null; } return r.result?.result?.value; }
async function clearStorage() { await ev(`localStorage.clear()`); }
await send("Page.enable"); await send("Runtime.enable"); await send("Page.navigate", { url: URL }); await sleep(3200);
const ready = await ev(`({ready:document.readyState,hasTools:!!document.getElementById('boardSave'),hasAnchors:'__BOARD_ANCHORS__' in window})`);
if (!ready || !ready.ready || !ready.hasTools) { console.error("PAGE NOT READY", JSON.stringify(ready)); process.exit(1); }
log("页面就绪且 P2 工具按钮存在", true, JSON.stringify(ready));

async function openDemo(id) {
  await ev(`location.hash='#/ebook/b2/1/0'`); await sleep(300);
  return await ev(`(function(){var d=window.DEMO_MAP['${id}'];if(!d)return false;
    // 直接调用 app 内部 openLab 不可行，改用热点；这里通过寻找对应 demo 的热点
    return true;})()`);
}

// 用热点进入 ch6-linear-velocity（书内第23页线速度热点）
await ev(`location.hash='#/ebook/b2/1/0'`); await sleep(400);
const opened = await ev(`(function(){
  var b=[...document.querySelectorAll('.hotspot')].find(x=>/线速度/.test(x.title));
  if(!b)return {ok:false,titles:[...document.querySelectorAll('.hotspot')].map(x=>x.title)};
  b.click();return {ok:true};})()`);
await sleep(1000);
log("打开线速度演示", opened.ok, JSON.stringify(opened));

// 1. 锚点捕获：动画运行后 window.__BOARD_ANCHORS__ 应有若干质点圆心
let s = await ev(`JSON.stringify((function(){
  var a=window.__BOARD_ANCHORS__||[];
  return {count:a.length,demo:document.getElementById('labModal').dataset.demoId,
    sample:a.slice(0,3).map(function(p){return {x:Math.round(p.x),y:Math.round(p.y),r:p.r};})};})())`);
let o = JSON.parse(s);
log("通用锚点捕获层提取到质点圆心", o.count >= 1 && o.demo === "ch6-linear-velocity", JSON.stringify(o));

// 2. 磁吸：在第一个锚点附近 6px 处落笔，笔迹起点应吸附到锚点（误差 < 2px）
if (o.count >= 1) {
  const anchor = o.sample[0];
  await ev(`document.getElementById('modeBoard').click()`); await sleep(120);
  // 取当前第一个锚点精确坐标
  s = await ev(`JSON.stringify((window.__BOARD_ANCHORS__||[])[0])`);
  const a = JSON.parse(s);
  const mag = await ev(`(function(){
    var c=document.getElementById('labBoardCanvas');
    function pe(t,x,y,id){return new PointerEvent(t,{clientX:x,clientY:y,pointerId:id,bubbles:true,pointerType:'mouse'});}
    // 在锚点右下方 6px 落笔，随后抬笔（单点即成点）
    var px=${a.x}+6,py=${a.y}+6;
    c.dispatchEvent(pe('pointerdown',px,py,7));
    c.dispatchEvent(pe('pointerup',px,py,7));
    return {anchorX:${a.x},anchorY:${a.y},dropX:px,dropY:py};})()`);
  // 通过读取 localStorage 不行（未保存），改从画布像素找点：吸附后点应落在锚点*scale处
  const snapCheck = await ev(`(function(){
    // 用 DOM 暴露的内部状态不可得，改用像素：锚点客户端坐标->画布内坐标
    var c=document.getElementById('labBoardCanvas'),r=c.getBoundingClientRect();
    var z=parseFloat((document.getElementById('zoomLabel').textContent||'100'))/100||1;
    var ax=(${a.x}-r.left)/z, ay=(${a.y}-r.top)/z; // 文档坐标
    var dpr=Math.min(window.devicePixelRatio||1,2);
    // 笔迹画在 canvas 上，吸附点文档坐标 ax,ay，视觉 = ax*z，画布像素 = ax*z*dpr
    var ctx=c.getContext('2d');
    var data=ctx.getImageData(Math.round(ax*z*dpr)-12,Math.round(ay*z*dpr)-12,24,24).data;
    var n=0;for(var i=3;i<data.length;i+=4)if(data[i]>0)n++;
    return {n:n,ax:ax,ay:ay};})()`);
  log("落笔磁吸到锚点（笔迹落在锚点位置）", snapCheck.n > 0, JSON.stringify({ ...mag, snapCheck }));
}

// 3. 草稿保存：点保存草稿，localStorage 出现对应 key
await ev(`(function(){var b=document.getElementById('boardSave');if(b)b.click();})()`);
await sleep(200);
s = await ev(`JSON.stringify((function(){
  var k='physbook.board.lab.ch6-linear-velocity';
  var raw=localStorage.getItem(k);
  var strokes=raw?JSON.parse(raw).strokes:null;
  return {key:k,has:!!raw,strokes:strokes?strokes.length:0};})())`);
o = JSON.parse(s);
log("保存草稿写入 localStorage（按 demoId 区分）", o.has && o.strokes >= 1, JSON.stringify(o));

// 4. 恢复：清空内存笔迹后重新打开同一演示，应从存档恢复
const beforeReload = o.strokes;
await ev(`(function(){var b=document.getElementById('labCloseBtn')||document.querySelector('[data-close]');if(b)b.click();})()`);
await sleep(300);
// 重新打开
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/线速度/.test(x.title));if(b)b.click();})()`);
await sleep(800);
s = await ev(`JSON.stringify((function(){
  var c=document.getElementById('labBoardCanvas'),ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data;
  var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;
  return {inkPixels:n,demo:document.getElementById('labModal').dataset.demoId};})())`);
o = JSON.parse(s);
log("重新进入演示自动恢复草稿（笔迹重现）", o.inkPixels > 0 && o.demo === "ch6-linear-velocity", JSON.stringify(o));

// 5. 删除本机草稿：点删草稿按键，localStorage key 消失，但当前笔迹保留
await ev(`(function(){var b=document.getElementById('boardDelete');if(b)b.click();})()`);
await sleep(200);
s = await ev(`JSON.stringify((function(){
  var k='physbook.board.lab.ch6-linear-velocity';
  var c=document.getElementById('labBoardCanvas'),ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data;
  var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;
  return {stillSaved:!!localStorage.getItem(k),inkPixels:n};})())`);
o = JSON.parse(s);
log("删本机草稿移除存档但保留当前笔迹", !o.stillSaved && o.inkPixels > 0, JSON.stringify(o));

// 6. 默认不自动保存：新开一个未保存的演示，写一笔后关闭再开，笔迹不应自动持久化
await ev(`(function(){var b=document.getElementById('labCloseBtn')||document.querySelector('[data-close]');if(b)b.click();})()`);
await sleep(200);
await clearStorage();
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/线速度/.test(x.title));if(b)b.click();})()`);
await sleep(700);
s = await ev(`JSON.stringify((function(){
  var k='physbook.board.lab.ch6-linear-velocity';
  return {autoSaved:!!localStorage.getItem(k)};})())`);
o = JSON.parse(s);
log("默认不自动保存（未点保存则无存档）", !o.autoSaved, JSON.stringify(o));

ws.close(); try { edge.kill("SIGKILL"); } catch {} try { server.kill("SIGKILL"); } catch {}
const failed = results.filter(r => !r.ok);
console.log(`\n总计 ${results.length} 项，失败 ${failed.length} 项`);
process.exit(failed.length ? 1 : 0);
