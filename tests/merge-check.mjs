// 验证图5.4-4 平抛动画「5 等时分速度」按钮触发的右侧合并动画：
// 点击后 5 个等时速度三角形平滑平移到同一点；合并完成时
// 小球投影重合、vₓ 完全重合、vᵧ 落在同一直线且递增、合速度 v 张开成不同斜率。
import fs from "node:fs";
import vm from "node:vm";

const results = [];
function log(name, ok, extra = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`);
}

const sandbox = { window: {} };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync("fig544-demo.js", "utf8"), sandbox, { filename: "fig544-demo.js" });
const demo = sandbox.DEMO_MAP["fig544-horizontal"];
log("demo 与按钮已注册", !!demo && !!demo.draw && demo.actions && demo.actions.length === 1);

function makeCtx() {
  const strokes = [], texts = [];
  let cur = [];
  const ctx = {
    strokeStyle: "", fillStyle: "", lineWidth: 1, lineCap: "", lineJoin: "",
    font: "", textAlign: "", textBaseline: "", globalAlpha: 1,
    _strokes: strokes, _texts: texts,
    save() {}, restore() {}, setLineDash() {},
    beginPath() { cur = []; },
    moveTo(x, y) { cur.push([x, y]); },
    lineTo(x, y) { cur.push([x, y]); },
    arc() { cur.push(["arc"]); },
    rect() {}, closePath() {},
    stroke() { strokes.push({ color: this.strokeStyle, pts: cur.slice() }); },
    fill() {}, fillRect() {}, clearRect() {}, strokeRect() {},
    fillText(s, x, y) { texts.push({ s, x, y }); },
    measureText() { return { width: 40 }; }, drawImage() {},
    translate() {}, rotate() {}, scale() {}, setTransform() {}, clip() {},
    createRadialGradient() { return { addColorStop() {} }; },
    createLinearGradient() { return { addColorStop() {} }; },
    quadraticCurveTo() {}, bezierCurveTo() {}, ellipse() {}
  };
  return ctx;
}

const p = { v0: 6, h: 6, g: 10, ballSize: 1 };
function segsOf(ctx, color) {
  return ctx._strokes
    .filter(s => s.color === color && s.pts.length === 2 &&
      s.pts.every(pt => typeof pt[0] === "number" && typeof pt[1] === "number"))
    .map(s => ({ x1: s.pts[0][0], y1: s.pts[0][1], x2: s.pts[1][0], y2: s.pts[1][1] }));
}

// 点击按钮：开启 5 等时并启动合并动画
demo.actions[0].onClick();
const ctxStart = makeCtx();
demo.draw(ctxStart, 1000, 700, p, 0.5);
const VX_C = "rgba(126,224,163,0.72)";
const startVx = segsOf(ctxStart, VX_C);
log("点击后出现右侧合并演示标题", ctxStart._texts.some(t => t.s === "五个时刻的速度合并演示"));
log("动画起始时 5 个起点分散", startVx.length === 5 &&
  Math.abs(startVx[4].x1 - startVx[0].x1) > 50,
  `x1=${startVx.map(s => s.x1.toFixed(0)).join(",")}`);

// 等待合并动画完成
await new Promise(resolve => setTimeout(resolve, 1250));
const ctxEnd = makeCtx();
demo.draw(ctxEnd, 1000, 700, p, 0.5);

const vx = segsOf(ctxEnd, VX_C);
const vy = segsOf(ctxEnd, "rgba(255,181,107,0.72)");
const v = [1, 2, 3, 4, 5].map(k =>
  segsOf(ctxEnd, "rgba(255,255,255," + (0.45 + 0.07 * k).toFixed(2) + ")")[0]).filter(Boolean);

const near = (a, b) => Math.abs(a - b) < 0.6;
log("合并完成后画出 5 组 vₓ / vᵧ / v", vx.length === 5 && vy.length === 5 && v.length === 5,
  `vx=${vx.length} vy=${vy.length} v=${v.length}`);

if (vx.length === 5 && vy.length === 5 && v.length === 5) {
  const samePoint = vx.every(s => near(s.x1, vx[0].x1) && near(s.y1, vx[0].y1));
  log("五个小球投影到同一个点", samePoint,
    `(${vx[0].x1.toFixed(1)},${vx[0].y1.toFixed(1)})`);

  const vxCoincide = vx.every(s => near(s.x2, vx[0].x2) && near(s.y2, vx[0].y2) &&
    near(s.y1, s.y2));
  log("水平分速度 vₓ 五条完全重合", vxCoincide);

  const vyCollinear = vy.every(s => near(s.x1, vy[0].x1) && near(s.x2, vy[0].x2) &&
    near(s.y1, vy[0].y1) && s.y2 > s.y1);
  const vyLengths = vy.map(s => s.y2 - s.y1);
  const vyIncreasing = vyLengths.every((len, i) => i === 0 || len > vyLengths[i - 1] + 1);
  log("竖直分速度 vᵧ 在同一直线上且逐次变长", vyCollinear && vyIncreasing,
    vyLengths.map(x => x.toFixed(1)).join(" < "));

  const vCommon = v.every(s => near(s.x1, vx[0].x1) && near(s.y1, vx[0].y1));
  const slopes = v.map(s => (s.y2 - s.y1) / (s.x2 - s.x1));
  const slopeIncreasing = slopes.every((m, i) => i === 0 || m > slopes[i - 1] + 0.01);
  log("合速度 v 起点相同但方向依次变陡", vCommon && slopeIncreasing,
    slopes.map(x => x.toFixed(2)).join(" < "));
}

const texts = ctxEnd._texts.map(t => t.s);
log("右侧显示重合 / 共线 / 方向不同说明",
  texts.some(s => s.includes("（五条重合）")) &&
  texts.some(s => s.includes("同一直线")) &&
  texts.some(s => s.includes("合速度 v 依次变陡")),
  texts.filter(s => s.includes("重合") || s.includes("同一直线") || s.includes("变陡")).join(" | "));

// 关闭按钮后合并演示消失
demo.actions[0].onClick();
const ctxOff = makeCtx();
demo.draw(ctxOff, 1000, 700, p, 0.5);
log("关闭后右侧合并演示消失", !ctxOff._texts.some(t => t.s === "五个时刻的速度合并演示"));
demo.onReset();

const failed = results.filter(x => !x.ok);
console.log(`\n总计 ${results.length} 项，通过 ${results.length - failed.length}，失败 ${failed.length}`);
if (failed.length) process.exitCode = 1;
