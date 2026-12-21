import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9431, HTTP = 8181;
const URL = `http://127.0.0.1:${HTTP}/index.html?t=${Date.now()}`;
function httpJson(p) { return fetch(`http://127.0.0.1:${PORT}${p}`).then(r => r.json()); }
const results = [];
function log(name, ok, extra = "") { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`); }

// 静态断言：按钮、样式、拦截逻辑存在
const html = fs.readFileSync("index.html", "utf8");
const appjs = fs.readFileSync("app.js", "utf8");
const css = fs.readFileSync("styles.css", "utf8");
log("index.html 含课堂模式按钮", /id="classroomBtn"/.test(html));
log("app.js 含 font 放大拦截", /prop === "font"/.test(appjs) && /CLASSROOM_FONT_SCALE/.test(appjs));
log("app.js 含 lineWidth 放大拦截", /prop === "lineWidth"/.test(appjs) && /CLASSROOM_LINE_SCALE/.test(appjs));
log("app.js 含偏好持久化", /localStorage\.setItem\("pt_classroom"/.test(appjs));
log("styles.css 含课堂模式作用域", /\.classroom-mode \.metric \.m-value/.test(css) && /\.classroom-mode \.lab-notes/.test(css));

const server = spawn(process.execPath, ["-e", `
 const http=require('http'),fs=require('fs'),path=require('path');const root=process.cwd();
 http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(root,p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end('nf');return;}const x=path.extname(f),ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[x]||'application/octet-stream';s.writeHead(200,{'Content-Type':ct});s.end(d);});}).listen(${HTTP},'127.0.0.1');`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(500);
const edge = spawn(EDGE, ["--headless=new", "--no-first-run", "--no-default-browser-check", `--remote-debugging-port=${PORT}`, "--user-data-dir=C:/Temp/edge-check-classroom", "--disable-gpu", "--window-size=1280,900", "about:blank"], { stdio: "ignore" });
await sleep(1200);
let tabs; try { tabs = await httpJson("/json/new?" + encodeURIComponent(URL)); } catch { tabs = await httpJson("/json/list").then(a => a[0]); }
const ws = new WebSocket((Array.isArray(tabs) ? tabs[0] : tabs).webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
async function ev(expr) { const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }); if (r.result?.exceptionDetails) { console.error("ERR", JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return null; } return r.result?.result?.value; }
await send("Page.enable"); await send("Runtime.enable"); await send("Page.navigate", { url: URL });
async function waitReady(ms = 8000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const r = await ev(`({ready:document.readyState,demos:!!window.DEMO_MAP,btn:!!document.getElementById('classroomBtn')})`);
    if (r && r.ready === "complete" && r.demos && r.btn) return r;
    await sleep(200);
  }
  return await ev(`({ready:document.readyState,demos:!!window.DEMO_MAP,btn:!!document.getElementById('classroomBtn')})`);
}
const rd = await waitReady();
if (!rd || !rd.btn) { console.error("PAGE NOT READY", JSON.stringify(rd)); process.exit(1); }

// 清空偏好后刷新，确保从标准模式开始
await ev(`localStorage.removeItem('pt_classroom')`);
await ev(`location.reload()`); await waitReady();

// 打开线速度演示
await ev(`location.hash='#/ebook/b2/1/0'`); await sleep(500);
const opened = await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/线速度/.test(x.title));if(!b)return false;b.click();return true;})()`);
await sleep(900);
log("打开线速度演示", opened === true);

// 默认状态：body 无 classroom-mode，按钮非 active
let st = await ev(`JSON.stringify({on:document.body.classList.contains('classroom-mode'),btn:document.getElementById('classroomBtn').classList.contains('active'),pressed:document.getElementById('classroomBtn').getAttribute('aria-pressed'),metric:getComputedStyle(document.querySelector('.metric .m-value')).fontSize})`);
let stO = JSON.parse(st);
log("默认标准模式（class 未加）", stO.on === false && stO.btn === false && stO.pressed === "false", JSON.stringify(stO));
const baseMetric = parseFloat(stO.metric);

// 捕获动画在标准模式下的画布像素指纹
const shotStd = await ev(`document.getElementById('labCanvas').toDataURL('image/png').length`);

// 记录拦截前 font/lineWidth 放大倍率参照
const specs = await ev(`JSON.stringify(window.__CLASSROOM_SPECS__)`);
const sp = JSON.parse(specs);
log("放大倍率已发布", sp.font === 1.8 && sp.line === 1.5, JSON.stringify(sp));

// 点击课堂模式
await ev(`document.getElementById('classroomBtn').click()`); await sleep(500);
st = await ev(`JSON.stringify({on:document.body.classList.contains('classroom-mode'),btn:document.getElementById('classroomBtn').classList.contains('active'),pressed:document.getElementById('classroomBtn').getAttribute('aria-pressed'),metric:getComputedStyle(document.querySelector('.metric .m-value')).fontSize,notes:getComputedStyle(document.querySelector('.lab-notes')).fontSize,ls:localStorage.getItem('pt_classroom')})`);
let stC = JSON.parse(st);
log("开启后 class/按钮/aria 同步", stC.on === true && stC.btn === true && stC.pressed === "true", JSON.stringify(stC));
log("读数字号放大", parseFloat(stC.metric) > baseMetric * 1.5, `${baseMetric}→${stC.metric}`);
log("讲解字号放大", parseFloat(stC.notes) >= 20, stC.notes);
log("偏好写入 localStorage", stC.ls === "1", String(stC.ls));

// 画布像素指纹变化（字号放大后画面应不同）
const shotCls = await ev(`document.getElementById('labCanvas').toDataURL('image/png').length`);
log("画布渲染随模式变化", shotStd !== shotCls, `${shotStd}→${shotCls}`);

// 锚点判定不受影响：仍为质点圆心（半径 3~14）
const anchors = await ev(`JSON.stringify((window.__BOARD_ANCHORS__||[]).map(function(a){return a.r;}))`);
const arr = JSON.parse(anchors);
log("锚点半径仍在 3~14 区间", arr.length > 0 && arr.every(r => r >= 3 && r <= 14), JSON.stringify(arr));

// 再点一次恢复
await ev(`document.getElementById('classroomBtn').click()`); await sleep(400);
st = await ev(`JSON.stringify({on:document.body.classList.contains('classroom-mode'),metric:getComputedStyle(document.querySelector('.metric .m-value')).fontSize,ls:localStorage.getItem('pt_classroom')})`);
let stR = JSON.parse(st);
log("再点恢复标准模式", stR.on === false && Math.abs(parseFloat(stR.metric) - baseMetric) < 0.5 && stR.ls === "0", JSON.stringify(stR));

// 刷新后偏好恢复
await ev(`document.getElementById('classroomBtn').click()`); await sleep(300);
await ev(`location.reload()`); await waitReady();
const persisted = await ev(`JSON.stringify({on:document.body.classList.contains('classroom-mode'),btn:document.getElementById('classroomBtn').classList.contains('active'),text:document.getElementById('classroomBtn').textContent})`);
const pO = JSON.parse(persisted);
log("刷新后偏好恢复", pO.on === true && pO.btn === true && /课堂模式/.test(pO.text), JSON.stringify(pO));

try { edge.kill(); } catch (e) {}
try { server.kill(); } catch (e) {}
const failed = results.filter(r => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} 通过 ===`);
if (failed.length) process.exit(1);
