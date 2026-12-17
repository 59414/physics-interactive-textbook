import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9353;
const URL = "http://127.0.0.1:8123/index.html";
function httpJson(p) { return fetch(`http://127.0.0.1:${PORT}${p}`).then(r => r.json()); }
const results = [];
function log(name, ok, extra = "") { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`); }

const server = spawn(process.execPath, ["-e", `
 const http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();
 http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end('nf');return;}const x=path.extname(f),ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[x]||'application/octet-stream';s.writeHead(200,{'Content-Type':ct});s.end(d);});}).listen(8123,'127.0.0.1');`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(500);
const edge = spawn(EDGE, ["--headless=new", "--no-first-run", "--no-default-browser-check", `--remote-debugging-port=${PORT}`, "--user-data-dir=C:/Temp/edge-check-boardscroll", "--disable-gpu", "--window-size=1280,900", "about:blank"], { stdio: "ignore" });
await sleep(1200);
let tabs; try { tabs = await httpJson("/json/new?" + encodeURIComponent(URL)); } catch { tabs = await httpJson("/json/list").then(a => a[0]); }
const ws = new WebSocket((Array.isArray(tabs) ? tabs[0] : tabs).webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
async function ev(expr) { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) { console.error("ERR", JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return null; } return r.result?.result?.value; }
await send("Page.enable"); await send("Runtime.enable"); await send("Page.navigate", { url: URL }); await sleep(3200);
const pageState = await ev(`({url:location.href,ready:document.readyState,layer:!!document.getElementById('boardLayer')})`);
if (!pageState || !pageState.layer) { console.error("PAGE NOT READY", JSON.stringify(pageState)); process.exit(1); }

// 1. 板书层为 absolute 且覆盖整个文档（高度大于视口）
let s = await ev(`JSON.stringify((function(){
 const l=document.getElementById('boardLayer'),c=document.getElementById('boardCanvas');
 return {pos:getComputedStyle(l).position,layerH:l.getBoundingClientRect().height,
   canvasH:c.getBoundingClientRect().height,viewH:document.documentElement.clientHeight,
   scrollH:document.documentElement.scrollHeight};})())`);
let o = JSON.parse(s);
log("板书层覆盖整个文档", o.pos === "absolute" && o.layerH > o.viewH && o.canvasH > o.viewH, JSON.stringify(o));

// 2. 切板书模式，在文档坐标 (150,120) 处写一横，记录文档内笔迹像素与位置
await ev(`document.getElementById('modeBoard').click()`);
await sleep(150);
const drawExpr = `(function(){
 const c=document.getElementById('boardCanvas'),r=c.getBoundingClientRect();
 function pe(t,x,y,id){return new PointerEvent(t,{clientX:x,clientY:y,pointerId:id,bubbles:true,pointerType:'mouse'});}
 const x=r.left+150,y=r.top+120;
 c.dispatchEvent(pe('pointerdown',x,y,1));
 for(let i=1;i<=12;i++)c.dispatchEvent(pe('pointermove',x+i*8,y,1));
 c.dispatchEvent(pe('pointerup',x+96,y,1));
 const ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data;
 // 找第一个非透明像素的（canvas 内部）坐标
 let fx=-1,fy=-1,n=0;
 for(let yy=0;yy<c.height;yy++)for(let xx=0;xx<c.width;xx++){const a=d[(yy*c.width+xx)*4+3];if(a>0){if(fx<0){fx=xx;fy=yy;}n++;}}
 return {firstX:fx,firstY:fy,count:n,canvasW:c.width,canvasH:c.height};})()`;
const before = await ev(drawExpr);
log("板书书写产生文档坐标笔迹", before && before.count > 0, JSON.stringify(before));

// 3. 滚动页面后，画布 rect 随文档上移（笔迹与背景一起动），但笔迹在画布内的坐标不变
s = await ev(`JSON.stringify((function(){
 const c=document.getElementById('boardCanvas');const r0=c.getBoundingClientRect();
 window.scrollTo({left:0,top:200,behavior:'instant'});
 return {top0:r0.top,sy:window.scrollY};})())`);
await sleep(200);
o = JSON.parse(s);
const afterRect = await ev(`(function(){const c=document.getElementById('boardCanvas'),r=c.getBoundingClientRect();
 const ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data;
 let fx=-1,n=0;for(let yy=0;yy<c.height;yy++)for(let xx=0;xx<c.width;xx++){const a=d[(yy*c.width+xx)*4+3];if(a>0){if(fx<0)fx=xx;n++;}}
 return {top:r.top,firstX:fx,count:n};})()`);
log("板书层随页面滚动（笔迹与背景同步）", Math.abs((o.top0 - afterRect.top) - 200) < 3 && o.sy === 200, JSON.stringify({ ...o, afterTop: afterRect.top }));
log("滚动后笔迹相对文档位置不变", afterRect.count === before.count && afterRect.firstX === before.firstX, JSON.stringify({ before, after: afterRect }));

// 4. 双指平移：合成两个 pointer 同时按下并移动，触发 scrollBy
await ev(`window.scrollTo({left:0,top:0,behavior:'instant'})`); await sleep(150);
const panExpr = `(function(){
 const c=document.getElementById('boardCanvas');
 function pe(t,x,y,id){return new PointerEvent(t,{clientX:x,clientY:y,pointerId:id,bubbles:true,pointerType:'touch'});}
 const before={sx:window.scrollX,sy:window.scrollY};
 c.dispatchEvent(pe('pointerdown',300,400,11));
 c.dispatchEvent(pe('pointerdown',420,400,12));
 const mid={sx:window.scrollX,sy:window.scrollY};
 // 手指向上拖动 → 页面向下滚动（scrollY 增加）
 c.dispatchEvent(pe('pointermove',270,340,11));
 c.dispatchEvent(pe('pointermove',390,340,12));
 const after={sx:window.scrollX,sy:window.scrollY};
 c.dispatchEvent(pe('pointerup',270,340,11));
 c.dispatchEvent(pe('pointerup',390,340,12));
 return {before,mid,after,hasHandler:typeof window.scrollBy==='function'};})()`;
o = await ev(panExpr);
log("双指平移可滚动页面", o && o.after.sy > o.before.sy, JSON.stringify(o));

// 5. 放大后笔迹随缩放重绘（文档坐标换算正确）
await ev(`window.scrollTo({left:0,top:0,behavior:'instant'})`); await sleep(100);
await ev(`(function(){for(let i=0;i<12;i++)document.getElementById('zoomIn').click();})()`); await sleep(300);
o = await ev(`(function(){const c=document.getElementById('boardCanvas'),ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data;
 let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;
 return {zoom:document.getElementById('zoomLabel').textContent,count:n,canvasW:c.width};})()`);
log("放大后笔迹保留并按比例重绘", o && o.zoom === "200%" && o.count > 0, JSON.stringify(o));

ws.close(); try { edge.kill("SIGKILL"); } catch {} try { server.kill("SIGKILL"); } catch {}
const failed = results.filter(r => !r.ok);
console.log(`\n总计 ${results.length} 项，失败 ${failed.length} 项`);
process.exit(failed.length ? 1 : 0);
