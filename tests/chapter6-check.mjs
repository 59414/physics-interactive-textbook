import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const assert = (cond, msg) => {
  if (!cond) throw new Error("FAIL: " + msg);
  console.log("ok  - " + msg);
};
const approx = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

// 1) 三个演示注册、模型可调用
const sandbox = { window: {} };
const vm = await import("node:vm");
vm.runInNewContext(read("chapter6-demo.js"), sandbox);
const demos = sandbox.window.DEMOS;
const map = sandbox.window.DEMO_MAP;
const ids = demos.map((d) => d.id);
assert(ids.includes("ch6-circular"), "ch6-circular 已注册");
assert(ids.includes("ch6-linear-velocity"), "ch6-linear-velocity 已注册");
assert(ids.includes("ch6-angular-velocity"), "ch6-angular-velocity 已注册");
assert(ids.length === 3, "第六章共 3 个演示，无重复");

// 2) 线速度模型：v=ωr、Δs=rΔθ、Δθ=ωΔt
const lin = map["ch6-linear-velocity"];
const pLin = { r: 3, omega: 2, dt: 0.5 };
const mLin = Object.fromEntries(lin.metrics(pLin, 0).map((m) => [m.label, m.value]));
assert(approx(mLin["圆心角 Δθ"], 1), "线速度: Δθ=ωΔt=1 rad");
assert(approx(mLin["弧长 Δs"], 3), "线速度: Δs=rΔθ=3 m");
assert(approx(mLin["瞬时速度 v"], 6), "线速度: v=ωr=6 m/s");
assert(approx(mLin["Δs/Δt"], 6), "线速度: Δs/Δt=v=6 m/s");
assert(typeof lin.draw === "function" && lin.notes(pLin, 0).lines.length >= 4, "线速度: draw/notes 可用");

// 3) 角速度模型：ω=Δθ/Δt、Δs=rΔθ、T=2π/ω
const ang = map["ch6-angular-velocity"];
const pAng = { r: 2, omega: 3, dt: 0.5 };
const mAng = Object.fromEntries(ang.metrics(pAng, 0).map((m) => [m.label, m.value]));
assert(approx(mAng["扫角 Δθ = ωΔt"], 1.5), "角速度: Δθ=ωΔt=1.5 rad");
assert(approx(mAng["弧长 Δs = rΔθ"], 3), "角速度: Δs=rΔθ=3 m");
assert(approx(mAng["线速度 v = ωr"], 6), "角速度: v=ωr=6 m/s");
assert(approx(mAng["周期 T = 2π/ω"], (2 * Math.PI) / 3), "角速度: T=2π/ω");
assert(typeof ang.draw === "function" && ang.notes(pAng, 0).lines.length >= 4, "角速度: draw/notes 可用");

// 4) 两个演示的按钮切换真实生效
const labelBefore = lin.actions[0].label();
lin.actions[0].onClick();
assert(lin.actions[0].label() !== labelBefore, "线速度: Δt→0 演示按钮可切换");
lin.onReset();
const labelBefore2 = ang.actions[0].label();
ang.actions[0].onClick();
assert(ang.actions[0].label() !== labelBefore2, "角速度: 弦对比按钮可切换");

// 5) 热点绑定：三个演示均被引用，且按页码递进
const ebook = read("ebook.js");
assert(ebook.includes('demo: "ch6-linear-velocity"'), "ebook: 图6.1-1 热点绑定线速度演示");
assert(ebook.includes('demo: "ch6-angular-velocity"'), "ebook: 图6.1-3 热点绑定角速度演示");
assert(ebook.includes('demo: "ch6-circular"'), "ebook: 齿轮/旋转木马热点绑定综合演示");
const page28 = ebook.indexOf('page: 28, x: 70, y: 58, w: 18, h: 14, demo: "ch6-linear-velocity"');
const page29 = ebook.indexOf('page: 29, x: 12, y: 60, w: 24, h: 20, demo: "ch6-angular-velocity"');
assert(page28 > 0 && page29 > page28, "ebook: 热点按 28→29 页递进分布");

