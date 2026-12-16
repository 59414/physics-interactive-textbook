import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9361, URL = "http://127.0.0.1:8121/index.html";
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
    res.writeHead(200,{'Content-Type':ct});res.end(d);});}).listen(8121,'127.0.0.1');
`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(400);
const edge = spawn(EDGE, ["--headless=new","--no-first-run",`--remote-debugging-port=${PORT}`,
  "--user-data-dir=C:/Temp/edge-horizontal-check","--disable-gpu","--window-size=1400,950",URL], { stdio: "ignore" });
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

// 打开书内第17页（PDF 22）
await ev(`location.hash='#/ebook/b2/0/3/22'`);
await sleep(650);

const spots = await ev(`JSON.stringify([...document.querySelectorAll('.hotspot')].map(b=>b.title))`);
log("第22页含图5.4-4与图5.4-5两个热点",
  /图5\.4-4/.test(spots) && /图5\.4-5/.test(spots), spots);

await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5\.4-4/.test(x.title));if(b)b.click();})()`);
await sleep(650);

let lab = JSON.parse(await ev(`JSON.stringify({hidden:document.getElementById('labModal').hidden,
  title:document.getElementById('labTitle').textContent,
  params:document.querySelectorAll('#paramList .param-row').length,
  metrics:document.querySelectorAll('#metricList .metric-item').length})`));
log("热点打开平抛动画弹窗", lab.hidden === false && /图5\.4-4/.test(lab.title), JSON.stringify(lab));
log("四个参数滑块已渲染", lab.params === 4, `rows=${lab.params}`);

const vals = await ev(`JSON.stringify([...document.querySelectorAll('#paramList [data-role=number]')].map(i=>i.value))`);
log("参数默认值为 v₀=6 h=6 g=10", /6/.test(vals) && vals.includes("10"), vals);

// 暂停后设参数，检查读数与画面变化
await ev(`(function(){var b=document.getElementById('playBtn');if(b.textContent.indexOf('暂停')>=0)b.click();})()`);
await sleep(120);
await ev(`(function(){
  var row=[...document.querySelectorAll('#paramList .param-row')].find(r=>/v₀/.test(r.textContent));
  var s=row.querySelector('[data-role=range]');s.value=12;s.dispatchEvent(new Event('input',{bubbles:true}));
})()`);
await sleep(200);
const mAfter = await ev(`(function(){var t=document.getElementById('metricList').textContent;
  return /水平分速度 vₓ12/.test(t) && /水平射程 l13\.1/.test(t);})()`);
log("v₀ 调为 12 后读数实时更新", mAfter === true);

// 检查画布已绘制（有非透明像素）
const painted = await ev(`(function(){var c=document.getElementById('labCanvas');var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()`);
log("画布已绘制内容", painted > 1000, `pixels=${painted}`);

// 截图
const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
fs.writeFileSync("C:/Temp/horizontal_shot.png", Buffer.from(shot.result.data, "base64"));
log("截图已保存", true, "C:/Temp/horizontal_shot.png");

// 说明栏包含 tanα=2tanβ
await ev(`(function(){var b=document.getElementById('playBtn');if(b.textContent.indexOf('播放')>=0)b.click();})()`);
await sleep(150);
const notes = await ev(`document.getElementById('labNotes').textContent`);
log("实验说明含 tanα = 2tanβ", /tanα = 2tanβ/.test(notes || ""));

// 关闭
await ev(`document.querySelector('.stage-actions .close-btn').click()`);
await sleep(200);
log("可正常关闭弹窗", await ev(`document.getElementById('labModal').hidden===true`));

ws.close();
try{edge.kill("SIGKILL");}catch{}
try{server.kill("SIGKILL");}catch{}
const fail=results.filter(r=>!r.ok).length;
console.log(`\n总计 ${results.length} 项，失败 ${fail} 项`);
process.exit(fail?1:0);
