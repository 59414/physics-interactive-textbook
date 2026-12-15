// 验证图5.4-4 平抛动画的速度矢量按「矢量三角形」绘制：
// vₓ 从球水平向右 → vᵧ 从 vₓ 末端竖直向下（画面右侧）→ 合速度 v 为斜边。
// 直接调用 demo.draw 并用假 canvas 捕获每次 stroke 的线段与颜色，做几何断言。
import fs from "node:fs";
import vm from "node:vm";

const results = [];
function log(name, ok, extra = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`);
}

const sandbox = { window: {}, Image: function () { this.src = ""; } };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync("fig544-demo.js", "utf8"), sandbox, { filename: "fig544-demo.js" });
const demo = sandbox.DEMO_MAP["fig544-horizontal"];
log("demo 已注册", !!demo && !!demo.draw);

function makeCtx() {
  const strokes = [];
  let cur = [];
  const ctx = {
    strokeStyle: "", fillStyle: "", lineWidth: 1, lineCap: "", lineJoin: "",
    font: "", textAlign: "", textBaseline: "", globalAlpha: 1, _strokes: strokes,
    save() {}, restore() {}, setLineDash() {},
    beginPath() { cur = []; },
    moveTo(x, y) { cur.push([x, y]); },
    lineTo(x, y) { cur.push([x, y]); },
    arc() { cur.push(["arc"]); },          // 弧线用哨兵标记，与直线段区分
    rect() {}, closePath() {},
    stroke() { strokes.push({ color: this.strokeStyle, pts: cur.slice() }); },
    fill() {}, fillRect() {}, clearRect() {}, strokeRect() {}, fillText() {},
    measureText() { return { width: 40 }; }, drawImage() {},
    translate() {}, rotate() {}, scale() {}, setTransform() {}, clip() {},
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; },
    quadraticCurveTo() {}, bezierCurveTo() {}, ellipse() {}
  };
  return ctx;
}

const p = { v0: 6, h: 6, g: 9.8, ballSize: 1 };
const ctx = makeCtx();
demo.draw(ctx, 1000, 700, p, 0.5); // 飞行中某一时刻（tau=0.5s）

function straightOf(color) {
  return ctx._strokes
    .filter(s => s.color === color && s.pts.length === 2 &&
      s.pts.every(pt => typeof pt[0] === "number" && typeof pt[1] === "number"))
    .map(s => ({ x1: s.pts[0][0], y1: s.pts[0][1], x2: s.pts[1][0], y2: s.pts[1][1] }));
}
const vxSegs = straightOf("#7ee0a3");   // COLOR.vx 绿
const vySegs = straightOf("#ffb56b");   // COLOR.vy 橙（α 弧已被 arc 哨兵排除）
const vSegs  = straightOf("#ffffff");   // COLOR.v 白

log("vₓ 水平分速度线段唯一", vxSegs.length === 1, `count=${vxSegs.length}`);
log("vᵧ 竖直分速度线段唯一", vySegs.length === 1, `count=${vySegs.length}`);
log("合速度 v 线段唯一", vSegs.length === 1, `count=${vSegs.length}`);

if (vxSegs.length === 1 && vySegs.length === 1 && vSegs.length === 1) {
  const vx = vxSegs[0], vy = vySegs[0], v = vSegs[0];
  const near = (a, b) => Math.abs(a - b) < 0.6;
  log("vₓ 水平向右", near(vx.y1, vx.y2) && vx.x2 > vx.x1,
    `(${vx.x1.toFixed(1)},${vx.y1.toFixed(1)})→(${vx.x2.toFixed(1)},${vx.y2.toFixed(1)})`);
  log("vᵧ 竖直向下（画面右侧）", near(vy.x1, vy.x2) && vy.y2 > vy.y1,
    `(${vy.x1.toFixed(1)},${vy.y1.toFixed(1)})→(${vy.x2.toFixed(1)},${vy.y2.toFixed(1)})`);
  log("vᵧ 起点 = vₓ 末端（首尾相接）", near(vy.x1, vx.x2) && near(vy.y1, vx.y2),
    `vₓ末端=(${vx.x2.toFixed(1)},${vx.y2.toFixed(1)}) vᵧ起点=(${vy.x1.toFixed(1)},${vy.y1.toFixed(1)})`);
  log("合速度 v 从球指向末端（斜边）", near(v.x1, vx.x1) && near(v.y1, vx.y1) && near(v.x2, vy.x2) && near(v.y2, vy.y2),
    `v=(${v.x1.toFixed(1)},${v.y1.toFixed(1)})→(${v.x2.toFixed(1)},${v.y2.toFixed(1)})`);
  const lenV = Math.hypot(v.x2 - v.x1, v.y2 - v.y1);
  const lenSum = Math.hypot(vx.x2 - vx.x1, vx.y2 - vx.y1) + Math.hypot(vy.x2 - vy.x1, vy.y2 - vy.y1);
  log("三角形闭合（v 为 vₓ、vᵧ 矢量和）", Math.abs(lenV - Math.hypot(Math.hypot(vx.x2 - vx.x1, vx.y2 - vx.y1), Math.hypot(vy.x2 - vy.x1, vy.y2 - vy.y1))) < 0.6,
    `|v|=${lenV.toFixed(2)} 勾股=${Math.hypot(Math.hypot(vx.x2 - vx.x1, vx.y2 - vx.y1), Math.hypot(vy.x2 - vy.x1, vy.y2 - vy.y1)).toFixed(2)}`);
}

// 5 等时模式下，每个等时位置也应有合速度 v（rgba 白）与 vₓ/vᵧ 构成三角形
demo.actions[0].onClick(); // 开启 fiveMode
const ctx5 = makeCtx();
demo.draw(ctx5, 1000, 700, p, 0.5);
function segsOfCtx(c, color) {
  return c._strokes.filter(s => s.color === color && s.pts.length === 2 &&
    s.pts.every(pt => typeof pt[0] === "number" && typeof pt[1] === "number"))
    .map(s => ({ x1: s.pts[0][0], y1: s.pts[0][1], x2: s.pts[1][0], y2: s.pts[1][1] }));
}
const fiveV = segsOfCtx(ctx5, "rgba(255,255,255,0.9)");
const fiveVx = segsOfCtx(ctx5, "#7ee0a3");
const fiveVy = segsOfCtx(ctx5, "#ffb56b");
log("5 等时模式画出 5 条合速度斜边", fiveV.length === 5, `count=${fiveV.length}`);
log("5 等时模式含 5 条 vₓ 与 5 条 vᵧ（共主矢量各 +1）", fiveVx.length === 6 && fiveVy.length === 6,
  `vx=${fiveVx.length} vy=${fiveVy.length}`);
// 逐条核对：每条等时合速度起点=某 vₓ 起点、末端=对应 vᵧ 末端（构成三角形）
const near2 = (a, b) => Math.abs(a - b) < 0.6;
let closed = 0;
fiveV.forEach(fv => {
  const matchVx = fiveVx.find(gx => near2(gx.x1, fv.x1) && near2(gx.y1, fv.y1));
  const matchVy = fiveVy.find(gy => near2(gy.x2, fv.x2) && near2(gy.y2, fv.y2) && near2(gy.x1, fv.x2));
  if (matchVx && matchVy) closed++;
});
log("5 条等时合速度均与分速度闭合为三角形", closed === 5, `closed=${closed}/5`);
demo.onReset(); // 复位，避免影响其他测试（本进程独立，仍保持整洁）

const failed = results.filter(x => !x.ok);
console.log(`\n总计 ${results.length} 项，通过 ${results.length - failed.length}，失败 ${failed.length}`);
if (failed.length) process.exitCode = 1;
