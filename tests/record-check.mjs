import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9381, URL = "http://127.0.0.1:8141/index.html";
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
    res.writeHead(200,{'Content-Type':ct});res.end(d);});}).listen(8141,'127.0.0.1');
`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(400);
const edge = spawn(EDGE, ["--headless=new","--no-first-run",`--remote-debugging-port=${PORT}`,
  "--user-data-dir=C:/Temp/edge-record-check","--disable-gpu","--window-size=1400,950",URL], { stdio: "ignore" });
await sleep(1400);
const tabs = await fetch(`http://127.0.0.1:${PORT}/json/list`).then(r=>r.json());
const page = tabs.find(t=>t.type==="page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pend=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async e=>{const r=await send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true});return r.result?.result?.value;};

// 打开图5.4-4
await ev(`location.hash='#/ebook/b2/0/3/22'`);
await sleep(600);
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5\.4-4/.test(x.title));if(b)b.click();})()`);
await sleep(500);

const tools = await ev(`JSON.stringify([...document.querySelectorAll('#extraTools .tool-btn')].map(b=>b.textContent))`);
log("仅保留 5 等时按钮（记录按钮已移除）", !/记录当前位置/.test(tools) && /5 等时分速度/.test(tools), tools);

// 初始播放按钮文案
const play0 = await ev(`document.getElementById('playBtn').textContent`);
log("初始为暂停按钮", /暂停/.test(play0), play0);

// 点暂停按钮 → 应定格（暂停），按钮变继续，并留下痕迹（原记录功能由暂停按钮承担）
await ev(`document.getElementById('playBtn').click()`);
await sleep(250);
const afterRec = await ev(`JSON.stringify({play:document.getElementById('playBtn').textContent,
  status:(function(){var c=document.getElementById('labCanvas');return 'ok';})()})`);
const AR = JSON.parse(afterRec);
log("点暂停后按钮变继续（承担记录功能）", /继续/.test(AR.play), AR.play);

// 定格验证：t 保持不变
const t1 = await ev(`(function(){var m=document.getElementById('metricList').textContent;return m.match(/当前水平分位移[\\s\\S]{0,40}/)?.[0]||'';})()`);
await sleep(400);
const t2 = await ev(`(function(){var m=document.getElementById('metricList').textContent;return m.match(/当前水平分位移[\\s\\S]{0,40}/)?.[0]||'';})()`);
log("记录后小球位置定格", t1 === t2, `${t1.trim()} / ${t2.trim()}`);

// 画布记录数：从状态栏读“记录 N 处”需要读 canvas 文本不易，改用 onPause 计数机制：
// 连续点暂停→继续三次，每次暂停都应留痕；通过像素变化与状态文本不存在，改为检查 canvas 内容变化
// 用 RGB 通道和做指纹：背景不透明，但新增的痕迹线条会改变 RGB 值。
const fingerprint = `(function(){var c=document.getElementById('labCanvas');var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var s=0;for(var i=0;i<d.length;i+=40)s+=d[i]+d[i+1]+d[i+2];return s;})()`;
const before = await ev(fingerprint);
// 继续 → 暂停（再留一处痕迹）
await ev(`document.getElementById('playBtn').click()`);
await sleep(350);
await ev(`document.getElementById('playBtn').click()`);
await sleep(250);
const after = await ev(fingerprint);
log("每次暂停留下痕迹（画面像素发生变化）", after !== before, `${before} → ${after}`);

// 5等时按钮
await ev(`(function(){var b=[...document.querySelectorAll('#extraTools .tool-btn')].find(x=>/5 等时分速度|关闭 5 等时/.test(x.textContent));b.click();})()`);
await sleep(250);
const five = await ev(`(function(){var b=[...document.querySelectorAll('#extraTools .tool-btn')].find(x=>/关闭 5 等时/.test(x.textContent));return !!b;})()`);
log("5等时按钮点击后切换为关闭态", five === true);
const fiveShot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
fs.writeFileSync("C:/Temp/record_shot.png", Buffer.from(fiveShot.result.data, "base64"));
log("截图已保存", true, "C:/Temp/record_shot.png");

// 继续后小球恢复运动
await ev(`document.getElementById('playBtn').click()`);
await sleep(300);
const resumed = await ev(`/暂停/.test(document.getElementById('playBtn').textContent)`);
log("点击继续后小球恢复运动", resumed === true);

ws.close();
try { edge.kill(); } catch (e) {}
try { server.kill(); } catch (e) {}
const failed = results.filter(x=>!x.ok);
console.log(`\n总计 ${results.length} 项，通过 ${results.length-failed.length}，失败 ${failed.length}`);
if (failed.length) process.exitCode = 1;
