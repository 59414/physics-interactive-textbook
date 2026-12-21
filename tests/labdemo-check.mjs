import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9491, HTTP = 8241;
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
async function waitReady() { const end = Date.now() + 12000; while (Date.now() < end) { const ok = await ev(`document.readyState==='complete' && !!window.DEMO_MAP && !!document.getElementById('labBoardCanvas')`); if (ok) return true; await sleep(200); } return false; }

await send("Page.enable"); await send("Runtime.enable"); await send("Page.navigate", { url: URL });
if (!await waitReady()) { const diag = await ev(`JSON.stringify({r:document.readyState,d:!!window.DEMO_MAP,c:!!document.getElementById('labBoardCanvas')})`); console.error("PAGE NOT READY", diag); process.exit(1); }
await ev(`localStorage.clear()`);
await ev(`location.hash='#/ebook/b2/1/0'`); await sleep(600);

const inkCount = `(function(){var c=document.getElementById('labBoardCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0;for(var i=3;i<d.length;i+=4){if(d[i]>0)n++;}return n;})()`;
function openByTitle(t) { return `(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/${t}/.test(x.title));if(!b)return 'no-hotspot';b.click();return 'ok';})()`; }
function closeLab() { return `(function(){var b=document.querySelector('#labModal [data-close]');if(b)b.click();})()`; }
async function drawAt(x, y) {
  await ev(`(function(){var c=document.getElementById('labBoardCanvas'),r=c.getBoundingClientRect();
   function pe(t,px,py){return new PointerEvent(t,{clientX:px,clientY:py,pointerId:71,bubbles:true,pointerType:'mouse'});}
   var sx=r.left+${x},sy=r.top+${y};
   c.dispatchEvent(pe('pointerdown',sx,sy));c.dispatchEvent(pe('pointermove',sx+120,sy+50));c.dispatchEvent(pe('pointerup',sx+120,sy+50));return true;})()`);
  await sleep(150);
}
async function demoId() { return await ev(`document.getElementById('labModal').dataset.demoId`); }

// 1) 打开动画 A（线速度），进入板书模式，画一笔
let r = await ev(openByTitle('线速度')); await sleep(700);
log("打开线速度动画", r === 'ok' && (await demoId()) === 'ch6-linear-velocity', await demoId());
await ev(`document.getElementById('modeBoard').click()`); await sleep(120);
await drawAt(140, 140);
const inkA = await ev(inkCount);
log("动画A写入笔迹", inkA > 0, `ink=${inkA}`);

// 2) 关闭弹窗，打开动画 B（齿轮）——笔迹应清空，不串页
await ev(closeLab()); await sleep(400);
r = await ev(openByTitle('齿轮')); await sleep(700);
log("切换到齿轮动画", r === 'ok' && (await demoId()) === 'ch6-circular', await demoId());
const inkB = await ev(inkCount);
log("切换动画后笔迹清空（不串页）", inkB === 0, `ink=${inkB}`);

// 3) 在动画 B 画不同位置的笔迹
await ev(`document.getElementById('modeBoard').click()`); await sleep(120);
await drawAt(260, 90);
const inkB2 = await ev(inkCount);
log("动画B写入独立笔迹", inkB2 > 0, `ink=${inkB2}`);

// 4) 在动画 B 撤销，不应影响动画 A 的归档
await ev(`document.getElementById('boardUndo').click()`); await sleep(200);
const inkB3 = await ev(inkCount);
log("动画B撤销只影响自身", inkB3 === 0, `ink=${inkB3}`);

// 5) 切回动画 A，笔迹应原样恢复
await ev(closeLab()); await sleep(400);
r = await ev(openByTitle('线速度')); await sleep(700);
const inkA2 = await ev(inkCount);
log("切回动画A笔迹恢复", inkA2 > 0 && Math.abs(inkA2 - inkA) <= inkA * 0.25, `before=${inkA} after=${inkA2}`);

// 6) 动画板书与电子书板书互不串显：关闭弹窗后电子书画布无笔迹
await ev(closeLab()); await sleep(400);
const ebookInk = await ev(`(function(){var c=document.getElementById('boardCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0;for(var i=3;i<d.length;i+=4){if(d[i]>0)n++;}return n;})()`);
log("动画笔迹不串到电子书", ebookInk === 0, `ink=${ebookInk}`);

// 7) 草稿按 demo 分开存储：分别保存 A、B 草稿，key 不同
await ev(openByTitle('线速度')); await sleep(700);
await ev(`document.getElementById('boardSave').click()`); await sleep(150);
await ev(closeLab()); await sleep(400);
await ev(openByTitle('齿轮')); await sleep(700);
await drawAt(150, 120); // 齿轮笔迹此前已撤销，补一笔才能保存
await ev(`document.getElementById('boardSave').click()`); await sleep(150);
const keys = JSON.parse(await ev(`JSON.stringify(Object.keys(localStorage).filter(function(k){return k.indexOf('physbook.board.lab.')===0;}))`));
log("草稿按 demo 分别存储", keys.some(k => k.includes('ch6-linear-velocity')) && keys.some(k => k.includes('ch6-circular')), keys.join(','));

console.log(`\n${results.filter(x => x.ok).length}/${results.length} checks passed`);
if (results.some(x => !x.ok)) process.exitCode = 1;
ws.close(); try { edge.kill(); } catch (e) {} try { server.kill(); } catch (e) {}
