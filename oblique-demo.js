(function () {
  "use strict";

  // 必修第二册 第五章 第4节（书内第17页 / PDF 第22页）图5.4-5「斜抛物体的轨迹」。
  // 要求：去除原图静态轨迹与速度分解，底图只保留坐标轴；运动过程中实时体现
  //   合速度与分速度、运动轨迹、水平/竖直分位移；地面倾角可调、抛出点高度可调。
  // 坐标约定：物理坐标以抛出点 O 为原点，x 向右为正、y 向上为正；屏幕 y 向下为正。
  //   地面为过抛出点正下方、竖直距离 h 处的一点、与水平方向成 φ 角的直线：
  //   地面方程（物理）y = -h + x·tanφ。抛射初速 v0、与水平夹角 θ。

  var PI = Math.PI;
  var FONT = '"PingFang SC","Microsoft YaHei",sans-serif';
  var G = 9.8;

  // 运动分析坐标系：false = 水平/竖直分解；true = 沿斜面/垂直斜面分解。
  // 仅当地面倾斜（φ≠0）时可通过工具栏按钮切换；关闭弹窗或重置时回到默认。
  var inclineMode = false;
  function useIncline(p) { return inclineMode && Math.abs(p.phi) > 0; }

  var COLOR = {
    bg: "#101a24", grid: "rgba(255,255,255,0.05)", axis: "rgba(220,234,245,0.5)",
    text: "#dbe7f2", dim: "#93a9ba", ground: "#8d9aa6",
    traj: "#4fc3f7", trajFaint: "rgba(79,195,247,0.28)",
    ball: "#ffd166", v: "#ffffff", vx: "#7ee0a3", vy: "#ffb56b", disp: "#c9a6ff",
    sAxis: "#67d3c4", nAxis: "#d9a7ff",
    vPar: "#7ee0a3", vPerp: "#ffb56b",
    aPar: "#7fd1de", aPerp: "#ff9e9e", aG: "#b8c4cf"
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fix(v, n) { return Number(v).toFixed(n === undefined ? 2 : n); }

  /* ---------- 物理模型 ---------- */
  // 返回：轨迹解析式与落地解析解。
  function model(p) {
    var th = p.theta * PI / 180;
    var ph = p.phi * PI / 180;
    var v0 = p.v0, h0 = p.h0;
    var vx0 = v0 * Math.cos(th);
    var vy0 = v0 * Math.sin(th);
    var k = Math.tan(ph); // 地面斜率
    // 落地： y(t) = vy0·t - ½g t² ; 地面 y = -h0 + x·k = -h0 + vx0·t·k
    //   vy0·t - ½g t² = -h0 + vx0·t·k
    //   ½g t² - (vy0 - vx0·k)t - h0 = 0
    var B = vy0 - vx0 * k;
    var T = (B + Math.sqrt(B * B + 2 * G * h0)) / G; // 正根
    if (!(T > 0)) T = 0;
    var xL = vx0 * T;              // 落点水平位移（物理 x）
    var yL = -h0 + xL * k;         // 落点竖直坐标（物理 y）
    var apexT = vy0 > 0 ? vy0 / G : 0;
    var apexY = vy0 > 0 ? vy0 * vy0 / (2 * G) : 0;
    var vLand = Math.hypot(vx0, vy0 - G * T);
    return { th: th, ph: ph, v0: v0, h0: h0, vx0: vx0, vy0: vy0, k: k,
      T: T, xL: xL, yL: yL, apexT: apexT, apexY: apexY, vLand: vLand };
  }

  // 相位：考虑落地停顿，te 在 [0, T+1) 循环；tau 限制在飞行段。
  function phaseOf(m, t) {
    var cycle = Math.max(0.6, m.T + 1.0);
    var te = ((t % cycle) + cycle) % cycle;
    var landed = te >= m.T;
    return { te: te, landed: landed, tau: clamp(te, 0, m.T) };
  }

  // 飞行阶段：tau∈[0,T]；返回位置、速度、分位移。
  function state(m, tau) {
    var x = m.vx0 * tau;
    var y = m.vy0 * tau - 0.5 * G * tau * tau;
    var vx = m.vx0;
    var vy = m.vy0 - G * tau;
    var v = Math.hypot(vx, vy);
    var dx = x;      // 水平分位移
    var dy = y;      // 竖直分位移（相对抛出点）
    return { x: x, y: y, vx: vx, vy: vy, v: v, dx: dx, dy: dy };
  }

  // 斜面坐标系：eₛ 沿斜面向上 = (cosφ, sinφ)，eₙ 垂直斜面向外 = (−sinφ, cosφ)。
  // s 沿斜面向上为正；n 离开斜面为正。重力分解：aₛ = −g·sinφ，aₙ = −g·cosφ。
  // 验证：aₛ·eₛ + aₙ·eₙ = (0, −g) = 重力加速度。
  function inclineState(m, s) {
    var cs = Math.cos(m.ph), sn = Math.sin(m.ph);
    return {
      s:  s.x * cs + s.y * sn,        // 沿斜面分位移
      n: -s.x * sn + s.y * cs,        // 垂直斜面分位移
      vs:  s.vx * cs + s.vy * sn,     // 沿斜面分速度
      vn: -s.vx * sn + s.vy * cs,     // 垂直斜面分速度
      as: -G * sn,                    // 沿斜面加速度（φ>0 时为负，沿斜面向下）
      an: -G * cs                     // 垂直斜面加速度（恒为负，指向斜面）
    };
  }
  // 把「斜面坐标 (s,n) 方向的物理矢量」转换为屏幕像素增量。
  // 物理矢量 = vs·eₛ + vn·eₙ = (vs·cosφ − vn·sinφ, vs·sinφ + vn·cosφ)；
  // 屏幕 y 向下，故取负号。
  function rotScreen(vs, vn, ph, scale) {
    var cs = Math.cos(ph), sn = Math.sin(ph);
    return {
      x: (vs * cs - vn * sn) * scale,
      y: -(vs * sn + vn * cs) * scale
    };
  }

  /* ---------- 绘图辅助 ---------- */
  function line(ctx, x1, y1, x2, y2, color, width, dash) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width || 1.5;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
  }
  function arrow(ctx, x1, y1, x2, y2, color, width, head, label, side, atTip) {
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
      var tw = ctx.measureText(label).width;
      var lx, ly;
      if (atTip) { lx = x2 + Math.cos(a) * 15; ly = y2 + Math.sin(a) * 15; }
      else { lx = (x1 + x2) / 2; ly = (y1 + y2) / 2 + (side === "up" ? -12 : 12); }
      ctx.fillStyle = "rgba(16,26,36,0.82)"; ctx.fillRect(lx - tw / 2 - 3, ly - 9, tw + 6, 18);
      ctx.fillStyle = color; ctx.fillText(label, lx, ly);
    }
    ctx.restore();
  }
  function txt(ctx, s, x, y, color, size, align, baseline) {
    ctx.save(); ctx.fillStyle = color || COLOR.text;
    ctx.font = (size || 13) + "px " + FONT; ctx.textAlign = align || "left";
    ctx.textBaseline = baseline || "middle"; ctx.fillText(s, x, y); ctx.restore();
  }
  function tag(ctx, text, x, y, color) {
    ctx.save(); ctx.font = "bold 12px " + FONT; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    var tw = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(16,26,36,0.86)"; ctx.fillRect(x - 4, y - 11, tw + 8, 22);
    ctx.fillStyle = color || COLOR.text; ctx.fillText(text, x, y); ctx.restore();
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
  // 底图：只画坐标轴（去除原图静态轨迹与速度分析）
  function layerAxes(ctx, w, h, OX, OY, scale) {
    ctx.save();
    line(ctx, OX - 26, OY, w - 26, OY, COLOR.axis, 1.8);          // x 轴
    line(ctx, OX, OY + 18, OX, 46, COLOR.axis, 1.8);               // y 轴
    // 轴箭头
    arrow(ctx, w - 46, OY, w - 26, OY, COLOR.axis, 1.8, 8);
    arrow(ctx, OX, 64, OX, 46, COLOR.axis, 1.8, 8);
    txt(ctx, "x", w - 20, OY - 6, COLOR.axis, 14, "center");
    txt(ctx, "y", OX + 14, 40, COLOR.axis, 14, "center");
    txt(ctx, "O", OX - 12, OY + 14, COLOR.axis, 13, "center");
    ctx.restore();
  }

  // 地面：过 (0,-h0)、与水平成 φ 角的斜线，h0 为抛出点相对水平面高度。
  function layerGround(ctx, w, h, m, OX, OY, scale) {
    var y0 = -m.h0; // 地面在 x=0 处的物理高度
    // 屏幕映射： sx = OX + x·scale ; sy = OY - y·scale（y 向上为正）
    function sx(x) { return OX + x * scale; }
    function sy(y) { return OY - y * scale; }
    var xLeft = -OX / scale;
    var xRight = (w - OX) / scale;
    // 地面两端点
    var yAtLeft = -m.h0 + xLeft * m.k;
    var yAtRight = -m.h0 + xRight * m.k;
    var px1 = sx(xLeft), py1 = sy(yAtLeft);
    var px2 = sx(xRight), py2 = sy(yAtRight);

    // 地面实体（斜线下方浅色带）
    ctx.save();
    ctx.beginPath(); ctx.moveTo(px1, py1); ctx.lineTo(px2, py2);
    ctx.lineTo(px2, h + 4); ctx.lineTo(px1, h + 4); ctx.closePath();
    ctx.fillStyle = "rgba(141,154,166,0.16)"; ctx.fill();
    line(ctx, px1, py1, px2, py2, COLOR.ground, 3.2);
    // 地面短斜纹
    ctx.strokeStyle = "rgba(141,154,166,0.34)"; ctx.lineWidth = 1;
    var step = 22;
    for (var x = OX - 60; x < w + 60; x += step) {
      var physx = (x - OX) / scale;
      var yyg = -m.h0 + physx * m.k;
      var py = sy(yyg);
      ctx.beginPath(); ctx.moveTo(x, py + 2); ctx.lineTo(x - 8, py + 12); ctx.stroke();
    }
    ctx.restore();

    // 高度标注：抛出点到水平面（x=0 处地面）的竖直距离 h0
    var gy0 = sy(y0);
    if (gy0 - OY > 12) {
      line(ctx, OX, OY, OX, gy0, "rgba(201,166,255,0.55)", 1.4, [5, 4]);
      arrow(ctx, OX - 7, OY, OX - 7, gy0, COLOR.disp, 1.4, 7);
      arrow(ctx, OX + 7, gy0, OX + 7, OY, COLOR.disp, 1.4, 7);
      tag(ctx, "h = " + fix(m.h0, 1) + " m", OX + 12, (OY + gy0) / 2, COLOR.disp);
    }

    // 地面倾角标注
    if (Math.abs(m.ph) > 0.5 * PI / 180) {
      var R = 46;
      ctx.save(); ctx.strokeStyle = COLOR.ground; ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (m.ph > 0) ctx.arc(OX, gy0, R, -m.ph, 0);
      else ctx.arc(OX, gy0, R, 0, -m.ph);
      ctx.stroke(); ctx.restore();
      var mid = -m.ph / 2;
      txt(ctx, "φ = " + fix(p_deg(m.ph), 0) + "°", OX + (R + 16) * Math.cos(mid),
        gy0 + (R + 16) * Math.sin(mid) + 4, COLOR.ground, 12, "left");
    }
  }
  function p_deg(rad) { return rad * 180 / PI; }

  // 完整轨迹（虚线预示）+ 已飞行轨迹（实线）
  function layerTrajectory(ctx, m, tau, OX, OY, scale) {
    function sx(x) { return OX + x * scale; }
    function sy(y) { return OY - y * scale; }
    var N = 96, i, tt, x, y;
    ctx.save();
    ctx.strokeStyle = COLOR.trajFaint; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
    ctx.beginPath();
    for (i = 0; i <= N; i++) {
      tt = m.T * i / N; x = m.vx0 * tt; y = m.vy0 * tt - 0.5 * G * tt * tt;
      if (i === 0) ctx.moveTo(sx(x), sy(y)); else ctx.lineTo(sx(x), sy(y));
    }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = COLOR.traj; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.beginPath();
    var M = Math.max(2, Math.round(N * (tau / (m.T || 1))));
    for (i = 0; i <= M; i++) {
      tt = m.T * i / N; x = m.vx0 * tt; y = m.vy0 * tt - 0.5 * G * tt * tt;
      if (i === 0) ctx.moveTo(sx(x), sy(y)); else ctx.lineTo(sx(x), sy(y));
    }
    ctx.stroke(); ctx.restore();
  }

  // 分位移：从抛出点出发的水平/竖直分量虚线 + 直角标记
  function layerDisplacement(ctx, s, OX, OY, scale) {
    var bx = OX + s.x * scale, by = OY - s.y * scale;
    var fx = OX + s.dx * scale;
    line(ctx, OX, OY, fx, OY, "rgba(201,166,255,0.5)", 1.4, [5, 4]);
    line(ctx, fx, OY, fx, by, "rgba(201,166,255,0.5)", 1.4, [5, 4]);
    ctx.save(); ctx.strokeStyle = "rgba(201,166,255,0.7)"; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(fx, OY); ctx.lineTo(fx - 8, OY); ctx.lineTo(fx - 8, OY + (by > OY ? 8 : -8)); ctx.stroke(); ctx.restore();
    if (Math.abs(s.dx) * scale > 42) tag(ctx, "x = " + fix(s.dx, 2) + " m", OX + s.dx * scale / 2 - 20, OY + 16, COLOR.disp);
    if (Math.abs(s.dy) * scale > 36) tag(ctx, "y = " + fix(s.dy, 2) + " m", fx + 10, (OY + by) / 2, COLOR.disp);
  }

  // 速度分解：合速度 v = vx + vy（矢量三角形），运动时实时更新
  function layerVelocity(ctx, s, bx, by, vScale) {
    var vxPx = s.vx * vScale;              // 水平分量（向右为正）
    var vyPx = -s.vy * vScale;             // 竖直分量（向上为正 → 屏幕向上为负）
    var tipX = bx + vxPx, tipY = by + vyPx;
    // 平行四边形虚线
    line(ctx, bx + vxPx, by, tipX, tipY, "rgba(255,255,255,0.28)", 1.2, [4, 4]);
    line(ctx, bx, by + vyPx, tipX, tipY, "rgba(255,255,255,0.28)", 1.2, [4, 4]);
    arrow(ctx, bx, by, bx + vxPx, by, COLOR.vx, 2.2, 9, "vₓ = " + fix(s.vx, 2), "down");
    if (Math.abs(vyPx) > 4) arrow(ctx, bx, by, bx, by + vyPx, COLOR.vy, 2.2, 9, "vᵧ = " + fix(s.vy, 2), "up");
    arrow(ctx, bx, by, tipX, tipY, COLOR.v, 2.6, 10, "v = " + fix(s.v, 2), "up");
  }

  // ===== 斜面分解模式专用图层 =====

  // 旋转坐标系：s∥ 轴沿斜面向上，n⊥ 轴垂直斜面向外，过抛出点 O。
  function layerInclineAxes(ctx, w, h, m, OX, OY) {
    var dsBack = rotScreen(1, 0, m.ph, -0.08 * w), dsFwd = rotScreen(1, 0, m.ph, 0.82 * w);
    var dnBack = rotScreen(0, 1, m.ph, -0.12 * h), dnFwd = rotScreen(0, 1, m.ph, 0.42 * h);
    line(ctx, OX + dsBack.x, OY + dsBack.y, OX + dsFwd.x, OY + dsFwd.y, "rgba(103,211,196,0.30)", 1.3, [7, 6]);
    line(ctx, OX + dnBack.x, OY + dnBack.y, OX + dnFwd.x, OY + dnFwd.y, "rgba(217,167,255,0.28)", 1.3, [7, 6]);
    var us = rotScreen(1, 0, m.ph, 1), un = rotScreen(0, 1, m.ph, 1);
    arrow(ctx, OX + us.x * 60, OY + us.y * 60, OX + us.x * 80, OY + us.y * 80, COLOR.sAxis, 1.6, 7);
    arrow(ctx, OX + un.x * 52, OY + un.y * 52, OX + un.x * 72, OY + un.y * 72, COLOR.nAxis, 1.6, 7);
    txt(ctx, "s∥ 沿斜面", OX + us.x * 94, OY + us.y * 94, COLOR.sAxis, 12, "left");
    txt(ctx, "n⊥ 垂直斜面", OX + un.x * 86, OY + un.y * 86, COLOR.nAxis, 12, "left");
  }

  // 斜面分位移：O →P1 沿斜面 s∥，P1→物体 垂直斜面 n⊥，带直角标记。
  function layerInclineDisplacement(ctx, m, inc, OX, OY, scale) {
    var dS = rotScreen(inc.s, 0, m.ph, scale);
    var P1x = OX + dS.x, P1y = OY + dS.y;
    var dN = rotScreen(0, inc.n, m.ph, scale);
    var Px = P1x + dN.x, Py = P1y + dN.y;
    line(ctx, OX, OY, P1x, P1y, "rgba(201,166,255,0.62)", 1.5, [5, 4]);
    line(ctx, P1x, P1y, Px, Py, "rgba(217,167,255,0.62)", 1.5, [5, 4]);
    var us = rotScreen(1, 0, m.ph, 1), un = rotScreen(0, 1, m.ph, 1);
    var sg = inc.n >= 0 ? 1 : -1, q = 9;
    ctx.save(); ctx.strokeStyle = "rgba(217,167,255,0.78)"; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(P1x - us.x * q, P1y - us.y * q);
    ctx.lineTo(P1x - us.x * q + sg * un.x * q, P1y - us.y * q + sg * un.y * q);
    ctx.lineTo(P1x + sg * un.x * q, P1y + sg * un.y * q);
    ctx.stroke(); ctx.restore();
    if (Math.abs(inc.s) * scale > 44)
      tag(ctx, "s∥ = " + fix(inc.s, 2) + " m", (OX + P1x) / 2 - 20, (OY + P1y) / 2 + (inc.s >= 0 ? 16 : -16), COLOR.disp);
    if (Math.abs(inc.n) * scale > 34)
      tag(ctx, "n⊥ = " + fix(inc.n, 2) + " m", (P1x + Px) / 2 + 12, (P1y + Py) / 2, COLOR.disp);
  }

  // 斜面分速度：v∥（绿）+ v⊥（橙）= 合速度 v（白），平行四边形矢量合成。
  function layerInclineVelocity(ctx, m, s, inc, bx, by, vScale) {
    var ds = rotScreen(inc.vs, 0, m.ph, vScale);
    var dn = rotScreen(0, inc.vn, m.ph, vScale);
    var tx = bx + ds.x + dn.x, ty = by + ds.y + dn.y;
    line(ctx, bx + ds.x, by + ds.y, tx, ty, "rgba(255,255,255,0.26)", 1.2, [4, 4]);
    line(ctx, bx + dn.x, by + dn.y, tx, ty, "rgba(255,255,255,0.26)", 1.2, [4, 4]);
    arrow(ctx, bx, by, bx + ds.x, by + ds.y, COLOR.vPar, 2.2, 9, "v∥ " + fix(inc.vs, 1), "down");
    if (Math.hypot(dn.x, dn.y) > 4)
      arrow(ctx, bx, by, bx + dn.x, by + dn.y, COLOR.vPerp, 2.2, 9, "v⊥ " + fix(inc.vn, 1), "up");
    arrow(ctx, bx, by, tx, ty, COLOR.v, 2.6, 10, "v " + fix(s.v, 1), "up", true);
  }

  // 重力分解：a∥ = −g·sinφ（沿斜面向下）+ a⊥ = −g·cosφ（指向斜面）= g（竖直向下）。
  // 重力恒定，绘制在画布左上角的独立小窗内，避免与随物体移动的速度矢量标签重叠。
  function layerInclineAcceleration(ctx, m, inc, px, py, aScale) {
    var PW = 134, PH = 112;
    ctx.save();
    ctx.fillStyle = "rgba(16,26,36,0.72)";
    ctx.strokeStyle = "rgba(184,196,207,0.24)"; ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(px, py, PW, PH, 9);
    else ctx.rect(px, py, PW, PH);
    ctx.fill(); ctx.stroke();
    ctx.restore();
    txt(ctx, "重力分解 g = 9.8", px + 8, py + 14, COLOR.aG, 11, "left");
    var ax = px + 34, ay = py + 50;
    var ds = rotScreen(inc.as, 0, m.ph, aScale);
    var dn = rotScreen(0, inc.an, m.ph, aScale);
    var tx = ax + ds.x + dn.x, ty = ay + ds.y + dn.y;
    line(ctx, ax + ds.x, ay + ds.y, tx, ty, "rgba(184,196,207,0.28)", 1, [3, 4]);
    line(ctx, ax + dn.x, ay + dn.y, tx, ty, "rgba(184,196,207,0.28)", 1, [3, 4]);
    arrow(ctx, ax, ay, ax + ds.x, ay + ds.y, COLOR.aPar, 1.8, 7, "a∥ " + fix(Math.abs(inc.as), 1), "down");
    arrow(ctx, ax, ay, ax + dn.x, ay + dn.y, COLOR.aPerp, 1.8, 7, "a⊥ " + fix(Math.abs(inc.an), 1), "up");
    arrow(ctx, ax, ay, tx, ty, COLOR.aG, 2.0, 8, "g", "down");
  }

  /* ---------- demo 定义 ---------- */
  var demo = {
    id: "fig545-oblique",
    title: "图5.4-5 斜抛物体的轨迹",
    icon: "↗",
    replica: true,
    desc: "图5.4-5 斜抛运动：底图仅保留坐标轴。运动中可实时调节抛射角 θ、地面倾角 φ 与抛出高度 h，观察合速度与分速度、运动轨迹及水平/竖直分位移。地面倾斜时工具栏会弹出「改用斜面分解」按钮，可把速度、加速度、位移改按沿斜面与垂直斜面两个方向分解。忽略空气阻力，g = 9.8 m/s²。",
    params: [
      { key: "v0", label: "初速度 v₀", min: 0.8, max: 62, step: 0.5, value: 14, unit: "m/s" },
      { key: "theta", label: "抛射角 θ（与水平方向）", min: 0, max: 90, step: 1, value: 55, unit: "°" },
      { key: "h0", label: "抛出点高度 h", min: 0, max: 78, step: 0.5, value: 6, unit: "m" },
      { key: "phi", label: "地面倾角 φ", min: -53, max: 53, step: 1, value: 0, unit: "°" }
    ],
    formula: "vₓ = v₀cosθ　vᵧ = v₀sinθ − gt　v = √(vₓ²+vᵧ²)",
    // 地面倾斜（φ≠0）时弹出的分析坐标系切换按钮。
    actions: [
      {
        label: function () { return inclineMode ? "↩ 水平/竖直分解" : "📐 改用斜面分解"; },
        title: function () {
          return inclineMode ? "切回水平 / 竖直方向分解" : "改用沿斜面 / 垂直斜面两个互相垂直的方向分解速度、加速度与位移";
        },
        visible: function (p) {
          if (Math.abs(p.phi) <= 0 && inclineMode) inclineMode = false; // 地面回水平则自动复位
          return Math.abs(p.phi) > 0;
        },
        primary: function () { return inclineMode; },
        pop: true,
        onClick: function () { inclineMode = !inclineMode; }
      }
    ],
    onReset: function () { inclineMode = false; },
    metrics: function (p, t) {
      var m = model(p);
      var tau = phaseOf(m, t).tau;
      var s = state(m, tau);
      if (useIncline(p)) {
        var inc = inclineState(m, s);
        var incL = inclineState(m, { x: m.xL, y: m.yL });
        var vN0 = m.v0 * Math.sin(m.th - m.ph);
        return [
          { label: "飞行时间 T", value: m.T, unit: "s" },
          { label: "沿斜面射程 s∥", value: incL.s, unit: "m" },
          { label: "最大法向高度 n⊥max", value: vN0 * vN0 / (2 * G * Math.cos(m.ph)), unit: "m" },
          { label: "当前沿斜面位移 s∥", value: inc.s, unit: "m" },
          { label: "当前垂直斜面位移 n⊥", value: inc.n, unit: "m" },
          { label: "沿斜面分速度 v∥", value: inc.vs, unit: "m/s" },
          { label: "垂直斜面分速度 v⊥", value: inc.vn, unit: "m/s" },
          { label: "沿斜面加速度 a∥", value: inc.as, unit: "m/s²" },
          { label: "垂直斜面加速度 a⊥", value: inc.an, unit: "m/s²" },
          { label: "合速度 v", value: s.v, unit: "m/s" },
          { label: "落地速度", value: m.vLand, unit: "m/s" }
        ];
      }
      return [
        { label: "飞行时间 T", value: m.T, unit: "s" },
        { label: "水平射程 X", value: m.xL, unit: "m" },
        { label: "最大高度 H", value: m.apexY, unit: "m" },
        { label: "当前水平分位移 x", value: s.dx, unit: "m" },
        { label: "当前竖直分位移 y", value: s.dy, unit: "m" },
        { label: "水平分速度 vₓ", value: s.vx, unit: "m/s" },
        { label: "竖直分速度 vᵧ", value: s.vy, unit: "m/s" },
        { label: "合速度 v", value: s.v, unit: "m/s" },
        { label: "落地速度", value: m.vLand, unit: "m/s" }
      ];
    },
    notes: function (p, t) {
      var m = model(p);
      var tau = phaseOf(m, t).tau;
      var s = state(m, tau);
      if (useIncline(p)) {
        var inc = inclineState(m, s);
        var inc0 = inclineState(m, { x: 0, y: 0, vx: m.vx0, vy: m.vy0 });
        var incL = inclineState(m, { x: m.xL, y: m.yL });
        return {
          title: "斜抛运动 · 沿斜面 / 垂直斜面分解",
          lines: [
            "① 旋转坐标系：s∥ 轴沿斜面向上、n⊥ 轴垂直斜面向外。重力分解 a∥ = −g·sinφ = " + fix(inc.as, 2) + " m/s²（沿斜面向下），a⊥ = −g·cosφ = " + fix(inc.an, 2) + " m/s²（指向斜面）。",
            "② 初速度分解：v∥₀ = v₀cos(θ−φ) = " + fix(inc0.vs, 2) + " m/s，v⊥₀ = v₀sin(θ−φ) = " + fix(inc0.vn, 2) + " m/s。",
            "③ 任意时刻：v∥ = v∥₀ + a∥t = " + fix(inc.vs, 2) + " m/s，v⊥ = v⊥₀ + a⊥t = " + fix(inc.vn, 2) + " m/s，合速度 v = √(v∥²+v⊥²) = " + fix(s.v, 2) + " m/s。",
            "④ 分位移：s∥ = v∥₀t + ½a∥t² = " + fix(inc.s, 2) + " m，n⊥ = v⊥₀t + ½a⊥t² = " + fix(inc.n, 2) + " m；落地时 n⊥ = −h·cosφ = " + fix(-m.h0 * Math.cos(m.ph), 2) + " m，沿斜面射程 s∥ = " + fix(incL.s, 2) + " m，落地时间 T = " + fix(m.T, 2) + " s。"
          ]
        };
      }
      return {
        title: "斜抛运动 · 运动的合成与分解",
        lines: [
          "① 分解：vₓ = v₀cosθ = " + fix(m.vx0, 2) + " m/s（水平匀速）；vᵧ₀ = v₀sinθ = " + fix(m.vy0, 2) + " m/s（竖直上抛）。",
          "② 任意时刻：vₓ = " + fix(s.vx, 2) + " m/s，vᵧ = v₀sinθ − gt = " + fix(s.vy, 2) + " m/s，合速度 v = √(vₓ²+vᵧ²) = " + fix(s.v, 2) + " m/s。",
          "③ 分位移：x = v₀cosθ·t = " + fix(s.dx, 2) + " m，y = v₀sinθ·t − ½gt² = " + fix(s.dy, 2) + " m。",
          "④ 地面倾角 φ = " + fix(p_deg(m.ph), 0) + "°，抛出高度 h = " + fix(m.h0, 1) + " m；由 y(t) = −h + x·tanφ 得落地时间 T = " + fix(m.T, 2) + " s，水平射程 X = " + fix(m.xL, 2) + " m。"
        ]
      };
    },
    draw: function (ctx, w, h, p, t) {
      ctx.fillStyle = COLOR.bg; ctx.fillRect(0, 0, w, h);
      var m = model(p);
      var ph = phaseOf(m, t);
      var landed = ph.landed;
      var tau = ph.tau;
      var s = state(m, tau);
      var inc = inclineState(m, s);
      var incMode = useIncline(p);

      // 自适应比例：把轨迹最高点、落点与地面都纳入画面
      var padL = 96, padR = 40, padT = 58, padB = 92;
      var availW = w - padL - padR, availH = h - padT - padB;
      var xRight = Math.max(m.xL, m.vx0 * m.T, 1);
      var yTop = Math.max(m.apexY, 1);
      var yBot = Math.min(-m.h0, m.yL) - 1;
      var spanY = Math.max(2, yTop - yBot);
      var scale = Math.min(availW / Math.max(xRight * 1.06, 1), availH / spanY);
      scale = clamp(scale, 6, 90);
      var OX = padL;
      var OY = padT + yTop * scale; // y=0（抛出点）在屏幕上的纵坐标；最高点恰在 padT

      function sx(x) { return OX + x * scale; }
      function sy(y) { return OY - y * scale; }

      bg(ctx, w, h);
      layerAxes(ctx, w, h, OX, OY, scale);
      layerGround(ctx, w, h, m, OX, OY, scale);
      layerTrajectory(ctx, m, tau, OX, OY, scale);
      if (incMode) {
        layerInclineAxes(ctx, w, h, m, OX, OY);
        layerInclineDisplacement(ctx, m, inc, OX, OY, scale);
      } else {
        layerDisplacement(ctx, s, OX, OY, scale);
      }

      // 抛射角 θ 标注（抛出点处，初速度与水平方向夹角）
      var R = 44;
      ctx.save(); ctx.strokeStyle = "rgba(255,209,102,0.75)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(OX, OY, R, -m.th, 0); ctx.stroke(); ctx.restore();
      txt(ctx, "θ = " + fix(p.theta, 0) + "°", OX + (R + 18) * Math.cos(m.th / 2),
        OY - (R + 18) * Math.sin(m.th / 2), COLOR.ball, 12, "left");

      // 物体与速度矢量
      var bx = sx(s.x), by = sy(s.y);
      ball(ctx, bx, by, 8);
      var vRef = Math.max(m.v0, m.vLand, 1);
      var vScale = Math.min(120 / vRef, Math.max(2.2, w * 0.010));
      if (incMode) {
        layerInclineVelocity(ctx, m, s, inc, bx, by, vScale);
        layerInclineAcceleration(ctx, m, inc, 14, 92, vScale * 0.5);
      } else {
        layerVelocity(ctx, s, bx, by, vScale);
      }

      // 落点标记
      if (landed || m.T > 0) {
        var lx = sx(m.xL), ly = sy(m.yL);
        ctx.save(); ctx.strokeStyle = "rgba(255,139,139,0.9)"; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(lx, ly, 6, 0, 2 * PI); ctx.stroke(); ctx.restore();
        txt(ctx, "落点", lx + 10, ly + 12, COLOR.dim, 11, "left");
      }

      // 状态与图例统一放画布左下角：顶部完全留给演示，右上角留给全屏/关闭悬浮按钮
      txt(ctx, "t = " + fix(tau, 2) + " s" + (landed ? "（已落地）" : "") +
        "　θ = " + fix(p.theta, 0) + "°　φ = " + fix(p.phi, 0) + "°　h = " + fix(p.h0, 1) + " m" +
        "　分解：" + (incMode ? "沿斜面/垂直斜面" : "水平/竖直"),
        14, h - 34, COLOR.dim, 12, "left");
      // 图例（放画布底部左侧，避开底部居中的工具栏）
      txt(ctx, incMode
        ? "虚线：完整轨迹　紫：s∥/n⊥分位移　绿橙：v∥/v⊥　青粉：a∥/a⊥　白：合速度"
        : "虚线：完整轨迹　实线：已飞行　紫：分位移　绿/橙：分速度　白：合速度",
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