// 6) 读数面板高度贴合内容（不再占满画布），三处面板一致
function panelRects(d) {
  const rects = [];
  const fake = new Proxy({}, {
    get(_, p) {
      if (p === "rect") return (x, y, w, h) => rects.push({ x, y, w, h });
      if (p === "measureText") return (s) => ({ width: String(s).length * 7 });
      if (p === "createRadialGradient" || p === "createLinearGradient") return () => ({ addColorStop() {} });
      if (p === "canvas") return { width: 1200, height: 760 };
      return () => {};
    },
    set() { return true; }
  });
  const p = {};
  (d.params || []).forEach((q) => { p[q.key] = q.value; });
  try { d.draw(fake, 1200, 760, p, 1.2); } catch (e) { throw new Error("draw threw: " + e.message); }
  return rects;
}
for (const id of ["ch6-circular", "ch6-linear-velocity", "ch6-angular-velocity"]) {
  const rects = panelRects(map[id]);
  // 面板是右侧那块（x > 600），高度应贴合 6 行读数（约 44+6*30+34=258），远小于画布 760
  const panels = rects.filter((r) => r.x > 600 && r.w > 100);
  assert(panels.length > 0, id + ": 检测到右侧读数面板");
  for (const r of panels) {
    assert(r.h < 320, id + ": 面板高度贴合内容（" + Math.round(r.h) + "px < 320px，未占满画布）");
  }
}

// 6.5) 半径变化必须真实改变圆的大小（固定像素/米比例，不再被反比 scale 抵消）
function maxArcRadius(d, params) {
  let max = 0;
  const fake = new Proxy({}, {
    get(_, p) {
      if (p === "arc") return (x, y, r) => { if (r > max) max = r; };
      if (p === "measureText") return (s) => ({ width: String(s).length * 7 });
      if (p === "createRadialGradient" || p === "createLinearGradient") return () => ({ addColorStop() {} });
      if (p === "canvas") return { width: 1200, height: 760 };
      return () => {};
    },
    set() { return true; }
  });
  d.draw(fake, 1200, 760, params, 1.2);
  return max;
}
for (const id of ["ch6-linear-velocity", "ch6-angular-velocity"]) {
  const d = map[id];
  const base = Object.fromEntries((d.params || []).map((q) => [q.key, q.value]));
  const small = maxArcRadius(d, { ...base, r: 1 });
  const large = maxArcRadius(d, { ...base, r: 5 });
  assert(large > small * 3, id + ": 半径 1→5 圆轮廓真实变大（" + Math.round(small) + "→" + Math.round(large) + "px）");
}
const circ = map["ch6-circular"];
const cbase = Object.fromEntries(circ.params.map((q) => [q.key, q.value]));
const csmall = maxArcRadius(circ, { ...cbase, r1: 1, r2: 1 });
const clarge = maxArcRadius(circ, { ...cbase, r1: 5, r2: 1 });
assert(clarge > csmall * 2, "ch6-circular: 半径 r₁ 1→5 圆轮廓真实变大（" + Math.round(csmall) + "→" + Math.round(clarge) + "px）");

// 6.8) 真人实景背景叠加层：素材存在、三 demo 均有开关、vm 环境安全降级
assert(fs.existsSync(path.join(root, "media/carousel-photo.jpg")), "实景背景: media/carousel-photo.jpg 素材存在");
for (const id of ["ch6-circular", "ch6-linear-velocity", "ch6-angular-velocity"]) {
  const d = map[id];
  const photoAct = (d.actions || []).find((a) => /实景背景/.test(evalOrLabel(a.label)));
  assert(!!photoAct, id + ": 含实景背景开关按钮");
  const before = photoAct.label();
  photoAct.onClick();
  assert(photoAct.label() !== before, id + ": 实景背景开关可切换（" + before + "→" + photoAct.label() + "）");
}
function evalOrLabel(v) { return typeof v === "function" ? v() : v; }

// 7) 脚本版本号已刷新
const html = read("index.html");
assert(!html.includes("20261217g"), "index.html: 旧版本号已清除");
assert(/chapter6-demo\.js\?v=20261221e/.test(html), "index.html: 第六章脚本版本已更新");

console.log("\nALL CHAPTER6 CHECKS PASSED");
