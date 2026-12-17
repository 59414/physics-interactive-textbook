import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9397, URL = "http://127.0.0.1:8161/index.html";
const results = [];
function log(name, ok, extra = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`);
}

const server = spawn(process.execPath, ["-e", `
  const http=require('http'),fs=require('fs'),path=require('path');
  http.createServer((q,s)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';
    const f=path.join(process.cwd(),p);fs.readFile(f,(e,d)=>{if(e){s.writeHead(404);s.end();return;}
    const x=path.extname(f);s.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[x]||'text/plain'});s.end(d);});}).listen(8161,'127.0.0.1');
`], { cwd: process.cwd(), stdio: "ignore" });
await sleep(500);
const edge = spawn(EDGE, ["--headless=new","--no-first-run",`--remote-debugging-port=${PORT}`,
  "--user-data-dir=C:/Temp/edge-labboard-check","--disable-gpu","--window-size=1400,950",URL], { stdio: "ignore" });
await sleep(2200);
let tabs = await fetch(`http://127.0.0.1:${PORT}/json/list`).then(r=>r.json());
let page = tabs.find(t=>t.type==="page" && t.url.includes("8161"));
if (!page) { await fetch(`http://127.0.0.1:${PORT}/json/new?`+encodeURIComponent(URL)); await sleep(1200);
  tabs = await fetch(`http://127.0.0.1:${PORT}/json/list`).then(r=>r.json());
  page = tabs.find(t=>t.type==="page" && t.url.includes("8161")); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pend=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
const ev=async e=>{const r=await send("Runtime.evaluate",{expression:e,returnByValue:true,awaitPromise:true});
  if(r.result?.exceptionDetails)console.log("EVALERR",JSON.stringify(r.result.exceptionDetails.exception?.description||"").slice(0,300));
  return r.result?.result?.value;};
await send("Page.enable"); await send("Runtime.enable");

// 画布非透明像素计数
const painted = (canvasId) => `(function(){var c=document.getElementById('${canvasId}');if(!c)return -1;var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()`;

await ev(`location.hash='#/ebook/b2/0/3/22'`); await sleep(750);

// 1. 两块板书层都存在
let o = JSON.parse(await ev(`JSON.stringify({
  ebook:!!document.getElementById('boardLayer'),
  lab:!!document.getElementById('labBoardLayer'),
  ebookCanvas:!!document.getElementById('boardCanvas'),
  labCanvas:!!document.getElementById('labBoardCanvas')
})`));
log("两块独立板书层与画布均存在", o.ebook&&o.lab&&o.ebookCanvas&&o.labCanvas, JSON.stringify(o));

// 电子书板书：切板书模式并画几笔
await ev(`document.getElementById('modeBoard').click()`); await sleep(200);
const ebookBefore = await ev(painted("boardCanvas"));
await ev(`(function(){var c=document.getElementById('boardCanvas');
  function pe(x,y){c.dispatchEvent(new PointerEvent('pointerdown',{clientX:x,clientY:y,pointerId:1,bubbles:true,pointerType:'mouse'}));
    c.dispatchEvent(new PointerEvent('pointerup',{clientX:x,clientY:y,pointerId:1,bubbles:true,pointerType:'mouse'}));}
  for(var i=0;i<6;i++)pe(300+i*18,400+i*12);})()`);
await sleep(150);
const ebookAfter = await ev(painted("boardCanvas"));
log("电子书板书可书写", ebookAfter > ebookBefore && ebookAfter > 50, `${ebookBefore}→${ebookAfter}`);

// 2. 打开动画弹窗：电子书层隐藏、动画层显示
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5\\.4-4/.test(x.title));if(b)b.click();})()`);
await sleep(700);
o = JSON.parse(await ev(`JSON.stringify({
  modalHidden:document.getElementById('labModal').hidden,
  labOpen:document.body.classList.contains('lab-open'),
  ebookDisplay:getComputedStyle(document.getElementById('boardLayer')).display,
  labHidden:document.getElementById('labBoardLayer').hidden,
  labRect:(function(){var r=document.getElementById('labBoardCanvas').getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height)};})()
})`));
log("打开弹窗后电子书层隐藏、动画层显示", o.modalHidden===false&&o.labOpen&&o.ebookDisplay==='none'&&o.labHidden===false&&o.labRect.w>100, JSON.stringify(o));

// 3. 两份数据独立：动画层初始无笔迹，电子书笔迹不串到动画
const labAtOpen = await ev(painted("labBoardCanvas"));
const ebookStill = await ev(painted("boardCanvas"));
log("电子书笔迹不串入动画板书", labAtOpen === 0, `lab=${labAtOpen}`);
log("动画打开时电子书笔迹仍在", ebookStill > 50, `ebook=${ebookStill}`);

// 4. 动画板书可书写
await ev(`(function(){var c=document.getElementById('labBoardCanvas');
  function pe(x,y){c.dispatchEvent(new PointerEvent('pointerdown',{clientX:x,clientY:y,pointerId:2,bubbles:true,pointerType:'mouse'}));
    c.dispatchEvent(new PointerEvent('pointerup',{clientX:x,clientY:y,pointerId:2,bubbles:true,pointerType:'mouse'}));}
  for(var i=0;i<6;i++)pe(500+i*20,300+i*14);})()`);
await sleep(150);
const labDrawn = await ev(painted("labBoardCanvas"));
log("动画板书可书写", labDrawn > 50, `lab=${labDrawn}`);

// 5. 切回点击模式：动画笔迹保留
await ev(`document.getElementById('modeClick').click()`); await sleep(150);
const labAfterClick = await ev(painted("labBoardCanvas"));
const labPassive = await ev(`getComputedStyle(document.getElementById('labBoardLayer')).pointerEvents`);
log("切回点击模式动画笔迹保留且不挡点击", labAfterClick===labDrawn && labPassive==='none', `px=${labAfterClick},pe=${labPassive}`);

// 6. 清空只作用于当前(动画)板书，不影响电子书
await ev(`document.getElementById('modeBoard').click()`); await sleep(120);
await ev(`document.getElementById('boardClear').click()`); await sleep(150);
const labCleared = await ev(painted("labBoardCanvas"));
const ebookUntouched = await ev(painted("boardCanvas"));
log("清空只清动画板书，电子书笔迹不受影响", labCleared===0 && ebookUntouched>50, `lab=${labCleared},ebook=${ebookUntouched}`);

// 7. 关闭弹窗：动画笔迹保留，电子书板书恢复显示且笔迹保留（切走再切回不丢失）
await ev(`(function(){var c=document.getElementById('labBoardCanvas');
  c.dispatchEvent(new PointerEvent('pointerdown',{clientX:600,clientY:350,pointerId:3,bubbles:true,pointerType:'mouse'}));
  c.dispatchEvent(new PointerEvent('pointerup',{clientX:600,clientY:350,pointerId:3,bubbles:true,pointerType:'mouse'}));})()`);
await sleep(120);
const labBeforeClose = await ev(painted("labBoardCanvas"));
await ev(`document.querySelector('.stage-actions .close-btn').click()`); await sleep(350);
o = JSON.parse(await ev(`JSON.stringify({
  modalHidden:document.getElementById('labModal').hidden,
  ebookDisplay:getComputedStyle(document.getElementById('boardLayer')).display,
  ebookStill:(function(){var c=document.getElementById('boardCanvas');var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()
})`));
log("关闭弹窗后电子书板书恢复显示且保留笔迹", o.modalHidden===true&&o.ebookDisplay!=='none'&&o.ebookStill>50, JSON.stringify(o));

// 8. 再次打开动画：动画笔迹原样恢复
await ev(`(function(){var b=[...document.querySelectorAll('.hotspot')].find(x=>/图5\\.4-4/.test(x.title));if(b)b.click();})()`);
await sleep(600);
const labReopen = await ev(painted("labBoardCanvas"));
log("切回动画后板书笔迹恢复（切换不丢失）", labBeforeClose>0 && labReopen===labBeforeClose, `before=${labBeforeClose},reopen=${labReopen}`);

// 9. 动画界面放大后可滚动到任意位置
for(let i=0;i<10;i++){await ev(`document.getElementById('zoomIn').click()`);await sleep(40);}
await sleep(300);
o = JSON.parse(await ev(`JSON.stringify({
  zoom:document.documentElement.style.zoom,
  zoomed:document.body.classList.contains('zoomed'),
  modalOverflow:getComputedStyle(document.getElementById('labModal')).overflow,
  dialogW:Math.round(document.querySelector('.lab-dialog').getBoundingClientRect().width),
  viewW:Math.round(document.getElementById('labModal').clientWidth)
})`));
const scrolled = await ev(`(function(){var m=document.getElementById('labModal');m.scrollTo(300,200);return JSON.stringify({left:m.scrollLeft,top:m.scrollTop});})()`);
const sc = JSON.parse(scrolled);
log("动画放大后弹窗可滚动到任意位置", o.zoom==='2'&&o.zoomed&&o.modalOverflow==='auto'&&o.dialogW>o.viewW&&sc.left>0&&sc.top>0, JSON.stringify(o)+' '+scrolled);

// 10. 点击模式：放大后鼠标拖动能横向 + 纵向平移（用户实际操作路径）
await ev(`document.getElementById('modeClick').click()`); await sleep(200);
const mousePan = await ev(`(function(){
  var m=document.getElementById('labModal'); m.scrollLeft=300; m.scrollTop=150;
  var before={x:m.scrollLeft,y:m.scrollTop};
  var t=document.getElementById('labStage');
  function pe(type,x,y){return new PointerEvent(type,{clientX:x,clientY:y,pointerId:7,button:0,buttons:1,pointerType:'mouse',bubbles:true,cancelable:true});}
  t.dispatchEvent(pe('pointerdown',700,400)); t.dispatchEvent(pe('pointermove',600,340));
  t.dispatchEvent(pe('pointermove',500,280)); t.dispatchEvent(pe('pointerup',500,280));
  return JSON.stringify({before:before,after:{x:m.scrollLeft,y:m.scrollTop}});})()`);
const mp = JSON.parse(mousePan);
log("点击模式鼠标拖动双向平移", mp.after.x>mp.before.x && mp.after.y>mp.before.y, mousePan);

// 11. 板书模式：放大后双指滑动能横向 + 纵向平移
await ev(`document.getElementById('modeBoard').click()`); await sleep(200);
const touchPan = await ev(`(function(){
  var m=document.getElementById('labModal'); m.scrollLeft=300; m.scrollTop=150;
  var before={x:m.scrollLeft,y:m.scrollTop};
  var c=document.getElementById('labBoardCanvas');
  function pe(type,x,y,id){return new PointerEvent(type,{clientX:x,clientY:y,pointerId:id,pointerType:'touch',bubbles:true,cancelable:true});}
  c.dispatchEvent(pe('pointerdown',600,300,11)); c.dispatchEvent(pe('pointerdown',720,300,12));
  c.dispatchEvent(pe('pointermove',500,240,11)); c.dispatchEvent(pe('pointermove',620,240,12));
  c.dispatchEvent(pe('pointerup',500,240,11)); c.dispatchEvent(pe('pointerup',620,240,12));
  return JSON.stringify({before:before,after:{x:m.scrollLeft,y:m.scrollTop}});})()`);
const tp = JSON.parse(touchPan);
log("板书模式双指双向平移", tp.after.x>tp.before.x && tp.after.y>tp.before.y, touchPan);

ws.close();
try{edge.kill("SIGKILL");}catch{}
try{server.kill("SIGKILL");}catch{}
const fail=results.filter(r=>!r.ok).length;
console.log(`\n总计 ${results.length} 项，失败 ${fail} 项`);
process.exit(fail?1:0);
