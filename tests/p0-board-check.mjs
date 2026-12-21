import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9439, HTTP = 8189;
const URL = `http://127.0.0.1:${HTTP}/index.html?t=${Date.now()}`;
function httpJson(p) { return fetch(`http://127.0.0.1:${PORT}${p}`).then(r => r.json()); }
const results = [];
function log(name, ok, extra = "") { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`); }

const server = spawn(process.execPath, ["-e", `
 const http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();
 http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end('nf');return;}const x=path.extname(f),ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[x]||'application/octet-stream';s.writeHead(200,{'Content-Type':ct});s.end(d);});}).listen(${HTTP},'127.0.0.1');`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(500);
const edge = spawn(EDGE, ["--headless=new", "--no-first-run", "--no-default-browser-check", `--remote-debugging-port=${PORT}`, "--user-data-dir=C:/Temp/edge-check-p0b", "--disable-gpu", "--window-size=1280,900", "about:blank"], { stdio: "ignore" });
await sleep(1200);
let tabs; try { tabs = await httpJson("/json/new?" + encodeURIComponent(URL)); } catch { tabs = await httpJson("/json/list").then(a => a[0]); }
const ws = new WebSocket((Array.isArray(tabs) ? tabs[0] : tabs).webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
async function ev(expr) { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) { console.error("ERR", JSON.stringify(r.result.exceptionDetails).slice(0, 300)); return null; } return r.result?.result?.value; }
async function waitReady() { const end = Date.now() + 12000; while (Date.now() < end) { const ok = await ev(`document.readyState==='complete' && !!window.DEMO_MAP && !!document.getElementById('boardUndo') && !!document.getElementById('classroomBtn')`); if (ok) return true; await sleep(200); } return false; }

await send("Page.enable"); await send("Runtime.enable"); await send("Page.navigate", { url: URL });
if (!await waitReady()) { var diag=await ev(`JSON.stringify({ready:document.readyState,demos:!!window.DEMO_MAP,undo:!!document.getElementById("boardUndo"),classroom:!!document.getElementById("classroomBtn"),hash:location.hash})`);console.error("PAGE NOT READY",diag);process.exit(1); }
await ev(`localStorage.clear()`);
log("页面就绪且撤销/重做与课堂模式按钮存在", true);

// ---------- 静态源码断言 ----------
const ptSrc = fs.readFileSync("page-tools.js", "utf8");
const appSrc = fs.readFileSync("app.js", "utf8");
const htmlSrc = fs.readFileSync("index.html", "utf8");
log("redraw 使用二次贝塞尔中点法（quadraticCurveTo）", /quadraticCurveTo/.test(ptSrc) && /中点法/.test(ptSrc));
log("撤销/重做栈与上限已实现", /HISTORY_LIMIT/.test(ptSrc) && /function undoBoard/.test(ptSrc) && /function redoBoard/.test(ptSrc));
log("笔宽缩放只作用于渲染层（penScale 读 classroom-mode）", /function penScale/.test(ptSrc) && /classroom-mode/.test(ptSrc));
log("课堂模式切换派发板书重绘事件", /pt-classroom-change/.test(appSrc) && /pt-classroom-change/.test(ptSrc));
log("撤销/重做按钮已挂载 DOM", /id="boardUndo"/.test(htmlSrc) && /id="boardRedo"/.test(htmlSrc));

// ---------- 进入线速度演示 ----------
await ev(`location.hash='#/ebook/b2/1/0'`); await sleep(500);
const opened = await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/线速度/.test(x.title));if(!b)return false;b.click();return true;})()`);
await sleep(900);
log("打开线速度演示", opened === true);
await ev(`document.getElementById('modeBoard').click()`); await sleep(150);

// 画布内安全落笔点（远离中心锚点）
function strokeExpr(pts, id) {
  return `(function(){var c=document.getElementById('labBoardCanvas'),r=c.getBoundingClientRect();
    function pe(t,x,y){return new PointerEvent(t,{clientX:x,clientY:y,pointerId:${id},bubbles:true,pointerType:'mouse'});}
    var pts=${JSON.stringify(pts)}.map(function(p){return {x:r.left+p[0],y:r.top+p[1]};});
    c.dispatchEvent(pe('pointerdown',pts[0].x,pts[0].y));
    for(var i=1;i<pts.length;i++)c.dispatchEvent(pe('pointermove',pts[i].x,pts[i].y));
    c.dispatchEvent(pe('pointerup',pts[pts.length-1].x,pts[pts.length-1].y));
    return true;})()`;
}
// 通过保存草稿读取当前 strokes 数量（saveCurrent 序列化 b.strokes）
async function strokeCount() {
  await ev(`(function(){var b=document.getElementById('boardSave');if(b)b.click();})()`); await sleep(120);
  const s = await ev(`JSON.stringify((function(){var k='physbook.board.lab.ch6-linear-velocity',raw=localStorage.getItem(k);return raw?JSON.parse(raw).strokes.length:0;})())`);
  return JSON.parse(s);
}

