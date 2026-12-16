(function () {
  "use strict";

  // 必修第二册 第五章 第4节（书内第17页 / PDF 第22页）图5.4-4「平抛运动」。
  // 按课本原图坐标系：抛出点 O 在左上，x 轴水平向右，y 轴竖直向下（y 为正方向），
  // 初速度 v₀ 沿 x 轴正向；图中 h 为下落高度、l 为水平射程、P 为落点。
  // 去除原图静态轨迹，运动过程中动态呈现：轨迹、分速度 vₓ/vᵧ、分位移 x/y、
  // 合速度 v、合位移 s，以及合速度与水平方向夹角 α、合位移与水平方向夹角 β。
  // 物理：x = v₀t，y = ½gt²，vₓ = v₀，vᵧ = gt，v = √(vₓ²+vᵧ²)，s = √(x²+y²)；
  //   tanα = vᵧ/vₓ = gt/v₀，tanβ = y/x = gt/(2v₀)，故 tanα = 2tanβ。

  var PI = Math.PI;
  var FONT = '"PingFang SC","Microsoft YaHei",sans-serif';

  var COLOR = {
    bg: "#101a24", grid: "rgba(255,255,255,0.05)", axis: "rgba(220,234,245,0.62)",
    text: "#dbe7f2", dim: "#93a9ba", ground: "#8d9aa6",
    traj: "#4fc3f7", trajFaint: "rgba(79,195,247,0.28)",
    ball: "#ffd166", v: "#ffffff", vx: "#7ee0a3", vy: "#ffb56b",
    disp: "#c9a6ff", sRes: "#ff8ac4", alpha: "#ffb56b", beta: "#67d3c4"
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fix(v, n) { return Number(v).toFixed(n === undefined ? 2 : n); }

  /* ---------- 物理模型 ---------- */
  function model(p) {
    var g = p.g, v0 = p.v0, h = p.h;
    var T = Math.sqrt(2 * h / g);
    var l = v0 * T;
    var vLand = Math.hypot(v0, g * T);
    return { g: g, v0: v0, h: h, T: T, l: l, vLand: vLand };
  }

  // 相位：飞行 [0,T]，落地停顿 1 s 后循环。
  function phaseOf(m, t) {
    var cycle = Math.max(0.6, m.T + 1.0);
    var te = ((t % cycle) + cycle) % cycle;
    return { te: te, landed: te >= m.T, tau: clamp(te, 0, m.T) };
  }

  // 状态：坐标以课本方向为准，y 向下为正。
  function state(m, tau) {
    var x = m.v0 * tau;
    var y = 0.5 * m.g * tau * tau;
    var vx = m.v0;
    var vy = m.g * tau;
    var v = Math.hypot(vx, vy);
    var s = Math.hypot(x, y);
    var alpha = Math.atan2(vy, vx) * 180 / PI;  // 合速度与水平夹角
    var beta = x > 0 ? Math.atan2(y, x) * 180 / PI : 0; // 合位移与水平夹角
    var tanAlpha = vy / vx;
    var tanBeta = x > 0 ? y / x : 0;
    return { x: x, y: y, vx: vx, vy: vy, v: v, s: s,
      alpha: alpha, beta: beta, tanAlpha: tanAlpha, tanBeta: tanBeta };
  }

  /* ---------- 绘图辅助 ---------- */
  function line(ctx, x1, y1, x2, y2, color, width, dash) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width || 1.5;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
  }
  function arrow(ctx, x1, y1, x2, y2, color, width, head, label, side, atTip, labelRight) {
    var a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 4) return;
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width || 2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - (head || 9) * Math.cos(a - 0.42), y2 - (head || 9) * Math.sin(a - 0.42));
    ctx.lineTo(x2 - (head || 9) * Math.cos(a + 0.42), y2 - (head || 9) * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fill();
    if (label) {
      ctx.font = "bold 12px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      var tw = ctx.measureText(label).width, lx, ly;
      if (atTip) { lx = x2 + Math.cos(a) * 16; ly = y2 + Math.sin(a) * 16; }
      else if (labelRight) { lx = x2 + tw / 2 + 12; ly = (y1 + y2) / 2; }
      else { lx = (x1 + x2) / 2; ly = (y1 + y2) / 2 + (side === "up" ? -12 : 13); }
      ctx.fillStyle = "rgba(16,26,36,0.86)"; ctx.fillRect(lx - tw / 2 - 3, ly - 9, tw + 6, 18);
      ctx.fillStyle = color; ctx.fillText(label, lx, ly);
    }
    ctx.restore();
  }
  function txt(ctx, s, x, y, color, size, align, baseline) {
    ctx.save(); ctx.fillStyle = color || COLOR.text;
    ctx.font = (size || 13) + "px " + FONT; ctx.textAlign = align || "left";
    ctx.textBaseline = baseline || "middle"; ctx.fillText(s, x, y); ctx.restore();
  }
  function doubleArrow(ctx, x1, y1, x2, y2, color, label, labelSide) {
    var a = Math.atan2(y2 - y1, x2 - x1);
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    [ [x1, y1], [x2, y2] ].forEach(function (pt) {
      ctx.beginPath(); ctx.moveTo(pt[0], pt[1]);
      ctx.lineTo(pt[0] - 7 * Math.cos(a - 0.5), pt[1] - 7 * Math.sin(a - 0.5));
      ctx.lineTo(pt[0] - 7 * Math.cos(a + 0.5), pt[1] - 7 * Math.sin(a + 0.5));
      ctx.closePath(); ctx.fill();
    });
    ctx.restore();
    var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    if (label) txt(ctx, label, mx + (labelSide === "right" ? 10 : 0),
      my + (labelSide === "down" ? 12 : -10), color, 12,
      labelSide === "right" ? "left" : "center");
  }
  function ball(ctx, x, y, r) {
    ctx.save();
    var g = ctx.createRadialGradient(x, y, 1, x, y, r * 2.6);
    g.addColorStop(0, "rgba(255,209,102,0.55)"); g.addColorStop(1, "rgba(255,209,102,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 2 * PI); ctx.fill();
    var gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, "#fff"); gr.addColorStop(0.35, COLOR.ball); gr.addColorStop(1, "#a8791f");
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * PI); ctx.fill();
    ctx.restore();
  }
  function bg(ctx, w, h) {
    ctx.fillStyle = COLOR.bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = COLOR.grid; ctx.lineWidth = 1; ctx.beginPath();
    for (var x = 0; x < w; x += 48) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (var y = 0; y < h; y += 48) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }

  /* ---------- 分层渲染 ---------- */
  // 底图：课本坐标系（O 左上、x 右、y 向下）、地面、h 与 l 标注。
  function layerAxes(ctx, w, h, m, OX, OY, scale) {
    var gy = OY + m.h * scale;
    var lx = OX + m.l * scale;
    // x 轴与箭头（向右）
    line(ctx, OX - 22, OY, Math.min(w - 34, lx + 76), OY, COLOR.axis, 1.8);
    arrow(ctx, Math.min(w - 54, lx + 56), OY, Math.min(w - 34, lx + 76), OY, COLOR.axis, 1.8, 9);
    txt(ctx, "x", Math.min(w - 22, lx + 84), OY - 2, COLOR.axis, 15, "center");
    // y 轴与箭头（课本 y 轴竖直向下）
    line(ctx, OX, OY - 22, OX, Math.min(h - 56, gy + 44), COLOR.axis, 1.8);
    arrow(ctx, OX, Math.min(h - 76, gy + 24), OX, Math.min(h - 56, gy + 44), COLOR.axis, 1.8, 9);
    txt(ctx, "y", OX + 14, Math.min(h - 42, gy + 58), COLOR.axis, 15, "center");
    txt(ctx, "O", OX - 14, OY + 16, COLOR.axis, 14, "center");
    // 地面（y = h）
    line(ctx, OX - 30, gy, Math.min(w - 30, lx + 90), gy, COLOR.ground, 2);
    ctx.save(); ctx.strokeStyle = "rgba(141,154,166,0.5)"; ctx.lineWidth = 1;
    for (var x = OX - 26; x < Math.min(w - 30, lx + 90); x += 14) {
      ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x - 8, gy + 9); ctx.stroke();
    }
    ctx.restore();
    txt(ctx, "地面", Math.min(w - 34, lx + 94), gy + 2, COLOR.ground, 12, "left");
    // 落点 P
    if (lx < w - 40) {
      ctx.save(); ctx.strokeStyle = "rgba(255,139,139,0.9)"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(lx, gy, 6, 0, 2 * PI); ctx.stroke(); ctx.restore();
      txt(ctx, "P", lx + 10, gy + 14, "rgba(255,139,139,0.95)", 13, "left");
      line(ctx, lx, OY, lx, gy, "rgba(255,255,255,0.16)", 1.2, [4, 4]);
    }
    // h 与 l 尺寸标注
    if (gy > OY + 40) doubleArrow(ctx, OX - 34, OY, OX - 34, gy, COLOR.dim, "h = " + fix(m.h, 1) + " m", "right");
    if (lx > OX + 40) doubleArrow(ctx, OX, OY - 30, lx, OY - 30, COLOR.dim, "l = " + fix(m.l, 1) + " m", "down");
  }

  // 轨迹：虚线完整抛物线 + 实线已飞行段。
  function layerTrajectory(ctx, m, tau, OX, OY, scale) {
    function px(t) { return OX + m.v0 * t * scale; }
    function py(t) { return OY + 0.5 * m.g * t * t * scale; }
    ctx.save(); ctx.strokeStyle = COLOR.trajFaint; ctx.lineWidth = 1.8; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(px(0), py(0));
    for (var i = 1; i <= 90; i++) {
      var tt = m.T * i / 90; ctx.lineTo(px(tt), py(tt));
    }
    ctx.stroke(); ctx.restore();
    ctx.save(); ctx.strokeStyle = COLOR.traj; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(px(0), py(0));
    var n = Math.max(2, Math.round(90 * tau / Math.max(m.T, 1e-6)));
    for (var j = 1; j <= n; j++) {
      var tt2 = m.T * j / 90; ctx.lineTo(px(tt2), py(tt2));
    }
    ctx.stroke(); ctx.restore();
  }

  // 分位移（紫虚线）+ 合位移（粉箭头 s）。
  function layerDisplacement(ctx, s, bx, by, OX, OY) {
    line(ctx, OX, OY, bx, OY, COLOR.disp, 1.6, [5, 4]);
    line(ctx, bx, OY, bx, by, COLOR.disp, 1.6, [5, 4]);
    // 直角标记
    ctx.save(); ctx.strokeStyle = COLOR.disp; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(bx - 10, OY); ctx.lineTo(bx - 10, OY + 10); ctx.lineTo(bx, OY + 10); ctx.stroke();
    ctx.restore();
    arrow(ctx, OX, OY, bx, OY, COLOR.disp, 1.8, 8, "x = " + fix(s.x, 2) + " m", "up");
    if (by - OY > 8) arrow(ctx, bx, OY, bx, by, COLOR.disp, 1.8, 8, "y = " + fix(s.y, 2) + " m", "right");
    arrow(ctx, OX, OY, bx, by, COLOR.sRes, 2.4, 10, "s = " + fix(s.s, 2) + " m", "down");
  }

  // 分速度与合速度：矢量三角形（首尾相接）——vₓ 水平向右，vᵧ 画在 vₓ 末端竖直向下（右侧），
  // 合速度 v 为从抛出点指向末端的斜边，三者构成直角三角形 vₓ + vᵧ = v。+ 夹角 α。
  function layerVelocity(ctx, s, bx, by, vScale) {
    var dx = s.vx * vScale, dy = s.vy * vScale;
    var tx = bx + dx, ty = by + dy; // 三角形末端（vₓ 末端 + vᵧ）
    // ① 水平分速度 vₓ：从球水平向右
    arrow(ctx, bx, by, bx + dx, by, COLOR.vx, 2.2, 9, "vₓ = " + fix(s.vx, 2), "up");
    // ② 竖直分速度 vᵧ：从 vₓ 末端竖直向下（画面右侧），标签置于箭头右侧
    if (dy > 4) arrow(ctx, bx + dx, by, bx + dx, by + dy, COLOR.vy, 2.2, 9, "vᵧ = " + fix(s.vy, 2), null, false, true);
    // 直角标记（vₓ 与 vᵧ 夹角处），强调直角三角形
    if (dx > 18 && dy > 18) {
      var q = 9;
      ctx.save(); ctx.strokeStyle = "rgba(220,234,245,0.45)"; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(bx + dx - q, by); ctx.lineTo(bx + dx - q, by + q); ctx.lineTo(bx + dx, by + q);
      ctx.stroke(); ctx.restore();
    }
    // ③ 合速度 v：从球斜向连到末端（斜边），最后绘制使箭头覆盖更清晰
    arrow(ctx, bx, by, tx, ty, COLOR.v, 2.6, 10, "v = " + fix(s.v, 2), "up", true);
    // α：合速度与水平方向夹角（在小球处画弧；弧旁只放单字 α，避免与右侧 vᵧ 标签拥挤；
    //    详细 α/tanα 读数移到三角形右侧空白处）。
    if (s.vy > 0.02) {
      var R = 30;
      ctx.save(); ctx.strokeStyle = COLOR.alpha; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(bx, by, R, 0, Math.atan2(s.vy, s.vx)); ctx.stroke(); ctx.restore();
      var am = Math.atan2(s.vy, s.vx) / 2;
      // 弧旁单字 α（放在三角形内部、竖直矢量左侧，短标签不会碰撞）
      txt(ctx, "α", bx + (R + 10) * Math.cos(am), by + (R + 10) * Math.sin(am), COLOR.alpha, 13, "center");
      // 详细读数放到三角形右侧空白处，并夹紧在画布内
      var rx = Math.min(tx + 70, ctx.canvas ? ctx.canvas.width - 176 : tx + 70);
      var ry = ty + 6;
      txt(ctx, "α = " + fix(s.alpha, 1) + "°", rx, ry, COLOR.alpha, 13, "left");
      txt(ctx, "tanα = vᵧ/vₓ = " + fix(s.tanAlpha, 3), rx, ry + 17, COLOR.alpha, 11, "left");
    }
  }

  // β：合位移与水平方向夹角（在抛出点 O 处，沿 O→小球方向）。
  function layerBeta(ctx, s, bx, by, OX, OY) {
    if (s.y <= 0.02 || bx - OX < 4) return;
    var R = 40, betaRad = Math.atan2(by - OY, bx - OX);
    ctx.save(); ctx.strokeStyle = COLOR.beta; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(OX, OY, R, 0, betaRad); ctx.stroke(); ctx.restore();
    var bm = betaRad / 2;
    txt(ctx, "β = " + fix(s.beta, 1) + "°", OX + (R + 12) * Math.cos(bm),
      OY + (R + 12) * Math.sin(bm), COLOR.beta, 13, "left");
    txt(ctx, "tanβ = y/x = " + fix(s.tanBeta, 3), OX + (R + 12) * Math.cos(bm),
      OY + (R + 12) * Math.sin(bm) + 17, COLOR.beta, 11, "left");
  }

  /* ---------- 记录状态（每次暂停 / 点击记录留下分速度） ---------- */
  var marks = [];       // 手动记录的分速度快照
  var fiveMode = false; // 是否显示 5 个连续相等时间位置的分速度
  var mergeStart = 0;   // 点击「5 等时分速度」时启动合并动画的时间戳（Date.now）

  function recordAt(p, t) {
    var m = model(p);
    var ph = phaseOf(m, t);
    var st = state(m, ph.tau);
    marks.push({ tau: ph.tau, x: st.x, y: st.y, vx: st.vx, vy: st.vy, v: st.v, alpha: st.alpha });
    if (marks.length > 16) marks.shift(); // 上限，避免无限累积
  }

  // 5 个连续相等时间（Δt = T/5）位置的矢量三角形：vₓ 水平向右 → vᵧ 从末端竖直向下 → v 为斜边。
  function layerFive(ctx, m, OX, OY, scale, vScale, w) {
    var dt = m.T / 5;
    for (var k = 1; k <= 5; k++) {
      var tk = Math.min(dt * k, m.T);
      var st = state(m, tk);
      var px = OX + st.x * scale, py = OY + st.y * scale;
      ctx.save(); ctx.globalAlpha = 0.55; ball(ctx, px, py, 5); ctx.restore();
      var ddx = st.vx * vScale * 0.72, ddy = st.vy * vScale * 0.72;
      arrow(ctx, px, py, px + ddx, py, COLOR.vx, 1.6, 6, null);
      if (ddy > 3) arrow(ctx, px + ddx, py, px + ddx, py + ddy, COLOR.vy, 1.6, 6, null);
      // 合速度 v：从该点指向 vₓ、vᵧ 合成末端（斜边），体现完整矢量三角形
      if (ddy > 3) arrow(ctx, px, py, px + ddx, py + ddy, "rgba(255,255,255,0.9)", 1.7, 6, null);
      txt(ctx, (k === 5 ? "落地 " : "") + "t=" + fix(tk, 2) + "s", px, py - 13, COLOR.dim, 10, "center");
    }
    txt(ctx, "5 等时：Δt = T/5 = " + fix(dt, 2) + " s　绿：vₓ　橙：vᵧ　白：v",
      w / 2, 24, COLOR.dim, 12, "center");
  }

  // 右侧空白区：把 5 个等时时刻的速度三角形平移到同一点。
  // 合并后：小球位置投影重合、vₓ 完全重合、vᵧ 落在同一直线（长度随 gt 递增）、
  // 合速度 v 因 vᵧ 不同而张开成不同斜率的扇形。
  function layerMerge(ctx, m, w, h, OX, OY, scale) {
    var raw = clamp((Date.now() - mergeStart) / 1100, 0, 1);
    var e = 1 - Math.pow(1 - raw, 3); // ease-out，点击后约 1.1 s 完成合并
    // 演示区放在落点右侧、地面上方的空白带，避开主轨迹、落点与底部工具栏
    var lx = OX + m.l * scale, gy = OY + m.h * scale;
    var MX = Math.min(w - 280, Math.max(lx + 130, OX + 320));
    var MY = clamp(Math.min(gy - 195, h * 0.40), 170, h - 300);
    var VX = 76, VY = Math.min(150, Math.max(80, h * 0.2));
    var dt = m.T / 5;
    var vScale = Math.min(VX / Math.max(m.v0, 1e-6), VY / Math.max(m.g * m.T, 1e-6));

    txt(ctx, "五个时刻的速度合并演示", MX, MY - 104, COLOR.text, 13, "center");
    txt(ctx, "把小球位置投影到同一点：vₓ 重合 · vᵧ 共线 · v 方向不同",
      MX, MY - 86, COLOR.dim, 11, "center");

    // 完成瞬间的共同投影点十字参考
    if (e > 0.92) {
      ctx.save(); ctx.globalAlpha = (e - 0.92) / 0.08;
      line(ctx, MX - 14, MY, MX + 14, MY, "rgba(255,209,102,0.55)", 1.2);
      line(ctx, MX, MY - 14, MX, MY + 14, "rgba(255,209,102,0.55)", 1.2);
      ctx.restore();
    }

    for (var k = 1; k <= 5; k++) {
      var tk = Math.min(dt * k, m.T);
      var st = state(m, tk);
      // 动画源点：从散开位置平滑平移到共同投影点
      var sx0 = MX - 168 + k * 27;
      var sy0 = MY - 66 + k * 11;
      var px = sx0 + (MX - sx0) * e;
      var py = sy0 + (MY - sy0) * e;
      var dx = st.vx * vScale, dy = st.vy * vScale;
      if (dy < 1) continue;

      ctx.save(); ctx.globalAlpha = 0.5 + 0.1 * k; ball(ctx, px, py, 3.6); ctx.restore();
      arrow(ctx, px, py, px + dx, py, "rgba(126,224,163,0.72)", 1.5, 6, null);
      arrow(ctx, px + dx, py, px + dx, py + dy, "rgba(255,181,107,0.72)", 1.5, 6, null);
      arrow(ctx, px, py, px + dx, py + dy, "rgba(255,255,255," + fix(0.45 + 0.07 * k, 2) + ")", 1.6, 6, null);
    }

    // 合并完成后的要点读数，置于演示区下方与右侧
    if (e > 0.98) {
      var dxAll = m.v0 * vScale;
      var vyMax = m.g * m.T * vScale;
      txt(ctx, "vₓ = v₀ = " + fix(m.v0, 1) + " m/s（五条重合）",
        MX + dxAll + 12, MY - 8, "rgba(126,224,163,0.95)", 11, "left");
      txt(ctx, "vᵧ = gt：同一直线，0 → " + fix(m.g * m.T, 1) + " m/s",
        MX + dxAll + 12, MY + vyMax * 0.55, "rgba(255,181,107,0.95)", 11, "left");
      txt(ctx, "合速度 v 依次变陡：v = √(vₓ²+vᵧ²)",
        MX, MY + vyMax + 30, "rgba(255,255,255,0.85)", 11, "center");
    }
  }

  // 每次暂停留下的分速度快照：小球轮廓 + 分速度小矢量 + 时刻编号。
  function layerMarks(ctx, OX, OY, scale, vScale) {
    marks.forEach(function (k, i) {
      var px = OX + k.x * scale, py = OY + k.y * scale;
      ctx.save();
      ctx.strokeStyle = "rgba(255,209,102,0.72)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(px, py, 6, 0, 2 * PI); ctx.stroke();
      ctx.restore();
      var ddx = k.vx * vScale * 0.7, ddy = k.vy * vScale * 0.7;
      arrow(ctx, px, py, px + ddx, py, "rgba(126,224,163,0.9)", 1.5, 6, null);
      if (ddy > 3) arrow(ctx, px + ddx, py, px + ddx, py + ddy, "rgba(255,181,107,0.9)", 1.5, 6, null);
      txt(ctx, "#" + (i + 1) + " " + fix(k.tau, 2) + "s", px, py - 12, COLOR.ball, 10, "center");
    });
  }

  /* ---------- demo 定义 ---------- */
  var demo = {
    id: "fig544-horizontal",
    title: "图5.4-4 平抛运动",
    icon: "↘",
    replica: true,
    desc: "图5.4-4 平抛运动：沿用课本坐标系（O 在左上、x 向右、y 竖直向下），初速度 v₀ 水平向右。运动中动态呈现抛物线轨迹、水平/竖直分速度与分位移、合速度与合位移，并标出合速度与水平方向夹角 α、合位移与水平方向夹角 β（tanα = 2tanβ）。可调 v₀、下落高度 h 与重力加速度 g。忽略空气阻力。",
    params: [
      { key: "v0", label: "水平初速度 v₀", min: 0.2, max: 30, step: 0.1, value: 6, unit: "m/s" },
      { key: "h", label: "下落高度 h", min: 0.2, max: 30, step: 0.1, value: 6, unit: "m" },
      { key: "g", label: "重力加速度 g", min: 1, max: 30, step: 0.1, value: 10, unit: "m/s²" },
      { key: "ballSize", label: "小球大小", min: 0.3, max: 2, step: 0.1, value: 1, unit: "×" }
    ],
    formula: "x = v₀t　y = ½gt²　vₓ = v₀　vᵧ = gt　v = √(vₓ²+vᵧ²)　tanα = 2tanβ",
    metrics: function (p, t) {
      var m = model(p);
      var s = state(m, phaseOf(m, t).tau);
      return [
        { label: "飞行时间 T", value: m.T, unit: "s" },
        { label: "水平射程 l", value: m.l, unit: "m" },
        { label: "当前水平分位移 x", value: s.x, unit: "m" },
        { label: "当前竖直分位移 y", value: s.y, unit: "m" },
        { label: "合位移 s", value: s.s, unit: "m" },
        { label: "水平分速度 vₓ", value: s.vx, unit: "m/s" },
        { label: "竖直分速度 vᵧ", value: s.vy, unit: "m/s" },
        { label: "合速度 v", value: s.v, unit: "m/s" },
        { label: "速度与水平夹角 α", value: s.alpha, unit: "°" },
        { label: "位移与水平夹角 β", value: s.beta, unit: "°" },
        { label: "tanα / tanβ", value: s.tanBeta > 0 ? s.tanAlpha / s.tanBeta : 2, unit: "×" }
      ];
    },
    notes: function (p, t) {
      var m = model(p);
      var s = state(m, phaseOf(m, t).tau);
      return {
        title: "平抛运动 · 运动的合成与分解",
        lines: [
          "① 分解：水平方向不受力，做匀速直线运动，vₓ = v₀ = " + fix(s.vx, 2) + " m/s；竖直方向只受重力，做自由落体，vᵧ = gt = " + fix(s.vy, 2) + " m/s。",
          "② 分位移：x = v₀t = " + fix(s.x, 2) + " m，y = ½gt² = " + fix(s.y, 2) + " m；合位移 s = √(x²+y²) = " + fix(s.s, 2) + " m。",
          "③ 合速度与水平夹角 α：tanα = vᵧ/vₓ = gt/v₀ = " + fix(s.tanAlpha, 3) + "，α = " + fix(s.alpha, 1) + "°；合速度 v = √(vₓ²+vᵧ²) = " + fix(s.v, 2) + " m/s。",
          "④ 合位移与水平夹角 β：tanβ = y/x = gt/(2v₀) = " + fix(s.tanBeta, 3) + "，β = " + fix(s.beta, 1) + "°。故 tanα = 2tanβ（本时刻比值 = " + fix(s.tanBeta > 0 ? s.tanAlpha / s.tanBeta : 2, 3) + "）。落地时间 T = √(2h/g) = " + fix(m.T, 2) + " s，射程 l = v₀T = " + fix(m.l, 2) + " m。"
        ]
      };
    },
    // 自定义按钮：仅保留「5等时分速度」——记录定格功能由暂停按钮承担（点暂停即留痕）。
    actions: [
      {
        label: function () { return fiveMode ? "关闭 5 等时" : "5 等时分速度"; },
        primary: function () { return fiveMode; },
        title: "在轨迹上显示 5 个等时矢量三角形，并在右侧播放五速度合并动画：小球投影重合、vₓ 重合、vᵧ 共线、v 方向不同",
        onClick: function () {
          fiveMode = !fiveMode;
          if (fiveMode) mergeStart = Date.now();
        }
      }
    ],
    // 每次播放→暂停都记录当前分速度（「继续/暂停」按钮承担原「记录当前位置」的功能）。
    onPause: function (p, t) { recordAt(p, t); },
    onReset: function () { marks.length = 0; fiveMode = false; mergeStart = 0; },

    draw: function (ctx, w, h, p, t) {
      bg(ctx, w, h);
      var m = model(p);
      var ph = phaseOf(m, t);
      var tau = ph.tau;
      var s = state(m, tau);

      // 等比缩放：y 向下为正，直接映射；把落点与地面纳入画面。
      var padL = 116, padR = 48, padT = 84, padB = 96;
      var availW = Math.max(160, w - padL - padR);
      var availH = Math.max(160, h - padT - padB);
      var scale = Math.min(availW / Math.max(m.l * 1.15, 1), availH / Math.max(m.h * 1.15, 1));
      scale = clamp(scale, 4, 130);
      var OX = padL;
      var OY = padT;
      function sx(x) { return OX + x * scale; }
      function sy(y) { return OY + y * scale; }

      layerAxes(ctx, w, h, m, OX, OY, scale);
      layerTrajectory(ctx, m, tau, OX, OY, scale);

      var vRef0 = Math.max(m.vLand, m.v0, 1);
      var vScale0 = Math.min(150 / vRef0, Math.max(2.5, w * 0.012));
      if (fiveMode) layerFive(ctx, m, OX, OY, scale, vScale0, w);
      if (fiveMode) layerMerge(ctx, m, w, h, OX, OY, scale);
      layerMarks(ctx, OX, OY, scale, vScale0);

      var bx = sx(s.x), by = sy(s.y);
      layerDisplacement(ctx, s, bx, by, OX, OY);

      // 初速度 v₀ 箭头（抛出点处，课本原图标注）
      arrow(ctx, OX, OY, OX + Math.min(70, m.v0 * scale), OY, COLOR.ball, 2.2, 9,
        "v₀ = " + fix(m.v0, 2), "up");

      layerBeta(ctx, s, bx, by, OX, OY);

      var r = clamp(8 * p.ballSize, 3, 24);
      ball(ctx, bx, by, r);

      var vRef = Math.max(m.vLand, m.v0, 1);
      var vScale = Math.min(150 / vRef, Math.max(2.5, w * 0.012));
      layerVelocity(ctx, s, bx, by, vScale);

      // 状态与图例放左下角，避开右上角悬浮按钮与底部工具栏。
      txt(ctx, "t = " + fix(tau, 2) + " s" + (ph.landed ? "（已落地）" : "") +
        "　v₀ = " + fix(m.v0, 1) + " m/s　h = " + fix(m.h, 1) + " m　g = " + fix(m.g, 1) + " m/s²" +
        "　记录 " + marks.length + " 处" + (fiveMode ? "　5等时：开" : ""),
        14, h - 34, COLOR.dim, 12, "left");
      txt(ctx, "虚线：完整轨迹　实线：已飞行　紫：分位移　粉：合位移 s　绿/橙：分速度　白：合速度　橙弧：α　青弧：β",
        14, h - 14, COLOR.dim, 11, "left");
    }
  };

  // 注册（覆盖同名，若已存在）
  var demos = window.DEMOS || [];
  var map = window.DEMO_MAP || {};
  var idx = -1;
  for (var i = 0; i < demos.length; i++) if (demos[i].id === demo.id) idx = i;
  if (idx >= 0) demos[idx] = demo; else demos.push(demo);
  map[demo.id] = demo;
  window.DEMOS = demos;
  window.DEMO_MAP = map;
})();
