import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PORT = 9333;
const URL = "http://127.0.0.1:8099/index.html";

function httpJson(path) {
  return fetch(`http://127.0.0.1:${PORT}${path}`).then(r => r.json());
}

const results = [];
function log(name, ok, extra = "") {
  results.push({ name, ok, extra });
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`);
}

async function main() {
  // 静态服务器
  const server = spawn(process.execPath, ["-e", `
    const http=require('http'),fs=require('fs'),path=require('path');
    const root=process.cwd();
    http.createServer((req,res)=>{
      let p=decodeURIComponent(req.url.split('?')[0]); if(p==='/')p='/index.html';
      const f=path.join(root,p);
      fs.readFile(f,(e,d)=>{ if(e){res.writeHead(404);res.end('nf');return;}
        const ext=path.extname(f); const ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[ext]||'application/octet-stream';
        res.writeHead(200,{'Content-Type':ct}); res.end(d); });
    }).listen(8099,'127.0.0.1');
  `], { cwd: process.cwd(), stdio: "ignore" });
  await sleep(500);

  const edge = spawn(EDGE, [
    "--headless=new", "--no-first-run", "--no-default-browser-check",
    `--remote-debugging-port=${PORT}`, "--user-data-dir=C:/Temp/edge-probe-pagetools",
    "--disable-gpu", "--window-size=1280,900", "about:blank"
  ], { stdio: "ignore" });
  await sleep(1200);

  let tabs;
  try { tabs = await httpJson("/json/new?" + encodeURIComponent(URL)); }
  catch { tabs = await httpJson("/json/list").then(a => a[0]); }
  const wsUrl = (Array.isArray(tabs) ? tabs[0] : tabs).webSocketDebuggerUrl;
  if (!wsUrl) throw new Error("no websocket debugger url");

  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  function send(method, params = {}) {
    return new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  }
  async function evalJs(expr) {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) {
      console.error("EVAL ERROR:", JSON.stringify(r.result.exceptionDetails).slice(0, 500));
      return { __err: r.result.exceptionDetails.text };
    }
    if (r.error) { console.error("CDP ERROR:", JSON.stringify(r.error)); return null; }
    return r.result?.result?.value;
  }
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: URL });
  await sleep(900);

  // 1. 初始状态：点击模式激活，板书层可见但不接管指针，工具条存在
  let s = await evalJs(`JSON.stringify({
    tools: !!document.getElementById('pageTools'),
    clickActive: document.getElementById('modeClick').classList.contains('active'),
    layerHidden: document.getElementById('boardLayer').hidden,
    passive: document.getElementById('boardLayer').classList.contains('board-passive'),
    pointerEvents: getComputedStyle(document.getElementById('boardLayer')).pointerEvents,
    zoom: document.getElementById('zoomLabel').textContent
  })`);
  let o = JSON.parse(s);
  log("工具条与初始状态", o.tools && o.clickActive && !o.layerHidden && o.passive && o.pointerEvents === "none" && o.zoom === "100%", JSON.stringify(o));

  // 2. 放大到 200%
  await evalJs(`(function(){for(let i=0;i<12;i++)document.getElementById('zoomIn').click();})()`);
  s = await evalJs(`JSON.stringify({zoom:document.getElementById('zoomLabel').textContent, rootZoom:document.documentElement.style.zoom})`);
  o = JSON.parse(s);
  log("放大上限 200%", o.zoom === "200%" && o.rootZoom === "2", JSON.stringify(o));

  // 2b. 放大后横纵两个方向都能滚动，可查看任意位置
  await sleep(150);
  s = await evalJs(`JSON.stringify((function(){
    const de=document.documentElement;
    const r={scrollW:de.scrollWidth,clientW:de.clientWidth,scrollH:de.scrollHeight,clientH:de.clientHeight,bodyW:document.body.style.width};
    window.scrollTo({left:400,top:300,behavior:'instant'});
    r.sx=window.scrollX; r.sy=window.scrollY;
    return r;
  })())`);
  o = JSON.parse(s);
  log("放大后可横向纵向滑动查看", o.scrollW > o.clientW && o.scrollH > o.clientH && o.sx > 0 && o.sy > 0 && /px/.test(o.bodyW), JSON.stringify(o));

  // 3. 缩小回到 100%
  await evalJs(`(function(){for(let i=0;i<12;i++)document.getElementById('zoomOut').click();})()`);
  s = await evalJs(`document.getElementById('zoomLabel').textContent`);
  log("缩小下限 100%", s === "100%", String(s));

  // 3b. 缩小回 100% 后恢复自然宽度，无多余横向滚动
  await sleep(150);
  s = await evalJs(`JSON.stringify((function(){
    window.scrollTo({left:0,top:0,behavior:'instant'});
    return {bodyW:document.body.style.width,scrollW:document.documentElement.scrollWidth,clientW:document.documentElement.clientWidth,rootZoom:document.documentElement.style.zoom};
  })())`);
  o = JSON.parse(s);
  log("缩小后恢复自然布局", o.bodyW === "" && o.scrollW === o.clientW && o.rootZoom === "", JSON.stringify(o));

  // 4. 切到板书模式
  await evalJs(`document.getElementById('modeBoard').click()`);
  s = await evalJs(`JSON.stringify({
    boardActive: document.getElementById('modeBoard').classList.contains('active'),
    layerHidden: document.getElementById('boardLayer').hidden,
    passive: document.getElementById('boardLayer').classList.contains('board-passive'),
    pointerEvents: getComputedStyle(document.getElementById('boardLayer')).pointerEvents,
    penHidden: document.getElementById('penTools').hidden,
    bodyBoard: document.body.classList.contains('board-mode')
  })`);
  o = JSON.parse(s);
  log("板书模式切换", o.boardActive && !o.layerHidden && !o.passive && o.pointerEvents !== "none" && !o.penHidden && o.bodyBoard, JSON.stringify(o));

  // 5. 书写一笔（用 pointer 事件在画布中心画），检测画布有像素
  const drawExpr = `(function(){
    const c=document.getElementById('boardCanvas'); const r=c.getBoundingClientRect();
    function pe(t,x,y){return new PointerEvent(t,{clientX:x,clientY:y,pointerId:1,bubbles:true});}
    const cx=r.left+r.width/2, cy=r.top+r.height/2;
    c.dispatchEvent(pe('pointerdown',cx,cy));
    for(let i=1;i<=10;i++) c.dispatchEvent(pe('pointermove',cx+i*8,cy+i*4));
    c.dispatchEvent(pe('pointerup',cx+80,cy+40));
    const ctx=c.getContext('2d'); const d=ctx.getImageData(0,0,c.width,c.height).data;
    let n=0; for(let i=3;i<d.length;i+=4){if(d[i]>0){n++;break;}}
    return n>0;
  })()`;
  let drew = await evalJs(drawExpr);
  log("板书书写产生笔迹", drew === true, String(drew));

  // 6. 擦除按钮激活
  await evalJs(`document.getElementById('boardErase').click()`);
  s = await evalJs(`document.getElementById('boardErase').classList.contains('active')`);
  log("擦除按钮激活", s === true, String(s));

  // 7. 用橡皮擦沿笔迹拖动，验证像素被抹掉（destination-out）
  //    先在无笔迹区域画一笔记录基线，再擦掉它，比较 alpha 像素数量。
  const eraseExpr = `(function(){
    const c=document.getElementById('boardCanvas'); const ctx=c.getContext('2d'); const r=c.getBoundingClientRect();
    // 清空
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);ctx.restore();
    function pe(t,x,y){return new PointerEvent(t,{clientX:x,clientY:y,pointerId:2,bubbles:true});}
    function count(){const d=ctx.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;}
    // 先用笔（退出擦除）画一条长线
    document.querySelector('[data-pen-color]').click();
    const y=r.top+200;
    c.dispatchEvent(pe('pointerdown',r.left+100,y));
    for(let i=1;i<=40;i++)c.dispatchEvent(pe('pointermove',r.left+100+i*10,y));
    c.dispatchEvent(pe('pointerup',r.left+500,y));
    const before=count();
    // 激活擦除，沿同一条线擦一遍（橡皮直径>=16）
    document.getElementById('boardErase').click();
    c.dispatchEvent(pe('pointerdown',r.left+100,y));
    for(let i=1;i<=40;i++)c.dispatchEvent(pe('pointermove',r.left+100+i*10,y));
    c.dispatchEvent(pe('pointerup',r.left+500,y));
    const after=count();
    return {before,after};
  })()`;
  o = await evalJs(eraseExpr);
  log("擦除抹掉笔迹", o && o.before > 0 && o.after < o.before, JSON.stringify(o));

  // 8. 三档笔迹粗细生效
  const widthExpr = `(function(){
    const btns=[...document.querySelectorAll('[data-pen-width]')];
    btns.forEach(b=>b.click());
    return btns.map(b=>b.classList.contains('active'));
  })()`;
  o = await evalJs(widthExpr);
  log("三档笔迹可选", Array.isArray(o) && o[o.length-1] === true, JSON.stringify(o));

  // 9. 切回点击模式：笔迹仍在且图层不阻挡点击
  await evalJs(`document.querySelector('[data-pen-color]').click()`); // 退出擦除，用画笔
  const pixelsBefore = await evalJs(`(function(){
    const c=document.getElementById('boardCanvas'), ctx=c.getContext('2d');
    function pe(t,x,y){return new PointerEvent(t,{clientX:x,clientY:y,pointerId:3,bubbles:true});}
    const r=c.getBoundingClientRect(), y=r.top+260;
    c.dispatchEvent(pe('pointerdown',r.left+120,y));
    for(let i=1;i<=20;i++) c.dispatchEvent(pe('pointermove',r.left+120+i*8,y));
    c.dispatchEvent(pe('pointerup',r.left+280,y));
    const d=ctx.getImageData(0,0,c.width,c.height).data;
    let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>0) n++;
    return n;
  })()`);
  await evalJs(`document.getElementById('modeClick').click()`);
  s = await evalJs(`JSON.stringify({
    layerHidden: document.getElementById('boardLayer').hidden,
    passive: document.getElementById('boardLayer').classList.contains('board-passive'),
    pointerEvents: getComputedStyle(document.getElementById('boardLayer')).pointerEvents,
    clickActive: document.getElementById('modeClick').classList.contains('active'),
    pixels: (function(){const c=document.getElementById('boardCanvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()
  })`);
  o = JSON.parse(s);
  log("切回点击模式后笔迹保留且不阻挡点击",
    !o.layerHidden && o.passive && o.pointerEvents === "none" && o.clickActive && o.pixels === pixelsBefore,
    JSON.stringify(o) + ` · before=${pixelsBefore}`);

  // 10. 七色光渐变取色滑动条 + 独立白色按钮
  s = await evalJs(`(function(){
    const r=document.getElementById('penColorRange'), w=document.querySelector('[data-pen-color="#ffffff"]');
    const bg=getComputedStyle(r).backgroundImage;
    const out=[];
    [0,17,33,50,67,83,100].forEach(function(v){ r.value=v; r.dispatchEvent(new Event('input',{bubbles:true}));
      out.push(r.style.getPropertyValue('--c').trim()); });
    w.click();
    const white=r.style.getPropertyValue('--c').trim();
    return JSON.stringify({hasRange:!!r, hasWhite:!!w, gradient:bg.indexOf('gradient')>=0, ramp:out, white:white});
  })()`);
  o = JSON.parse(s);
  log("七色光渐变滑动条取色 + 白色按钮",
    o.hasRange && o.hasWhite && o.gradient &&
    o.ramp[0]==='#e53935' && o.ramp[1]==='#fb8c00' && o.ramp[2]==='#fdd835' && o.ramp[3]==='#43a047' &&
    o.ramp[4]==='#1e88e5' && o.ramp[5]==='#3949ab' && o.ramp[6]==='#8e24aa' &&
    o.white==='#ffffff', JSON.stringify(o));

  // 11. 不持久化：无 localStorage 笔迹键
  s = await evalJs(`JSON.stringify({ls:Object.keys(localStorage), ss:Object.keys(sessionStorage)})`);
  o = JSON.parse(s);
  log("笔迹不持久化", o.ls.length === 0 && o.ss.length === 0, JSON.stringify(o));

  ws.close();
  try { edge.kill("SIGKILL"); } catch {}
  try { server.kill("SIGKILL"); } catch {}
  const failed = results.filter(r => !r.ok);
  console.log(`\n总计 ${results.length} 项，失败 ${failed.length} 项`);
  process.exit(failed.length ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });
