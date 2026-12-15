// 校验所有动画参数范围：默认 3 倍扩展 + 物理界限封顶，斜抛地面倾角为 -53°~53°。
import { readFileSync } from "node:fs";
import vm from "node:vm";

const results = [];
function log(name, ok, extra = "") {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"} · ${name}${extra ? " · " + extra : ""}`);
}

// 在隔离上下文加载全部 demo 脚本
const sandbox = { window: {}, Image: function () { this.src = ""; }, console };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of ["demos.js","replica-demos.js","ch5-replica.js","wax-demo.js",
                 "fig532-demo.js","fig533-demo.js","oblique-demo.js"]) {
  vm.runInContext(readFileSync(f, "utf8"), sandbox, { filename: f });
}
const demos = sandbox.DEMOS || [];
const all = [];
demos.forEach(d => (d.params || []).forEach(p => all.push({ demo: d.id, ...p })));
log("demo 与参数已加载", demos.length >= 60 && all.length >= 170, `${demos.length} demos / ${all.length} params`);

// 1) 默认值均在新范围内
const bad = all.filter(p => !(p.min <= p.value && p.value <= p.max));
log("所有默认值落在范围内", bad.length === 0,
  bad.slice(0,5).map(p=>`${p.demo}.${p.key}=${p.value}∉[${p.min},${p.max}]`).join(" "));

// 2) 斜抛地面倾角精确为 -53~53
const phi = (sandbox.DEMO_MAP["fig545-oblique"].params || []).find(p => p.key === "phi");
log("斜抛地面倾角 φ = -53°~53°", !!phi && phi.min === -53 && phi.max === 53,
  phi ? `[${phi.min},${phi.max}]` : "missing");

// 3) 角度类封顶：≤90°（夹角/合成角 ≤180°）
const angleBad = all.filter(p => p.unit === "°" && p.key !== "phi" && p.max > 180);
log("角度参数已封顶", angleBad.length === 0,
  angleBad.slice(0,5).map(p=>`${p.demo}.${p.key}=${p.max}°`).join(" "));

// 4) 物理有界无量纲量封顶
const cap = { e:1, mu:1, drag:1, field:1 };
const capBad = all.filter(p => p.key in cap && p.max > cap[p.key]);
log("摩擦/恢复/阻力等已封顶", capBad.length === 0,
  capBad.slice(0,5).map(p=>`${p.demo}.${p.key}=${p.max}`).join(" "));

// 5) 典型非零下限参数确实被扩大（速度/高度/质量等）。
//    非负量下限被抬到接近 0（避免除零），所以小量程参数（如 L: 0.1~1 → 0.02~2）跨度约 2.2 倍。
function span(p){ return p.max - p.min; }
const widened = all.filter(p => ["v0","h0","height","m","mass","r","L","f","omega","speed","v"].includes(p.key));
const shrunk = widened.filter(p => span(p) < 1.5);
log("速度/长度/质量等跨度已显著扩大", shrunk.length === 0,
  `${widened.length} 项检查，异常 ${shrunk.length}`);

// 6) 所有 demo 在范围两端都能安全 draw / metrics / notes
const noop = () => {};
function ctx(){
  const c = {};
  ["save","restore","beginPath","moveTo","lineTo","stroke","fill","fillRect","arc","closePath",
   "setLineDash","fillText","drawImage","clip","rect","strokeRect","clearRect","translate",
   "rotate","scale","quadraticCurveTo","bezierCurveTo","ellipse","setTransform"].forEach(k=>c[k]=noop);
  const g = { addColorStop: noop };
  c.measureText = () => ({ width: 40 });
  c.createRadialGradient = () => g; c.createLinearGradient = () => g;
  return c;
}
const cx = ctx();
const runErr = [];
demos.forEach(d => [0,1].forEach(side => {
  const p = {};
  (d.params||[]).forEach(q => { p[q.key] = side ? q.max : q.min; });
  [0,0.5,1.7].forEach(t => {
    try { if (d.draw) d.draw(cx, 1000, 700, p, t); } catch(e){ runErr.push(`${d.id} draw: ${e.message}`); }
    try { if (d.metrics) d.metrics(p, t); } catch(e){ runErr.push(`${d.id} metrics: ${e.message}`); }
    try { if (d.notes) d.notes(p, t); } catch(e){ runErr.push(`${d.id} notes: ${e.message}`); }
  });
}));
log("全部 demo 在范围两端无运行时异常", runErr.length === 0, runErr.slice(0,3).join(" | "));

// 7) 斜抛在新 φ 端点的读数均为有限数且上坡<水平<下坡
const d45 = sandbox.DEMO_MAP["fig545-oblique"];
let nf = 0;
[-53,-35,0,35,53].forEach(phi => [0.8,62].forEach(v0 => [0,90].forEach(theta => [0,78].forEach(h0 => {
  d45.metrics({v0,theta,h0,phi}, 0.7).forEach(m => { if (!isFinite(m.value)) nf++; });
}))));
log("斜抛端点组合读数均为有限数", nf === 0, `${nf} 个非有限值`);
function range(phi){ return d45.metrics({v0:20,theta:45,h0:8,phi},0)[1].value; }
const up=range(53), flat=range(0), down=range(-53);
log("φ 端点物理方向正确", up < flat && flat < down,
  `up=${up.toFixed(2)} flat=${flat.toFixed(2)} down=${down.toFixed(2)}`);

const fail = results.filter(r => !r.ok).length;
console.log(`\n总计 ${results.length} 项，失败 ${fail} 项`);
process.exit(fail ? 1 : 0);
