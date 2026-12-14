(function () {
  "use strict";

  // 必修第二册第五章第3节（书内第11页 / PDF 第16页）图5.3-2
  // 「研究平抛运动的竖直分运动」精修动画，覆盖 ch5-replica.js 生成的同名通用 compare 动画。
  // 教材实验：小锤打击弹性金属片，A 球沿水平方向抛出做平抛运动；
  //   同时 B 球被释放，做自由落体运动。观察两球运动轨迹、比较落地先后。
  // 物理模型：A、B 从同一高度 H 同时开始竖直运动，
  //   y_A = y_B = ½gt²，落地时间 T = √(2H/g) 与水平初速度 v₀ 无关 → 两球始终同高、同时落地。
  //   A 水平 x = v₀t（匀速），水平射程 R = v₀T；打击力度即 v₀。
  // 风格对齐第4页/蜡块精修标准：真实物理 + 参数驱动 + 矢量随动 + 读数同源。

  var PI = Math.PI;
  var FONT = '"PingFang SC","Microsoft YaHei",sans-serif';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fix(v, n) { return Number(v).toFixed(n === undefined ? 2 : n); }

  /* ---------- 物理状态：draw 与 metrics 共用，保证读数与画面同源 ---------- */
  function phys(p, tGlobal) {
    var H = p.height, g = p.g, v0 = p.v0;
    var T = Math.sqrt(2 * H / g);          // 落地时间（只由高度与重力决定）
    var cycle = T + 0.9;                   // 落地后停顿，便于观察"同时落地"
    var te = ((tGlobal % cycle) + cycle) % cycle;
    var tau = Math.min(te, T);             // 有效运动时间
    var landed = te >= T;
    var x = v0 * tau;                      // A 水平位移
    var y = Math.min(0.5 * g * tau * tau, H); // 两球竖直下落距离（完全相同）
    var vxA = v0;
    var vyA = g * tau;
    var vA = Math.hypot(vxA, vyA);
    var vB = g * tau;                       // B 竖直速度
    var R = v0 * T;                         // A 水平射程
    var theta = Math.atan2(vyA, vxA) * 180 / PI;
    return {
      H: H, g: g, v0: v0, T: T, cycle: cycle, te: te, tau: tau, landed: landed,
      x: x, y: y, vxA: vxA, vyA: vyA, vA: vA, vB: vB, R: R,
      theta: theta, frac: y / H
    };
  }

  /* ---------- 绘图辅助 ---------- */
  function line(ctx, x1, y1, x2, y2, color, width, dash) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 1.5;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function arrow(ctx, x1, y1, x2, y2, color, width, head, label) {
    var a = Math.atan2(y2 - y1, x2 - x1);
    var len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 3) return;
    width = width || 2;
    head = head || 10;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(a - 0.42), y2 - head * Math.sin(a - 0.42));
    ctx.lineTo(x2 - head * Math.cos(a + 0.42), y2 - head * Math.sin(a + 0.42));
    ctx.closePath();
    ctx.fill();
    if (label) {
      ctx.font = "bold 14px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var lx = x1 + (x2 - x1) * 0.56;
      var ly = y1 + (y2 - y1) * 0.56;
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      var tw = ctx.measureText(label).width;
      ctx.fillRect(lx - tw / 2 - 3, ly - 9, tw + 6, 18);
      ctx.fillStyle = color;
      ctx.fillText(label, lx, ly);
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function tag(ctx, text, x, y, color) {
    ctx.save();
    ctx.font = "bold 13px " + FONT;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    var tw = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillRect(x - 5, y - 12, tw + 10, 24);
    ctx.fillStyle = color || "#1f6f6a";
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // 小球（带高光与可选标签）；ghost=true 画半透明虚线圆（起点虚影）。
  function ball(ctx, x, y, r, color, label, ghost) {
    ctx.save();
    if (ghost) {
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * PI);
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * PI);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.32, r * 0.3, 0, 2 * PI);
      ctx.fill();
    }
    if (label) {
      ctx.font = "bold 15px " + FONT;
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(label, x, y - r - 6);
    }
    ctx.restore();
  }

  /* ---------- DEMO 定义 ---------- */
  var demo = {
    id: "fig532-vertical",
    title: "图5.3-2 研究平抛运动的竖直分运动（原图复刻 · 动态演示）",
    icon: "平抛",
    desc: "小锤打击弹性金属片，A 球水平抛出做平抛、B 球同时释放做自由落体。两球竖直方向同为 y=½gt²，始终同一高度、同时落地。调节打击力度（A 球水平初速度）、高度与重力：力度只改变水平射程，落地时间 T=√(2H/g) 不变。读数与画面同源。",
    replica: true,
    params: [
      { key: "v0", label: "打击力度（A球水平初速度 v₀）", min: 0.5, max: 4.5, step: 0.1, value: 2.0, unit: "m/s" },
      { key: "height", label: "小球距地面高度 H", min: 0.6, max: 1.8, step: 0.1, value: 1.2, unit: "m" },
      { key: "g", label: "重力加速度 g", min: 3, max: 15, step: 0.1, value: 9.8, unit: "m/s²" },
      { key: "ballSize", label: "小球大小", min: 0.6, max: 1.6, step: 0.1, value: 1.0, unit: "×" }
    ],
    formula: "A：x = v₀t，y = ½gt²（平抛）　B：y = ½gt²（自由落体）　两球竖直同步、同时落地　T = √(2H/g) 与 v₀ 无关　R = v₀T",
    metrics: function (p, t) {
      var s = phys(p, t);
      return [
        { label: "A球水平速度 vₓ", value: s.vxA, unit: "m/s" },
        { label: "A球竖直速度 vᵧ", value: s.vyA, unit: "m/s" },
        { label: "A球合速度 v", value: s.vA, unit: "m/s" },
        { label: "B球下落速度 v_B", value: s.vB, unit: "m/s" },
        { label: "A球水平位移 x", value: s.x, unit: "m" },
        { label: "竖直下落高度 y", value: s.y, unit: "m" },
        { label: "落地时间 T", value: s.T, unit: "s" },
        { label: "A球水平射程 R", value: s.R, unit: "m" },
        { label: "小球高度 H", value: s.H, unit: "m" },
        { label: "重力加速度 g", value: s.g, unit: "m/s²" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var s = phys(p, t);

      // ---- 背景 ----
      ctx.fillStyle = "#fbfaf6";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#2e6f68";
      ctx.fillRect(0, 0, w, 3);
      ctx.font = "12px " + FONT;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#2e6f68";
      ctx.fillText("原图复刻 · 图5.3-2 研究平抛运动的竖直分运动", 14, 18);

      // ---- 几何布局 ----
      var ballR = clamp(h * 0.019, 7, 19) * p.ballSize;
      var xA0 = w * 0.34;                     // A 球释放点（金属片右侧）
      // 原图：两球同高、紧挨在支架台面上，球心间距约 1.5 个球直径（B 左、A 右）。
      var xB0 = xA0 - ballR * 3.0;
      var releaseY = h * 0.21;                // 释放点屏幕 y（下移，给小锤与打击箭头留出空间）
      var groundY = h * 0.84;                 // 地面屏幕 y
      // 每米像素：保证竖直高度装得下，水平射程不出界（极端参数才由水平约束主导缩放）
      var ppm = Math.min((groundY - releaseY) / p.height, (w * 0.93 - xA0) / Math.max(s.R, 0.35));
      var yA = releaseY + s.y * ppm;
      var yB = yA;
      var xA = xA0 + s.x * ppm;
      var xB = xB0;
      var vScale = h * 0.05;                  // 速度矢量每 m/s 像素

      // ---- 地面 ----
      ctx.fillStyle = "rgba(150,166,160,0.16)";
      ctx.fillRect(0, groundY, w, h - groundY);
      line(ctx, w * 0.03, groundY, w * 0.97, groundY, "#9aa8a3", 2.2);
      // 落地接触阴影
      [[xA, "#107f80"], [xB, "#c1443a"]].forEach(function (e) {
        ctx.save();
        ctx.fillStyle = "rgba(40,50,46,0.18)";
        ctx.beginPath();
        ctx.ellipse(e[0], groundY + 3, ballR * 1.1, ballR * 0.28, 0, 0, 2 * PI);
        ctx.fill();
        ctx.restore();
      });

      // ---- 实验装置（严格按课本原图结构）----
      // 原图：B 球左侧一块很短的竖直挡板、右侧弹性金属片，球下方镂空、被两侧卡住；
      //       A 球右侧无挡板、下方有平台；小锤击打金属片顶端使其弯曲，从而弹出 A 球、释放 B 球。
      var deckY = releaseY + ballR * 1.05;              // 球底/平台高度
      var plateX = xB0 + ballR * 1.18;                  // 弹性金属片 x：紧贴 B 球右侧
      var plateTopY = releaseY - ballR * 4.7;           // 金属片顶端（小锤击打处）
      var plateBotY = deckY + ballR * 1.7;              // 金属片底端（固定）
      // 击打相位：每周期前 0.4s 小锤下摆→击中→回摆，金属片随之弯曲→回弹
      var hit = 0;
      if (s.te < 0.4) {
        var hp = s.te / 0.4;
        hit = hp < 0.55 ? hp / 0.55 : (1 - hp) / 0.45;  // 0→1→0
      }
      var bend = ballR * 0.95 * hit;                    // 金属片顶端向左的弯曲量（击打明显）

      // B 球下方镂空：只画左侧短挡板与向左延伸的底座，不画 B 球下方台面
      ctx.fillStyle = "#b07c46";
      ctx.fillRect(xB0 - ballR * 1.45, releaseY - ballR * 0.15, ballR * 0.38, ballR * 1.5);
      ctx.fillRect(xB0 - ballR * 2.4, deckY + ballR * 0.75, ballR * 1.35, ballR * 0.5);
      // A 球平台：仅 A 球下方（右侧无挡板）
      ctx.fillRect(plateX + ballR * 0.25, deckY, (xA0 - plateX) + ballR * 2.2, ballR * 0.55);

      // 弹性金属片：底端固定、顶端受击向左弯的细长竖条
      ctx.save();
      var topX = plateX - bend;
      var midX = plateX - bend * 0.45;
      var w0 = ballR * 0.22;
      ctx.beginPath();
      ctx.moveTo(plateX - w0, plateBotY);
      ctx.quadraticCurveTo(midX - w0, (plateTopY + plateBotY) / 2, topX - w0, plateTopY);
      ctx.lineTo(topX + w0, plateTopY);
      ctx.quadraticCurveTo(midX + w0, (plateTopY + plateBotY) / 2, plateX + w0, plateBotY);
      ctx.closePath();
      ctx.fillStyle = "#8d949d";
      ctx.fill();
      ctx.strokeStyle = "#5e666f";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // 打击方向弧形箭头（示意小锤向下击打金属片顶端）
      ctx.save();
      ctx.strokeStyle = "#2b2b2b";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(plateX - ballR * 4.1, plateTopY - ballR * 3.0);
      ctx.quadraticCurveTo(plateX - ballR * 3.2, plateTopY - ballR * 0.1, plateX - ballR * 1.1, plateTopY + ballR * 0.2);
      ctx.stroke();
      var ax = plateX - ballR * 1.1, ay = plateTopY + ballR * 0.2;
      ctx.fillStyle = "#2b2b2b";
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - ballR * 0.8, ay - ballR * 0.5);
      ctx.lineTo(ax - ballR * 0.6, ay + ballR * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 小锤：木柄 + 灰蓝锤头，每周期下摆击打金属片顶端（hit=1 击中，0 抬起）
      var pivotX = plateX - ballR * 3.0;
      var pivotY = plateTopY - ballR * 1.2;
      var hammerAngle = -0.8 + 0.8 * hit;
      ctx.save();
      ctx.translate(pivotX, pivotY);
      ctx.rotate(hammerAngle);
      ctx.strokeStyle = "#9a6f42";
      ctx.lineWidth = ballR * 0.3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ballR * 2.0, ballR * 0.65);
      ctx.stroke();
      ctx.save();
      ctx.translate(ballR * 2.05, ballR * 0.7);
      ctx.fillStyle = "#9aa6b2";
      roundRect(ctx, -ballR * 0.5, -ballR * 0.6, ballR * 1.3, ballR * 1.2, ballR * 0.25);
      ctx.fill();
      ctx.strokeStyle = "#69747f";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#5b8fb5";
      roundRect(ctx, ballR * 0.22, -ballR * 0.5, ballR * 0.42, ballR * 1.0, ballR * 0.15);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      tag(ctx, "小锤", plateX - ballR * 4.6, plateTopY - ballR * 2.7, "#6b7681");
      tag(ctx, "弹性金属片", plateX + ballR * 1.0, plateTopY + ballR * 1.0, "#a86a1f");

      // ---- 起点虚影（释放位置）----
      ball(ctx, xA0, releaseY, ballR, "rgba(16,127,128,0.5)", null, true);
      ball(ctx, xB0, releaseY, ballR, "rgba(193,68,58,0.5)", null, true);

      // ---- 预测虚线轨迹（整段）+ 已走实线 ----
      var N = Math.round(clamp(s.T * 40, 12, 60));
      var ptsA = [], ptsB = [];
      for (var i = 0; i <= N; i++) {
        var ti = s.T * i / N;
        ptsA.push([xA0 + p.v0 * ti * ppm, releaseY + 0.5 * p.g * ti * ti * ppm]);
        ptsB.push([xB0, releaseY + 0.5 * p.g * ti * ti * ppm]);
      }
      function path(pts, color, width, dash, upto) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        for (var k = 0; k <= upto; k++) {
          if (k === 0) ctx.moveTo(pts[k][0], pts[k][1]);
          else ctx.lineTo(pts[k][0], pts[k][1]);
        }
        ctx.stroke();
        ctx.restore();
      }
      path(ptsA, "rgba(16,127,128,0.42)", 1.8, [6, 6], N);   // A 预测轨迹
      path(ptsB, "rgba(193,68,58,0.42)", 1.8, [6, 6], N);     // B 预测轨迹
      var idx = Math.round(s.T > 0 ? (s.tau / s.T) * N : 0);
      path(ptsA, "#107f80", 3, null, idx);                     // A 已走
      path(ptsB, "#c1443a", 3, null, idx);                     // B 已走

      // ---- 同一高度连线（强调竖直同步）----
      line(ctx, xB + ballR * 1.1, yB, xA - ballR * 1.1, yA, "rgba(110,120,116,0.55)", 1.4, [5, 5]);
      ctx.font = "11px " + FONT;
      ctx.fillStyle = "#6b7873";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("同一高度 y=" + fix(s.y) + "m", (xB + xA) / 2, deckY + ballR * 1.2);

      // ---- 速度矢量（A：vx / vy / v；B：vB）----
      if (!s.landed) {
        var vxPx = s.vxA * vScale, vyPx = s.vyA * vScale;
        // 统一缩放：保持各分量比例（合速度方向真实），同时限制在画布内，避免极端参数出界。
        var maxVec = Math.min(h * 0.22, w * 0.26);
        var vLen = Math.hypot(vxPx, vyPx);
        var roomX = w - 30 - xA, roomY = h - 40 - yA;
        var k = 1;
        if (vLen > maxVec) k = Math.min(k, maxVec / vLen);
        if (vxPx > roomX) k = Math.min(k, roomX / vxPx);
        if (vyPx > roomY) k = Math.min(k, roomY / vyPx);
        vxPx *= k; vyPx *= k;
        var vBPx = s.vB * vScale * k;
        if (vxPx > 8) arrow(ctx, xA, yA, xA + vxPx, yA, "#1a9c9c", 2.4, 9, "vₓ");
        if (vyPx > 8) arrow(ctx, xA, yA, xA, yA + vyPx, "#2f9e5f", 2.4, 9, "vᵧ");
        arrow(ctx, xA, yA, xA + vxPx, yA + vyPx, "#d94f96", 2.8, 11, "v");
        if (vBPx > 8) arrow(ctx, xB, yB, xB, yB + Math.min(vBPx, h - 40 - yB), "#2f9e5f", 2.2, 8, "v_B");
      }

      // ---- 两球当前位置 ----
      ball(ctx, xA, yA, ballR, "#107f80", "A");
      ball(ctx, xB, yB, ballR, "#c1443a", "B");

      // ---- 落地提示 ----
      if (s.landed) {
        ctx.save();
        ctx.font = "bold 15px " + FONT;
        ctx.textAlign = "center";
        ctx.fillStyle = "#b23b7c";
        ctx.fillText("两球同时落地！", (xA + xB) / 2, groundY - ballR * 2.6);
        ctx.restore();
      }

      // ---- 实验结论说明框 ----
      var boxW = Math.min(300, w * 0.34), boxX = w - boxW - 16, boxY = h * 0.20;
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.94)";
      ctx.strokeStyle = "rgba(46,111,104,0.35)";
      ctx.lineWidth = 1;
      roundRect(ctx, boxX, boxY, boxW, 150, 9);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#2e6f68";
      ctx.font = "bold 14px " + FONT;
      ctx.fillText("实验结论", boxX + 14, boxY + 20);
      ctx.font = "12.5px " + FONT;
      ctx.fillStyle = "#52606d";
      ctx.fillText("竖直分运动：y = ½gt²（自由落体）", boxX + 14, boxY + 45);
      ctx.fillText("落地时间 T = √(2H/g) = " + fix(s.T) + " s", boxX + 14, boxY + 68);
      ctx.fillText("与打击力度 v₀ 无关", boxX + 14, boxY + 90);
      ctx.fillText("A 水平射程 R = v₀T = " + fix(s.R) + " m", boxX + 14, boxY + 112);
      ctx.fillStyle = "#b23b7c";
      ctx.font = "bold 12px " + FONT;
      ctx.fillText("→ 力度越大射程越远，落地仍同时", boxX + 14, boxY + 134);
      ctx.restore();

      // ---- 图例 ----
      var ly = h * 0.965, lx = w * 0.04;
      var legend = [
        ["#1a9c9c", "水平速度 vₓ"],
        ["#2f9e5f", "竖直速度 vᵧ / v_B"],
        ["#d94f96", "合速度 v"],
        ["#107f80", "运动轨迹（虚线）"]
      ];
      legend.forEach(function (g, i) {
        var gx = lx + (i % 2) * Math.min(230, w * 0.42);
        var gy = ly - (i >= 2 ? 18 : 0);
        line(ctx, gx, gy, gx + 20, gy, g[0], 3, i === 3 ? [6, 5] : null);
        ctx.font = "11px " + FONT;
        ctx.fillStyle = "#52606d";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(g[1], gx + 26, gy);
      });
    }
  };

  // 覆盖 ch5-replica.js 中生成的同名通用 compare 动画（本脚本在其之后加载）。
  var demos = window.DEMOS || [];
  var map = window.DEMO_MAP || {};
  var idx = -1;
  for (var i = 0; i < demos.length; i++) if (demos[i].id === demo.id) idx = i;
  if (idx >= 0) demos[idx] = demo; else demos.push(demo);
  map[demo.id] = demo;
  window.DEMOS = demos;
  window.DEMO_MAP = map;
})();
