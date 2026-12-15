import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9371, URL = "http://127.0.0.1:8131/index.html";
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
    res.writeHead(200,{'Content-Type':ct});res.end(d);});}).listen(8131,'127.0.0.1');
`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(400);
const edge = spawn(EDGE, ["--headless=new","--no-first-run",`--remote-debugging-port=${PORT}`,
  "--user-data-dir=C:/Temp/edge-replace-projectile","--disable-gpu","--window-size=1400,950",URL], { stdio: "ignore" });
await sleep(1400);
const tabs = await fetch(`http://127.0.0.1:${PORT}/json/list`).then(r=>r.json());
const page = tabs.find(t=>t.type==="page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pend=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async e=>{const r=await send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true});return r.result?.result?.value;};

// 1) 旧 demo 未注册，新 demo 已注册
const reg = await ev(`JSON.stringify({old:!!window.DEMO_MAP['projectile'],fresh:!!window.DEMO_MAP['fig544-horizontal'],count:window.DEMOS.length})`);
const r = JSON.parse(reg);
log("旧 projectile 动画已彻底移除", r.old === false, reg);
log("新图5.4-4平抛动画已注册", r.fresh === true && r.count === 61, `count=${r.count}`);

// 2) 非第五章章节 topic 入口（data.js，书 b1 必修一自由落体）打开的是新动画
await ev(`location.hash='#/book/b1'`);
await sleep(450);
const topicDemo = await ev(`(function(){
  var cards=[...document.querySelectorAll('[data-demo]')];
  return JSON.stringify({n:cards.length, ids:cards.map(function(c){return c.getAttribute('data-demo');})});
})()`);
log("必修一 topic 入口不再引用旧动画", !/projectile/.test(topicDemo), topicDemo);

// 3) 第五章教材页上的所有热点，demo 都能解析到真实动画
await ev(`location.hash='#/ebook/b2/0/3/22'`);
await sleep(600);
const hotspotCheck = await ev(`(function(){
  var hints=[...document.querySelectorAll('#hintList [data-hint]')];
  return JSON.stringify(hints.map(function(b){var id=b.getAttribute('data-hint');return {id:id, ok: !!window.DEMO_MAP[id]};}));
})()`);
const hs = JSON.parse(hotspotCheck);
log("第22页热点全部指向有效动画", hs.length > 0 && hs.every(x=>x.ok), hotspotCheck);

// 4) 打开图5.4-4热点，确认是新动画（含 α/β 与 tanα=2tanβ）
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5.4-4/.test(x.title));if(b)b.click();})()`);
await sleep(550);
const lab = await ev(`JSON.stringify({hidden:document.getElementById('labModal').hidden,
  title:document.getElementById('labTitle').textContent,
  params:document.querySelectorAll('#paramList .param-row').length,
  metrics:document.getElementById('metricList').textContent,
  notes:document.getElementById('labNotes').textContent})`);
const L = JSON.parse(lab);
log("图5.4-4热点打开新平抛动画", L.hidden === false && /图5.4-4/.test(L.title), L.title);
log("新动画有夹角 α / β 读数", /α/.test(L.metrics) && /β/.test(L.metrics));
log("新动画含课本结论 tanα = 2tanβ", /tanα = 2tanβ/.test(L.notes));
log("新动画四个参数（v0/h/g/ballSize）", L.params === 4, `rows=${L.params}`);

// 5) 画布正常绘制
const painted = await ev(`(function(){var c=document.getElementById('labCanvas');var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()`);
log("新动画画布已绘制", painted > 1000, `pixels=${painted}`);

// 6) 书内第14页（PDF19）第二个图「图5.4-1 速度的分解」也指向新平抛动画
await ev(`(function(){document.querySelector('.stage-actions [data-close]')?.click();})()`);
await ev(`location.hash='#/ebook/b2/0/3/19'`);
await sleep(650);
const p19 = await ev(`(function(){
  var hints=[...document.querySelectorAll('#hintList [data-hint]')];
  return JSON.stringify(hints.map(function(b){return {title:b.textContent.trim(), id:b.getAttribute('data-hint')};}));
})()`);
const P = JSON.parse(p19);
const fig541 = P.find(x=>/图5\.4-1/.test(x.title));
log("第19页含图5.4-1热点且指向新动画", !!fig541 && fig541.id === 'fig544-horizontal', p19);
const oldVec = await ev(`!!window.DEMO_MAP['fig541-veldecomp']`);
log("旧矢量分解 demo 已移除", oldVec === false);
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5\.4-1/.test(x.title));if(b)b.click();})()`);
await sleep(550);
const lab2 = await ev(`JSON.stringify({hidden:document.getElementById('labModal').hidden,
  title:document.getElementById('labTitle').textContent,
  notes:document.getElementById('labNotes').textContent})`);
const L2 = JSON.parse(lab2);
log("图5.4-1热点打开新平抛动画", L2.hidden === false && /图5\.4-4/.test(L2.title) && /tanα = 2tanβ/.test(L2.notes), L2.title);

ws.close();
try { edge.kill(); } catch (e) {}
try { server.kill(); } catch (e) {}
const failed = results.filter(x=>!x.ok);
console.log(`\n总计 ${results.length} 项，通过 ${results.length-failed.length}，失败 ${failed.length}`);
if (failed.length) process.exitCode = 1;
