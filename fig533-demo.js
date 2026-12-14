(function () {
  "use strict";

  // 必修第二册第五章第3节（书内第12页 / PDF 第17页）图5.3-3
  // 「绘制小球做平抛运动的轨迹」精修动画，覆盖 ch5-replica.js 生成的同名通用 proj 动画。
  // 统一坐标：出口 O=(0,0)，x 向右、y 向下为正；斜槽 + 水平槽一体，球心严格沿槽内运动；
  //   挡板严格水平（两端等高）、左端与水平槽末端竖直对齐（x=0），两立柱支撑并可上下调节，
  //   最高可升到刚好接触水平凹槽（此时球心恰在槽口）；球落到挡板即停，多次记录印迹连成球心平抛轨迹。

  var PI = Math.PI;
  var FONT = '"PingFang SC","Microsoft YaHei",sans-serif';
  var THETA = 32 * PI / 180;   // 斜槽倾角固定
  var MU = 0.05;               // 槽内滚动等效阻力系数
  var LFLAT = 0.35;            // 水平槽物理长度 m（固定）
  var BOARD_K = 0;             // 挡板水平（两端等高），不可调；最高可升到刚好接触水平凹槽

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fix(v, n) { return Number(v).toFixed(n === undefined ? 2 : n); }

  /* ---------- 物理模型：起点 → 末端水平初速 → 球心平抛 → 挡板落点 ---------- */
  function phys(p, tGlobal) {
    var g = p.g;
    var s = p.start;                            // 沿斜面起点到水平段起点的距离 m
    var h = s * Math.sin(THETA);                // 起点相对水平槽的竖直高度
    var E = g * h - MU * g * Math.cos(THETA) * s - MU * g * LFLAT;
    var v0 = E > 0 ? Math.sqrt(2 * E) : 0;      // 末端水平初速（起点越高越大）
    var aSlope = g * (Math.sin(THETA) - MU * Math.cos(THETA));
    var tSlope = aSlope > 0 ? Math.sqrt(2 * s / aSlope) : 1;
    var tFlat = v0 > 0 ? LFLAT / v0 : 1;        // 水平槽通过时间
    var boardY = p.boardH;                      // 水平挡板相对出口下落 m（y 向下为正）；0=刚好接触水平凹槽
    // 挡板严格水平：球心 y=½gτ² 与 y=boardY 的交点 τ=√(2·boardY/g)（boardY=0 时球心从槽口落下即刻接触）
    var tHit = boardY > 0 ? Math.sqrt(2 * boardY / g) : 0;
    var xHit = v0 * tHit, yHit = boardY;
    var T = tSlope + tFlat + tHit;              // 单周期总时长
    var cycle = T + 1.1;                        // 落地后停顿便于观察
    var te = ((tGlobal % cycle) + cycle) % cycle;
    var landed = te >= T;
    var phase, tau = 0, x = 0, y = 0, vx = 0, vy = 0, dx = 0, dy = 0;
    if (te < tSlope) {
      // 斜段：起点 (-LFLAT - s·cosθ, -s·sinθ) → 水平段起点 (-LFLAT, 0)
      phase = "slope";
      var u = te / tSlope;
      x = -LFLAT - s * (1 - u) * Math.cos(THETA);
      y = -s * (1 - u) * Math.sin(THETA);
      vx = Math.sqrt(2 * aSlope * s * u) * Math.cos(THETA);
      vy = Math.sqrt(2 * aSlope * s * u) * Math.sin(THETA);
    } else if (te < tSlope + tFlat) {
      // 水平槽：(-LFLAT, 0) → 出口 (0, 0)
      phase = "flat";
      x = -LFLAT * (1 - (te - tSlope) / tFlat);
      y = 0; vx = v0; vy = 0;
    } else {
      // 平抛：从出口 (0,0) 飞出
      phase = "air";
      tau = Math.min(te - tSlope - tFlat, tHit);
      x = v0 * tau;
      y = 0.5 * g * tau * tau;
      vx = v0; vy = g * tau;
    }
    if (landed) { phase = "hit"; x = xHit; y = yHit; vx = 0; vy = 0; }
    // 相对出口的水平/竖直位移：只有飞出后（air/hit）才计入
    if (phase === "air" || phase === "hit") { dx = x; dy = y; }
    return {
      g: g, s: s, h: h, v0: v0, tSlope: tSlope, tFlat: tFlat, tHit: tHit, T: T, cycle: cycle,
      te: te, landed: landed, phase: phase, x: x, y: y, vx: vx, vy: vy,
      dx: dx, dy: dy, xHit: xHit, yHit: yHit, boardY: boardY,
      R: xHit, vHit: g * tHit
    };
  }

  /* ---------- 绘图辅助 ---------- */
  function line(ctx, x1, y1, x2, y2, color, width, dash) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width || 1.5;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
  }
  function arrow(ctx, x1, y1, x2, y2, color, width, head, label) {
    var a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 3) return;
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width || 2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - (head || 9) * Math.cos(a - 0.42), y2 - (head || 9) * Math.sin(a - 0.42));
    ctx.lineTo(x2 - (head || 9) * Math.cos(a + 0.42), y2 - (head || 9) * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fill();
    if (label) {
      ctx.font = "bold 12px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      var tw = ctx.measureText(label).width;
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect((x1 + x2) / 2 - tw / 2 - 3, (y1 + y2) / 2 - 9, tw + 6, 18);
      ctx.fillStyle = color; ctx.fillText(label, (x1 + x2) / 2, (y1 + y2) / 2);
    }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function tag(ctx, text, x, y, color) {
    ctx.save(); ctx.font = "bold 13px " + FONT; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    var tw = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.fillRect(x - 5, y - 12, tw + 10, 24);
    ctx.fillStyle = color || "#1f6f6a"; ctx.fillText(text, x, y); ctx.restore();
  }
  function ball(ctx, x, y, r) {
    ctx.save();
    ctx.fillStyle = "#37414a"; ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * PI); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.beginPath(); ctx.arc(x - r * 0.32, y - r * 0.34, r * 0.28, 0, 2 * PI); ctx.fill();
    ctx.restore();
  }

  /* ---------- 拆开的分层渲染函数，最后在 draw 中按序组装 ---------- */
  function layerBackboard(ctx, x0, y0, bw, bh) {
    ctx.save();
    ctx.fillStyle = "#fdfdfb"; ctx.fillRect(x0, y0, bw, bh);
    ctx.strokeStyle = "#8a9693"; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, bw, bh);
    ctx.restore();
  }
  function layerBase(ctx, x0, y0, bw, baseH) {
    ctx.save();
    ctx.fillStyle = "#b9c6cf";
    roundRect(ctx, x0 - 12, y0, bw + 24, baseH, 5); ctx.fill();
    ctx.strokeStyle = "#7d8b95"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#c1443a";
    [[x0, y0 + baseH / 2], [x0 + bw, y0 + baseH / 2]].forEach(function (p) {
      ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 2 * PI); ctx.fill();
    });
    ctx.restore();
  }
  function layerChute(ctx, ex, ey, flatPx, sPx, r) {
    // 斜面凹槽 + 平面凹槽一体：斜段起点 → 水平段起点 → 出口 (ex, ey)，球心沿槽中心线在槽内
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    var ax = ex - flatPx - sPx * Math.cos(THETA), ay = ey - sPx * Math.sin(THETA);
    var hx = ex - flatPx;                        // 水平段起点（斜段在此平滑接水平）
    // 槽身（外轮廓）
    ctx.strokeStyle = "#4a5560"; ctx.lineWidth = r * 2.5;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(hx + r * 0.5, ey - r * 0.12);
    ctx.quadraticCurveTo(hx + r * 1.5, ey, hx + r * 2.2, ey);
    ctx.lineTo(ex, ey);                         // 槽在出口 (ex,ey) 结束，与挡板左端竖直对齐
    ctx.stroke();
    // 槽口边线
    ctx.strokeStyle = "#2f3841"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay - r * 1.15);
    ctx.lineTo(hx + r * 0.5, ey - r * 1.27);
    ctx.quadraticCurveTo(hx + r * 1.5, ey - r * 1.15, hx + r * 2.2, ey - r * 1.15);
    ctx.lineTo(ex, ey - r * 1.15); ctx.stroke();
    ctx.restore();
  }
  function layerSupports(ctx, xL, xR, topY, baseY) {
    // 两根立柱：左柱与出口/挡板左端竖直对齐，右柱在挡板右端，间距较大
    ctx.save();
    [xL, xR].forEach(function (x) {
      ctx.fillStyle = "#8c969e"; ctx.fillRect(x - 3.5, topY, 7, baseY - topY);
      ctx.fillStyle = "#6e7981"; ctx.fillRect(x - 3.5, topY, 2.5, baseY - topY);
      ctx.fillStyle = "#7d8b95"; ctx.fillRect(x - 11, baseY - 5, 22, 5);   // 柱脚
    });
    ctx.restore();
  }
  function layerBoard(ctx, xL, xR, yAt, hitX, hitY, r) {
    // 挡板：严格水平（两端等高），左端与水平槽末端竖直对齐，两立柱支撑、可上下调节
    ctx.save();
    ctx.strokeStyle = "#e0a23c"; ctx.lineWidth = r * 1.5; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(xL, yAt);
    ctx.lineTo(xR, yAt);
    ctx.stroke();
    ctx.fillStyle = "#c1443a";
    [xL, xR].forEach(function (x) {
      ctx.beginPath(); ctx.arc(x, yAt, 4, 0, 2 * PI); ctx.fill();
    });
    if (hitX !== null) {
      ctx.strokeStyle = "#c1443a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hitX, hitY, r * 0.9, 0, 2 * PI); ctx.stroke();
    }
    ctx.restore();
  }
  function layerTrajectory(ctx, pts, dashed) {
    if (pts.length < 2) return;
    ctx.save(); ctx.strokeStyle = "rgba(16,127,128,0.75)"; ctx.lineWidth = 2;
    if (dashed) ctx.setLineDash([7, 5]);
    ctx.beginPath(); pts.forEach(function (p, i) { i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
    ctx.stroke(); ctx.restore();
  }
  function layerMarks(ctx, marks, ppm, ex, ey, r) {
    ctx.save();
    marks.forEach(function (m, i) {
      var mx = ex + m.x * ppm, my = ey + m.y * ppm;
      // 记录点的水平/竖直位移坐标虚线（与自动描迹同构，用记录紫色区分）
      line(ctx, ex, ey, mx, ey, "rgba(178,59,124,0.40)", 1.2, [4, 4]);
      line(ctx, mx, ey, mx, my, "rgba(178,59,124,0.40)", 1.2, [4, 4]);
      // 直角拐角小标记
      ctx.strokeStyle = "rgba(178,59,124,0.55)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(mx - 5, ey); ctx.lineTo(mx - 5, ey + 5); ctx.lineTo(mx, ey + 5); ctx.stroke();
      ctx.strokeStyle = "#b23b7c"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mx, my, r * 0.8, 0, 2 * PI); ctx.stroke();
      ctx.fillStyle = "#b23b7c"; ctx.textAlign = "center";
      ctx.font = "bold 11px " + FONT; ctx.fillText("#" + (i + 1), mx, my - r - 5);
      ctx.font = "10px " + FONT;
      ctx.fillText("x" + fix(m.x) + " y" + fix(m.y), mx, my + r + 13);
    });
    ctx.restore();
  }
  function layerAuto(ctx, auto, ppm, ex, ey, r) {
    // 自动描迹：5 个连续相等时间间隔的频闪点 + 每个点到出口轴的水平/竖直位移虚线
    if (!auto || !auto.points.length) return;
    ctx.save();
    auto.points.forEach(function (pt, i) {
      var x = ex + pt.x * ppm, y = ey + pt.y * ppm;
      line(ctx, ex, ey, x, ey, "rgba(26,140,190,0.42)", 1.2, [4, 4]);
      line(ctx, x, ey, x, y, "rgba(47,158,95,0.42)", 1.2, [4, 4]);
      ctx.fillStyle = "#166fa8"; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, 2 * PI); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 10px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(i + 1), x, y);
    });
    ctx.restore();
  }
  function layerDisplacement(ctx, ex, ey, bx, by, dx, dy) {
    // 运动中：从出口到球心的水平位移与竖直位移（直角三角形分解）
    // 标签放在矢量两端空白处，避免与球心/频闪点标注重叠
    ctx.save(); ctx.font = "bold 12px " + FONT; ctx.textBaseline = "middle";
    if (Math.abs(bx - ex) > 3) {
      arrow(ctx, ex, ey, bx, ey, "#1a9c9c", 2.2, 9);
      ctx.fillStyle = "#1a9c9c"; ctx.textAlign = "center";
      ctx.fillText("水平位移 x=" + fix(dx, 2) + "m", (ex + bx) / 2, ey - 11);
    }
    if (Math.abs(by - ey) > 3) {
      arrow(ctx, bx, ey, bx, by, "#2f9e5f", 2.2, 9);
      ctx.fillStyle = "#2f9e5f"; ctx.textAlign = "left";
      ctx.fillText("y=" + fix(dy, 2) + "m", bx + 8, (ey + by) / 2);
    }
    ctx.restore();
  }

  /* ---------- 状态：记录印迹 / 自动描迹（重置不清，恢复清零）---------- */
  var marks = [];
  var auto = null;          // { dt, points:[{t,x,y,dx,dy}] }
  var lastPhys = null;      // 每帧最新物理状态，供按钮读取

  var demo = {
    id: "fig533-track",
    title: "图5.3-3 绘制小球做平抛运动的轨迹（原图复刻 · 动态描迹）",
    icon: "描迹",
    desc: "斜槽 M 末端水平，钢球从斜槽不同高度滚下，从末端水平飞出做平抛。挡板 N 严格水平、由两立柱支撑可上下调节，最高可升到刚好接触水平凹槽；钢球落到挡板上挤压复写纸留下印迹。多次改变起点或挡板高度，用“记录落点”累积印迹，再用平滑曲线连成轨迹。倾角固定，起点越远水平初速越大。",
    replica: true,
    params: [
      { key: "start", label: "斜面起点到水平段距离 s", min: 0.15, max: 0.9, step: 0.01, value: 0.6, unit: "m" },
      { key: "boardH", label: "挡板高度（0=接触水平凹槽，越大越低）", min: 0, max: 1.1, step: 0.01, value: 0.6, unit: "m" },
      { key: "g", label: "重力加速度 g", min: 3, max: 15, step: 0.1, value: 9.8, unit: "m/s²" },
      { key: "ballSize", label: "小球大小", min: 0.7, max: 1.4, step: 0.05, value: 1.0, unit: "×" }
    ],
    actions: [
      { label: "● 记录落点", primary: true, onClick: function () {
        if (!lastPhys) return;
        // 记录挡板上的落点（球挤压复写纸留下的印迹），而非飞行中的瞬时球心位置
        var x = lastPhys.xHit, y = lastPhys.yHit;
        if (!isFinite(x) || !isFinite(y)) return;
        marks.push({ x: x, y: y });
        if (marks.length > 24) marks.shift();
      } },
      { label: "⚡ 自动描迹（5等时）", onClick: function () {
        if (!lastPhys) return;
        var s = lastPhys;
        var dt = s.tHit / 5;                    // 连续 5 个相等时间间隔
        var pts = [], px = 0, py = 0;
        for (var i = 1; i <= 5; i++) {
          var ti = dt * i;
          var xi = s.v0 * ti, yi = 0.5 * s.g * ti * ti;
          pts.push({ t: ti, x: xi, y: yi, dx: xi - px, dy: yi - py });
          px = xi; py = yi;
        }
        auto = { dt: dt, points: pts };   // 自动描迹独立显示，不混入手动记录印迹，避免标注重叠
      } },
      { label: "↺ 恢复（清零记录）", onClick: function () { marks.length = 0; auto = null; } }
    ],
    formula: "起点 h = s·sinθ（θ 固定）　末端水平初速 v₀ = √(2gh)　球心：x = v₀t，y = ½gt²　相等时间 Δt 内水平位移相等、竖直位移比 1:3:5:7:9　挡板交点即停",
    metrics: function (p, t) {
      var s = phys(p, t);
      var out = [
        { label: "起点高度 h = s·sinθ", value: s.h, unit: "m" },
        { label: "水平初速 v₀", value: s.v0, unit: "m/s" },
        { label: "当前水平位移 x", value: s.dx, unit: "m" },
        { label: "当前竖直位移 y", value: s.dy, unit: "m" },
        { label: "水平速度 vₓ", value: s.vx, unit: "m/s" },
        { label: "竖直速度 vᵧ", value: s.vy, unit: "m/s" },
        { label: "落点水平距离 R", value: s.xHit, unit: "m" },
        { label: "落点竖直距离", value: s.yHit, unit: "m" },
        { label: "飞行时间 tₕ", value: s.tHit, unit: "s" },
        { label: "已记录印迹", value: marks.length, unit: "个" }
      ];
      if (auto) {
        out.push({ label: "等时间隔 Δt", value: auto.dt, unit: "s" });
        out.push({ label: "每段水平位移 Δx", value: auto.points[0].dx, unit: "m" });
        out.push({ label: "竖直位移段比", value: 1, unit: ":3:5:7:9" });
      }
      return out;
    },
    onReset: function () { /* 重置不清记录 */ },
    draw: function (ctx, w, h, p, t) {
      var s = phys(p, t);
      lastPhys = s;

      // 背景与标题
      ctx.fillStyle = "#fbfaf6"; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#2e6f68"; ctx.fillRect(0, 0, w, 3);
      ctx.font = "12px " + FONT; ctx.fillStyle = "#2e6f68"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText("原图复刻 · 图5.3-3 绘制小球做平抛运动的轨迹", 14, 18);

      // 布局：出口偏左，挡板向右延伸；右端留说明框
      var ex = w * 0.27, ey = h * 0.20;          // 出口球心（物理原点）
      var boardRightX = w * 0.63;                // 挡板右端 / 右立柱（左端在 ex，与出口竖直对齐）
      var baseY = h * 0.86;
      var r = clamp(h * 0.016, 6, 16) * p.ballSize;
      // ppm 统一缩放：落点不出界、斜槽起点不超出画布左上
      var ppm = Math.min(
        (baseY - ey - r * 2) / Math.max(s.yHit, 0.4),
        (boardRightX - ex - r * 2) / Math.max(s.xHit, 0.4),
        (ey - r * 6) / Math.max(s.h, 0.08),
        (ex - r * 4) / Math.max(LFLAT + s.s * Math.cos(THETA), 0.1)
      );
      var sPx = s.s * ppm, flatPx = LFLAT * ppm;

      // 分层组装：背板 → 底座 → 斜槽 → 支架 → 挡板 → 轨迹 → 自动描迹 → 印迹 → 小球 → 标注
      layerBackboard(ctx, ex - flatPx - sPx * Math.cos(THETA) - r * 2.2, ey - sPx * Math.sin(THETA) - r * 2.4,
        (boardRightX - ex) + flatPx + sPx * Math.cos(THETA) + r * 5,
        (baseY - ey) + sPx * Math.sin(THETA) + r * 4);
      layerBase(ctx, ex - flatPx - sPx * Math.cos(THETA) - r * 2.6, baseY,
        (boardRightX - ex) + flatPx + sPx * Math.cos(THETA) + r * 5.5, h * 0.07);
      layerChute(ctx, ex, ey, flatPx, sPx, r);

      var boardYpx = ey + s.boardY * ppm;        // 挡板左端屏幕 y
      layerSupports(ctx, ex, boardRightX, boardYpx, baseY);
      layerBoard(ctx, ex, boardRightX, boardYpx, s.landed ? ex + s.xHit * ppm : null,
        s.landed ? ey + s.yHit * ppm : null, r);

      // 预测轨迹（虚线，球心）
      var pts = [];
      for (var i = 0; i <= 40; i++) {
        var ti = s.tHit * i / 40;
        pts.push([ex + s.v0 * ti * ppm, ey + 0.5 * s.g * ti * ti * ppm]);
      }
      layerTrajectory(ctx, pts, true);

      layerAuto(ctx, auto, ppm, ex, ey, r);
      layerMarks(ctx, marks, ppm, ex, ey, r);

      // 当前球心位置（沿凹槽或在空中）
      var bx = ex + s.x * ppm, by = ey + s.y * ppm;
      ball(ctx, bx, by, r);
      line(ctx, bx - r * 0.5, by, bx + r * 0.5, by, "rgba(255,255,255,0.8)", 1);
      line(ctx, bx, by - r * 0.5, bx, by + r * 0.5, "rgba(255,255,255,0.8)", 1);

      // 运动中的水平 / 竖直位移（空中或停在板上时）
      if (s.phase === "air" || s.phase === "hit") {
        layerDisplacement(ctx, ex, ey, bx, by, s.dx, s.dy);
      }

      // 速度矢量（空中阶段）
      if (s.phase === "air" && !s.landed) {
        var sc = h * 0.045;
        arrow(ctx, bx, by, bx + s.vx * sc, by, "#1a9c9c", 2.3, 9, "vₓ");
        arrow(ctx, bx, by, bx, by + s.vy * sc, "#2f9e5f", 2.3, 9, "vᵧ");
        arrow(ctx, bx, by, bx + s.vx * sc, by + s.vy * sc, "#d94f96", 2.6, 10, "v");
      }

      // 文字标注
      tag(ctx, "M 斜槽（末端水平）", ex - flatPx - sPx * Math.cos(THETA) - r * 2, ey - sPx * Math.sin(THETA) - r * 2.4, "#2e6f68");
      tag(ctx, "N 水平挡板（可上下调）", ex + r, boardYpx - r * 2.6, "#a86a1f");
      tag(ctx, "钢球（球心为准）", bx + r * 1.6, by - r * 1.6, "#37414a");

      // 说明框（右侧空白，动态高度容纳等时段分析）
      var boxW = Math.min(310, w * 0.34), boxX = w - boxW - 14, boxY = h * 0.20;
      var boxH = auto ? 336 : 168;
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.95)"; ctx.strokeStyle = "rgba(46,111,104,0.35)"; ctx.lineWidth = 1;
      roundRect(ctx, boxX, boxY, boxW, boxH, 9); ctx.fill(); ctx.stroke();
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#2e6f68"; ctx.font = "bold 14px " + FONT;
      ctx.fillText("实验说明（课文步骤2）", boxX + 13, boxY + 20);
      ctx.font = "12px " + FONT; ctx.fillStyle = "#52606d";
      ctx.fillText("① 斜槽 M 末端水平，倾角固定", boxX + 13, boxY + 45);
      ctx.fillText("② 球从某高度滚下，水平飞出", boxX + 13, boxY + 66);
      ctx.fillText("③ 调水平挡板 N 高度，球落板留印", boxX + 13, boxY + 87);
      ctx.fillText("④ 多次记录，平滑连线成轨迹", boxX + 13, boxY + 108);
      ctx.fillText("起点越远 → 水平初速越大", boxX + 13, boxY + 131);
      ctx.fillStyle = "#b23b7c"; ctx.font = "bold 12px " + FONT;
      ctx.fillText("已记录 " + marks.length + " 个印迹", boxX + 13, boxY + 152);
      if (auto) {
        ctx.strokeStyle = "rgba(46,111,104,0.25)"; ctx.beginPath();
        ctx.moveTo(boxX + 10, boxY + 166); ctx.lineTo(boxX + boxW - 10, boxY + 166); ctx.stroke();
        ctx.fillStyle = "#166fa8"; ctx.font = "bold 12px " + FONT;
        ctx.fillText("5 次连续相等时间 Δt=" + fix(auto.dt, 3) + "s", boxX + 13, boxY + 184);
        ctx.font = "11px " + FONT;         ctx.fillStyle = "#1a9c9c";
        ctx.fillText("水平位移每段均为 " + fix(auto.points[0].dx, 2) + "m（匀速）", boxX + 13, boxY + 204);
        ctx.fillStyle = "#2f9e5f";
        ctx.fillText("竖直位移比 1:3:5:7:9（自由落体）", boxX + 13, boxY + 222);
        ctx.fillStyle = "#37414a"; ctx.font = "bold 11px " + FONT;
        ctx.fillText("次数   水平x(m)   竖直y(m)", boxX + 13, boxY + 245);
        ctx.font = "11px " + FONT;
        auto.points.forEach(function (pt, i) {
          ctx.fillText("  " + (i + 1) + "       " + fix(pt.x, 2) + "        " + fix(pt.y, 2),
            boxX + 13, boxY + 263 + i * 17);
        });
      }
      ctx.restore();

      // 图例
      ctx.font = "11px " + FONT; ctx.fillStyle = "#52606d"; ctx.textAlign = "left";
      ctx.fillText("虚线：球心平抛轨迹　红圈：记录印迹　蓝点：5等时频闪　挡板严格水平、最高接触水平槽", 14, h - 12);
    }
  };

  // 覆盖 ch5-replica.js 中的同名通用 proj 动画
  var demos = window.DEMOS || [];
  var map = window.DEMO_MAP || {};
  var idx = -1;
  for (var i = 0; i < demos.length; i++) if (demos[i].id === demo.id) idx = i;
  if (idx >= 0) demos[idx] = demo; else demos.push(demo);
  map[demo.id] = demo;
  window.DEMOS = demos;
  window.DEMO_MAP = map;
})();
