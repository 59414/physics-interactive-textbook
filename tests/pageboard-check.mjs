import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9461, HTTP = 8211;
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
async function waitReady() { const end = Date.now() + 12000; while (Date.now() < end) { const ok = await ev(`document.readyState==='complete' && !!window.DEMO_MAP && !!document.getElementById('boardCanvas')`); if (ok) return true; await sleep(200); } return false; }

await send("Page.enable"); await send("Runtime.enable"); await send("Page.navigate", { url: URL });
if (!await waitReady()) { console.error("PAGE NOT READY", await ev(`document.readyState`)); process.exit(1); }
await ev(`localStorage.clear()`);
// 导航到 ebook 路由，等待 paint() 发布页 key
await ev(`location.hash='#/ebook/b2/1/0'`);
let keyReady = false;
for (let i = 0; i < 40; i++) { if (await ev(`!!window.__EBOOK_PAGE__ && !!window.__EBOOK_PAGE__.key`)) { keyReady = true; break; } await sleep(150); }
log("页面就绪且 ebook 页 key 已发布", keyReady, await ev(`window.__EBOOK_PAGE__ ? window.__EBOOK_PAGE__.key : 'none'`));

async function inkBox() {
  return JSON.parse(await ev(`(function(){var c=document.getElementById('boardCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0,minX=1e9,minY=1e9,maxX=-1,maxY=-1,W=c.width;for(var i=0;i<d.length;i+=4){if(d[i+3]>0){n++;var px=(i/4)%W,py=Math.floor((i/4)/W);if(px<minX)minX=px;if(px>maxX)maxX=px;if(py<minY)minY=py;if(py>maxY)maxY=py;}}return JSON.stringify({n:n,x:minX,y:minY});})()`));
}
async function drawAt(x, y) {
  await ev(`(function(){var c=document.getElementById('boardCanvas'),r=c.getBoundingClientRect();
   function pe(t,px,py){return new PointerEvent(t,{clientX:px,clientY:py,pointerId:61,bubbles:true,pointerType:'mouse'});}
   var sx=r.left+${x},sy=r.top+${y};
   c.dispatchEvent(pe('pointerdown',sx,sy));c.dispatchEvent(pe('pointermove',sx+110,sy+40));c.dispatchEvent(pe('pointerup',sx+110,sy+40));return true;})()`);
  await sleep(120);
}
async function flip(dir) { await ev(`document.getElementById('${dir}Page').click()`); await sleep(350); }
async function pageNo() { return await ev(`document.getElementById('pageIndicator').textContent`); }

// 进入第六章第1节（起始页 28）
await ev(`location.hash='#/ebook/b2/1/0'`); await sleep(500);
await ev(`document.getElementById('modeBoard').click()`); await sleep(120);
log("起始为第28页", /28/.test(await pageNo()), await pageNo());

// 第28页画一笔
await drawAt(200, 300);
const s28 = await inkBox();
log("第28页写下笔迹", s28.n > 0, JSON.stringify(s28));

// 翻到第29页：笔迹应消失
await flip('next');
log("翻到第29页", /29/.test(await pageNo()), await pageNo());
const s29empty = await inkBox();
log("第29页笔迹为空（不串页）", s29empty.n === 0, JSON.stringify(s29empty));

// 第29页画一笔（不同位置）
await drawAt(400, 500);
const s29 = await inkBox();
log("第29页写下不同笔迹", s29.n > 0, JSON.stringify(s29));

// 翻回第28页：应恢复第28页笔迹，且位置与初次一致
await flip('prev');
log("翻回第28页", /28/.test(await pageNo()), await pageNo());
const s28back = await inkBox();
log("第28页笔迹恢复（位置一致）", s28back.n > 0 && s28back.x === s28.x && s28back.y === s28.y, JSON.stringify({ first: s28, back: s28back }));

// 再到第29页：应仍是第29页自己那笔
await flip('next');
const s29back = await inkBox();
log("第29页笔迹独立保留", s29back.n > 0 && s29back.x === s29.x && s29back.y === s29.y, JSON.stringify({ first: s29, back: s29back }));

// 撤销栈按页独立：在第29页撤销，只影响第29页
await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true}))`); await sleep(150);
const s29undo = await inkBox();
log("第29页撤销后该页笔迹消失", s29undo.n === 0, JSON.stringify(s29undo));
await flip('prev');
const s28afterUndo = await inkBox();
log("第29页撤销不影响第28页笔迹", s28afterUndo.n > 0, JSON.stringify(s28afterUndo));

// 草稿按页 key 分别存储
await flip('next');
// 第29页重画一笔（撤销后为空），再保存
await drawAt(400, 500);
await ev(`(function(){var b=document.getElementById('boardSave');if(b)b.click();})()`); await sleep(150);
const s = await ev(`JSON.stringify(Object.keys(localStorage).filter(function(k){return k.indexOf('physbook.board.ebook.')===0;}))`);
const keys = JSON.parse(s);
log("草稿 key 包含页标识（bookId/章/页）", keys.some(k => /physbook\.board\.ebook\.b2\/1\//.test(k)), JSON.stringify(keys));

// 动画板书不受影响：打开演示后电子书板书隐藏，动画板书独立
// 当前停在第29页，用上一页按钮翻回第28页（含线速度热点）再点击
await flip('prev');
log("翻回第28页准备打开动画", /28/.test(await pageNo()), await pageNo());
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/线速度/.test(x.title));if(b)b.click();})()`); await sleep(800);
const labState = await ev(`JSON.stringify({labOpen:!document.getElementById('labModal').hidden,ebookHidden:getComputedStyle(document.getElementById('boardLayer')).display==='none'})`);
const ls = JSON.parse(labState);
log("打开动画后电子书板书隐藏（互不串显）", ls.labOpen && ls.ebookHidden, JSON.stringify(ls));

ws.close(); try { edge.kill("SIGKILL"); } catch {} try { server.kill("SIGKILL"); } catch {}
const failed = results.filter(r => !r.ok);
console.log(`\n总计 ${results.length} 项，失败 ${failed.length} 项`);
process.exit(failed.length ? 1 : 0);
