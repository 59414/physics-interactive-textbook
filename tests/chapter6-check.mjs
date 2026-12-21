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

// 6) 脚本版本号已刷新
const html = read("index.html");
assert(!html.includes("20261217g"), "index.html: 旧版本号已清除");
assert(/chapter6-demo\.js\?v=20261220[abcdefg]/.test(html), "index.html: 第六章脚本版本已更新");

console.log("\nALL CHAPTER6 CHECKS PASSED");