// 画两笔
await ev(strokeExpr([[30,30],[60,35],[90,30]], 11)); await sleep(80);
await ev(strokeExpr([[30,70],[60,75],[90,70]], 12)); await sleep(80);
log("连续书写两笔后 strokes=2", await strokeCount() === 2);

// 撤销按钮
await ev(`document.getElementById('boardUndo').click()`); await sleep(120);
log("点撤销后 strokes=1", await strokeCount() === 1);
// 重做按钮
await ev(`document.getElementById('boardRedo').click()`); await sleep(120);
log("点重做后 strokes=2", await strokeCount() === 2);

// 快捷键 Ctrl+Z 撤销
await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true}))`); await sleep(120);
log("Ctrl+Z 撤销后 strokes=1", await strokeCount() === 1);
// 快捷键 Ctrl+Y 重做
await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'y',ctrlKey:true,bubbles:true}))`); await sleep(120);
log("Ctrl+Y 重做后 strokes=2", await strokeCount() === 2);

// 清空可撤销
await ev(`document.getElementById('boardClear').click()`); await sleep(120);
const afterClear = await ev(`(function(){var c=document.getElementById('labBoardCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()`);
log("清空后画布无笔迹像素", afterClear === 0, `inkPixels=${afterClear}`);
await ev(`document.getElementById('boardUndo').click()`); await sleep(120);
log("清空后撤销，笔迹恢复（strokes=2）", await strokeCount() === 2);

// ---------- 动画板书默认亮色（白） ----------
// 清空后重画一笔，采样笔迹像素颜色
await ev(`document.getElementById('boardClear').click()`); await sleep(80);
await ev(strokeExpr([[40,40],[120,40]], 21)); await sleep(120);
const labColor = await ev(`JSON.stringify((function(){var c=document.getElementById('labBoardCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(var i=0;i<d.length;i+=4){if(d[i+3]>40)return {r:d[i],g:d[i+1],b:d[i+2],a:d[i+3]};}return null;})())`);
const lc = JSON.parse(labColor);
log("动画板书默认白色亮笔迹", !!lc && lc.r > 200 && lc.g > 200 && lc.b > 200 && lc.a > 0, JSON.stringify(lc));

// ---------- 课堂模式笔宽放大与复原 ----------
async function inkPixels() {
  return await ev(`(function(){var c=document.getElementById('labBoardCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()`);
}
const normalInk = await inkPixels();
await ev(`document.getElementById('classroomBtn').click()`); await sleep(200);
const bigInk = await inkPixels();
log("课堂模式笔迹像素增加（笔宽放大）", bigInk > normalInk, `normal=${normalInk} big=${bigInk}`);
await ev(`document.getElementById('classroomBtn').click()`); await sleep(200);
const restoredInk = await inkPixels();
log("关闭课堂模式笔迹无损复原", restoredInk === normalInk, `normal=${normalInk} restored=${restoredInk}`);

// ---------- 电子书板书默认墨色 ----------
await ev(`(function(){var b=document.getElementById('labCloseBtn')||document.querySelector('[data-close]');if(b)b.click();})()`); await sleep(300);
await ev(`document.getElementById('boardClear').click()`); await sleep(80);
await ev(`(function(){var c=document.getElementById('boardCanvas'),r=c.getBoundingClientRect();
  function pe(t,x,y){return new PointerEvent(t,{clientX:x,clientY:y,pointerId:31,bubbles:true,pointerType:'mouse'});}
  c.dispatchEvent(pe('pointerdown',r.left+40,r.top+40));
  c.dispatchEvent(pe('pointermove',r.left+120,r.top+40));
  c.dispatchEvent(pe('pointerup',r.left+120,r.top+40));return true;})()`); await sleep(120);
const ebookColor = await ev(`JSON.stringify((function(){var c=document.getElementById('boardCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(var i=0;i<d.length;i+=4){if(d[i+3]>40)return {r:d[i],g:d[i+1],b:d[i+2],a:d[i+3]};}return null;})())`);
const ec = JSON.parse(ebookColor);
log("电子书板书保持默认墨色", !!ec && ec.r < 100 && ec.g < 100 && ec.b < 100 && ec.a > 0, JSON.stringify(ec));

// ---------- 作用域独立颜色记忆 ----------
await ev(`location.hash='#/ebook/b2/1/0'`); await sleep(400);
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/线速度/.test(x.title));if(b)b.click();})()`); await sleep(700);
const labColor2 = await ev(`JSON.stringify((function(){var c=document.getElementById('labBoardCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(var i=0;i<d.length;i+=4){if(d[i+3]>40)return {r:d[i],g:d[i+1],b:d[i+2]};}return null;})())`);
const lc2 = JSON.parse(labColor2);
log("切回动画仍为亮色（作用域颜色独立记忆）", !!lc2 && lc2.r > 200 && lc2.g > 200 && lc2.b > 200, JSON.stringify(lc2));

ws.close(); try { edge.kill("SIGKILL"); } catch {} try { server.kill("SIGKILL"); } catch {}
const failed = results.filter(r => !r.ok);
console.log(`\n总计 ${results.length} 项，失败 ${failed.length} 项`);
process.exit(failed.length ? 1 : 0);
