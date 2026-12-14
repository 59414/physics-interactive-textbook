(function () {
  "use strict";

  // 必修第二册第五章第1节第3页（PDF 第9页、书内第4页）原图复刻动画。
  // 静态底图取自 PDF 高清裁图并清理掉印刷虚线与静态钢球，动态层沿原图版面坐标绘制。
  // 轨迹由真实物理方程数值积分得到，参数真实驱动轨迹几何，读数与画面同源。

  var PI = Math.PI;
  var FONT = '"PingFang SC","Microsoft YaHei",sans-serif';
  var IMG = {};
  var BASE = "";
  (function () {
    try {
      var scripts = document.scripts;
      for (var i = 0; i < scripts.length; i++) {
        if (/replica-demos\.js($|\?)/.test(scripts[i].src)) {
          BASE = scripts[i].src.replace(/[^/]*$/, "");
          break;
        }
      }
    } catch (e) { BASE = ""; }
  })();

  function load(key, file) {
    var im = new Image();
    im.src = BASE + "replica-assets/" + file;
    IMG[key] = im;
  }

  load("ball", "fig-5-1-3-ball-clean.png");   // 清理版：无印刷虚线、无静态钢球
  load("dart", "fig-5-1-4-dart.png");

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ease(s) { s = clamp(s, 0, 1); return s * s * (3 - 2 * s); }
  function deg(r) { return r * 180 / PI; }

  function ready(key) {
    var im = IMG[key];
    return !!(im && im.complete && im.naturalWidth > 0);
  }

  function fitImage(ctx, w, h, key, title) {
    ctx.fillStyle = "#fbfaf6";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#2e6f68";
    ctx.fillRect(0, 0, w, 3);
    ctx.font = "12px " + FONT;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#2e6f68";
    ctx.fillText("原图复刻 · " + title, 14, 18);

    var pad = Math.max(18, Math.min(w, h) * 0.045);
    var maxW = w - pad * 2;
    var maxH = h - pad * 2 - 18;
    var im = IMG[key];
    if (!ready(key)) {
      ctx.fillStyle = "#d7ddd8";
      ctx.fillRect((w - maxW) / 2, 18, maxW, maxH);
      ctx.fillStyle = "#64736f";
      ctx.font = "14px " + FONT;
      ctx.textAlign = "center";
      ctx.fillText("正在载入教材插图…", w / 2, 18 + maxH / 2);
      return { x: (w - maxW) / 2, y: 18, w: maxW, h: maxH };
    }
    var scale = Math.min(maxW / im.naturalWidth, maxH / im.naturalHeight);
    var dw = im.naturalWidth * scale;
    var dh = im.naturalHeight * scale;
    var dx = (w - dw) / 2;
    var dy = 18 + (maxH - dh) / 2;
    ctx.drawImage(im, dx, dy, dw, dh);
    ctx.strokeStyle = "rgba(46,111,104,0.18)";
    ctx.lineWidth = 1;
    ctx.strokeRect(dx + 0.5, dy + 0.5, dw - 1, dh - 1);
    return { x: dx, y: dy, w: dw, h: dh };
  }

  function X(b, u) { return b.x + u * b.w; }
  function Y(b, v) { return b.y + v * b.h; }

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
    if (len < 2) return;
    width = width || 2;
    head = head || 9;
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
    ctx.lineTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
    ctx.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
    ctx.closePath();
    ctx.fill();
    if (label) {
      ctx.font = "bold 14px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x1 + (x2 - x1) * 0.56, y1 + (y2 - y1) * 0.56 - 10);
    }
    ctx.restore();
  }

  function dot(ctx, x, y, r, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
    ctx.restore();
  }

  function tag(ctx, text, x, y, color) {
    ctx.save();
    ctx.font = "bold 13px " + FONT;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    var tw = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(255,255,255,0.86)";
    ctx.fillRect(x - 4, y - 11, tw + 8, 22);
    ctx.fillStyle = color || "#c14b3d";
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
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

  function drawPath(ctx, box, points, color, width, dash) {
    if (points.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width || 2;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(X(box, points[0].x), Y(box, points[0].y));
    for (var i = 1; i < points.length; i++) ctx.lineTo(X(box, points[i].x), Y(box, points[i].y));
    ctx.stroke();
    ctx.restore();
  }

  function demoCircle(ctx, box, x, y, r, fill) {
    dot(ctx, X(box, x), Y(box, y), Math.max(4, r * Math.min(box.w, box.h)), fill, "#ffffff");
  }

  // ---------- 图5.1-3 钢球的运动轨迹：斜槽滚下 + 侧向恒力（类平抛）模型 ----------
  // 阶段1：钢球从斜槽顶端由静止滚下，沿槽加速到出口。
  // 阶段2：无磁力沿出口方向匀速直线；有磁力受侧向恒力，轨迹为类抛物线。
  var CHUTE_TOP = { x: 0.30, y: 0.135 };   // 斜槽顶端（原静态球位置）
  var BALL_A = { x: 0.415, y: 0.255 };     // 斜槽出口
  var BALL_MAGNET = { x: 0.42, y: 0.45 };  // 磁铁
  var BALL_SX = 0.10, BALL_SY = 0.10;      // 图宽/图高方向标度
  var BALL_SLOPE = 0.71;                   // 无磁力时主方向斜率
  var BALL_CYCLE = 8;                      // 动画周期（秒）
  var BALL_ROLL_FRAC = 0.22;               // 滚下阶段占比

  function ballTrack(p) {
    var x = BALL_A.x, y = BALL_A.y;
    var vx = p.v0, vy = BALL_SLOPE * p.v0;
    var acc = 4.5 * (p.field / p.mass);
    var dt = 0.02;
    var pts = [{ x: x, y: y, vx: vx, vy: vy, t: 0 }];
    var t = 0;
    for (var i = 0; i < 500; i++) {
      vy += acc * dt;
      x += BALL_SX * vx * dt;
      y += BALL_SY * vy * dt;
      t += dt;
      pts.push({ x: x, y: y, vx: vx, vy: vy, t: t });
      if (x > 0.80 || y > 0.58) break;
    }
    return pts;
  }

  function ballRoll(u) {
    var e = Math.pow(clamp(u, 0, 1), 1.6);  // 沿槽加速下滑
    return {
      x: CHUTE_TOP.x + (BALL_A.x - CHUTE_TOP.x) * e,
      y: CHUTE_TOP.y + (BALL_A.y - CHUTE_TOP.y) * e,
      vx: 1,
      vy: (BALL_A.y - CHUTE_TOP.y) / (BALL_A.x - CHUTE_TOP.x),
      t: 0
    };
  }

  function ballState(p, time) {
    var s = (time % BALL_CYCLE) / BALL_CYCLE;
    if (s < BALL_ROLL_FRAC) {
      return { rolling: true, rollU: s / BALL_ROLL_FRAC, pos: ballRoll(s / BALL_ROLL_FRAC), pts: null, idx: -1 };
    }
    var pts = ballTrack(p);
    var travel = (s - BALL_ROLL_FRAC) / (1 - BALL_ROLL_FRAC);
    var idx = Math.min(pts.length - 1, Math.round(travel * (pts.length - 1)));
    return { rolling: false, rollU: 1, pos: pts[idx], pts: pts, idx: idx };
  }

  var ball = {
    id: "fig513-ball",
    title: "图5.1-3 钢球的运动轨迹（原图复刻）",
    icon: "钢球",
    desc: "钢球先从斜槽上端滚下，再在桌面受侧向磁力偏离直线：调节初速度、磁力与质量，轨迹实时重算。",
    replica: true,
    params: [
      { key: "v0", label: "初速度 v₀", min: 0.4, max: 2, step: 0.1, value: 1.2, unit: "m/s" },
      { key: "field", label: "磁力强弱 F", min: 0, max: 1, step: 0.05, value: 0.65, unit: "相对值" },
      { key: "mass", label: "钢球质量 m", min: 0.5, max: 2, step: 0.1, value: 1, unit: "kg" }
    ],
    formula: "沿槽滚下后：垂直初速度方向受力 x = v₀t，y = ½(F/m)t²　，故偏转量 ∝ F/(m·v₀²)",
    metrics: function (p, t) {
      var st = ballState(p, t);
      if (st.rolling) {
        return [
          { label: "沿槽下滑进度", value: st.rollU, unit: "" },
          { label: "钢球横向位置", value: st.pos.x, unit: "图宽比" },
          { label: "钢球纵向位置", value: st.pos.y, unit: "图高比" },
          { label: "侧向加速度 a", value: 10 * p.field / p.mass, unit: "m/s²" }
        ];
      }
      var pt = st.pos;
      return [
        { label: "钢球横向位置", value: pt.x, unit: "图宽比" },
        { label: "钢球纵向位置", value: pt.y, unit: "图高比" },
        { label: "侧向加速度 a", value: 10 * p.field / p.mass, unit: "m/s²" },
        { label: "飞行时间", value: pt.t, unit: "s" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var box = fitImage(ctx, w, h, "ball", "图5.1-3 钢球的运动轨迹");
      var st = ballState(p, t);
      var pos = st.pos;

      if (!st.rolling) {
        var pts = st.pts, idx = st.idx;
        // 无磁力的直线参考（沿初速度方向延长）
        var straight = [
          { x: BALL_A.x, y: BALL_A.y },
          { x: clamp(BALL_A.x + BALL_SX * p.v0 * 2.6, 0.55, 0.80),
            y: clamp(BALL_A.y + BALL_SY * BALL_SLOPE * p.v0 * 2.6, 0.40, 0.58) }
        ];
        drawPath(ctx, box, straight, "rgba(28,126,126,0.5)", 2.2, [7, 6]);
        drawPath(ctx, box, pts, "rgba(28,126,126,0.95)", 2.8, [7, 6]);
        drawPath(ctx, box, pts.slice(0, idx + 1), "rgba(16,127,128,1)", 3.6, null);

        var tl = Math.hypot(pos.vx * BALL_SX * box.w, pos.vy * BALL_SY * box.h) || 1;
        var vx = pos.vx * BALL_SX * box.w / tl, vy = pos.vy * BALL_SY * box.h / tl;
        var vl = Math.min(box.w, box.h) * 0.16;
        arrow(ctx, X(box, pos.x), Y(box, pos.y), X(box, pos.x) + vx * vl, Y(box, pos.y) + vy * vl, "#107f80", 2.4, 10, "v");

        if (p.field > 0) {
          var fx = (BALL_MAGNET.x - pos.x) * box.w, fy = (BALL_MAGNET.y - pos.y) * box.h;
          var fl = Math.hypot(fx, fy) || 1;
          var flen = Math.min(box.w, box.h) * (0.04 + 0.10 * p.field);
          arrow(ctx, X(box, pos.x), Y(box, pos.y), X(box, pos.x) + fx / fl * flen, Y(box, pos.y) + fy / fl * flen, "#c1443a", 2.2, 9, "F");
        }
        tag(ctx, "离开斜槽后受磁力偏转", X(box, 0.52), Y(box, 0.62), "#107f80");
      } else {
        tag(ctx, "钢球沿斜槽滚下", X(box, 0.44), Y(box, 0.08), "#107f80");
      }

      demoCircle(ctx, box, pos.x, pos.y, 0.018, "#6f7c84");
      ctx.save();
      ctx.strokeStyle = "rgba(240,176,55,0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X(box, pos.x), Y(box, pos.y), Math.max(8, Math.min(box.w, box.h) * 0.028), 0, PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  // ---------- 图5.1-4 飞镖的运动轨迹：真实斜抛 + 空气阻力模型 ----------
  // 从右上抛出，斜向下飞行落到左下花丛（从上往下），轨迹为抛物线；镖头（白色针尖）始终沿速度方向。
  var DART_A = { x: 0.88, y: 0.08 };
  var DART_SX = 0.03, DART_SY = 0.011;
  var DART_G = 30;

  function dartTrack(p) {
    var th = p.theta * PI / 180;
    var vx = -p.v0 * Math.cos(th), vy = p.v0 * Math.sin(th);
    var dragK = p.drag * 0.15;
    var x = DART_A.x, y = DART_A.y;
    var dt = 0.01;
    var pts = [{ x: x, y: y, vx: vx, vy: vy, t: 0 }];
    var t = 0;
    for (var i = 0; i < 500; i++) {
      vx += -dragK * vx * dt;
      vy += DART_G * dt;
      x += DART_SX * vx * dt;
      y += DART_SY * vy * dt;
      t += dt;
      pts.push({ x: x, y: y, vx: vx, vy: vy, t: t });
      if (x < 0.18 || y > 0.80 || t > 4) break;
    }
    return pts;
  }

  function drawDart(ctx, x, y, angle, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.lineTo(-2, -2.4);
    ctx.lineTo(-2, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f3d9e8";
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(-12, -7);
    ctx.lineTo(-22, -9);
    ctx.lineTo(-17, 0);
    ctx.lineTo(-22, 9);
    ctx.lineTo(-12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d94f96";
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(-12, -5);
    ctx.lineTo(-19, -6);
    ctx.lineTo(-15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawGravityPanel(ctx, box, pos) {
    // 左上角空白区半透明分析框（飞镖轨迹从右上到左下，左上无遮挡）
    var pw = clamp(box.w * 0.40, 250, 360);
    var ph = clamp(box.h * 0.44, 210, 310);
    var x0 = box.x + 14;
    var y0 = box.y + 28;
    ctx.save();
    roundRect(ctx, x0, y0, pw, ph, 10);
    ctx.fillStyle = "rgba(255,252,247,0.94)";
    ctx.fill();
    ctx.strokeStyle = "rgba(217,79,150,0.5)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#b23b7a";
    ctx.font = "bold 14px " + FONT;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("重力分析", x0 + 14, y0 + 12);

    var cx = x0 + pw * 0.46, cy = y0 + ph * 0.38;
    var sc = Math.min(pw, ph) * 0.17;
    var vx = pos.vx, vy = pos.vy;
    var vl = Math.hypot(vx, vy) || 1;
    // 速度 v（沿切线，左下方向）
    arrow(ctx, cx, cy, cx + vx / vl * sc * 1.7, cy + vy / vl * sc * 1.7, "#d94f96", 2.6, 10, "v");
    // 重力 mg（竖直向下）
    arrow(ctx, cx, cy, cx, cy + sc * 1.7, "#2f7d46", 2.6, 10, "mg");
    // 虚线分量
    line(ctx, cx + vx / vl * sc * 1.7, cy, cx + vx / vl * sc * 1.7, cy + vy / vl * sc * 1.7, "rgba(120,120,120,0.55)", 1.4, [4, 4]);
    line(ctx, cx, cy + vy / vl * sc * 1.7, cx + vx / vl * sc * 1.7, cy + vy / vl * sc * 1.7, "rgba(120,120,120,0.55)", 1.4, [4, 4]);
    var mag = Math.hypot(vx, vy);
    dot(ctx, cx, cy, 4.5, "#d94f96", "#ffffff");

    ctx.fillStyle = "#4a4a4a";
    ctx.font = "12px " + FONT;
    ctx.fillText("g = 9.8 m/s²（竖直向下）", x0 + 14, y0 + ph - 76);
    ctx.fillText("v = " + mag.toFixed(1) + " m/s　vₓ = " + vx.toFixed(1), x0 + 14, y0 + ph - 58);
    ctx.fillText("vᵧ = " + vy.toFixed(1) + " m/s", x0 + 14, y0 + ph - 40);
    ctx.fillText("vᵧ = vᵧ₀ + gt（重力只改变竖直分量）", x0 + 14, y0 + ph - 22);
    ctx.restore();
  }

  var dart = {
    id: "fig514-dart",
    title: "图5.1-4 飞镖的运动轨迹（原图复刻）",
    icon: "飞镖",
    desc: "从右上向左下复现飞镖斜抛轨迹（从上往下，镖头扎入花丛）：调节初速度、抛射角与空气阻力，轨迹实时重算，并附重力分析图。",
    replica: true,
    params: [
      { key: "v0", label: "抛出速度 v₀", min: 5, max: 20, step: 0.5, value: 12, unit: "m/s" },
      { key: "theta", label: "抛射角 θ", min: 8, max: 45, step: 1, value: 18, unit: "°" },
      { key: "drag", label: "空气阻力", min: 0, max: 0.8, step: 0.05, value: 0.15, unit: "相对值" }
    ],
    formula: "x = x₀ − v₀cosθ·t　　y = y₀ + v₀sinθ·t + ½gt²　　vᵧ = vᵧ₀ + gt",
    metrics: function (p, t) {
      var pts = dartTrack(p);
      var s = (t % 6) / 6;
      var idx = Math.min(pts.length - 1, Math.round(s * (pts.length - 1)));
      var pt = pts[idx];
      var drop = Math.max(0, (pt.y - DART_A.y) / DART_SY);
      return [
        { label: "飞行时间", value: pt.t, unit: "s" },
        { label: "当前速度", value: Math.hypot(pt.vx, pt.vy), unit: "m/s" },
        { label: "下落距离", value: drop, unit: "m" },
        { label: "竖直分速度 vᵧ", value: pt.vy, unit: "m/s" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var box = fitImage(ctx, w, h, "dart", "图5.1-4 飞镖的运动轨迹");
      var pts = dartTrack(p);
      var s = (t % 6) / 6;
      var idx = Math.min(pts.length - 1, Math.round(s * (pts.length - 1)));
      var pos = pts[idx];

      drawPath(ctx, box, pts, "rgba(255,230,245,0.82)", 2.3, [6, 7]);
      for (var j = 0; j < pts.length; j += 8) {
        dot(ctx, X(box, pts[j].x), Y(box, pts[j].y), 2.1, "rgba(255,255,255,0.9)");
      }
      drawPath(ctx, box, pts.slice(0, idx + 1), "rgba(255,255,255,0.95)", 3.2, null);

      var sdx = DART_SX * pos.vx;
      var sdy = DART_SY * pos.vy;
      var angle = Math.atan2(sdy * box.h, sdx * box.w);
      arrow(ctx, X(box, pos.x), Y(box, pos.y),
        X(box, pos.x) + Math.cos(angle) * Math.min(box.w, box.h) * 0.09,
        Y(box, pos.y) + Math.sin(angle) * Math.min(box.w, box.h) * 0.09,
        "rgba(244,209,227,0.95)", 2, 9, "v");
      drawDart(ctx, X(box, pos.x), Y(box, pos.y), angle, clamp(Math.min(box.w, box.h) / 420, 0.55, 1.5));

      drawGravityPanel(ctx, box, pos);
    }
  };

  var replicas = [ball, dart];
  var demos = window.DEMOS || [];
  var map = window.DEMO_MAP || {};
  replicas.forEach(function (d) {
    var idx = -1;
    for (var i = 0; i < demos.length; i++) if (demos[i].id === d.id) idx = i;
    if (idx >= 0) demos[idx] = d; else demos.push(d);
    map[d.id] = d;
  });
  window.DEMOS = demos;
  window.DEMO_MAP = map;
})();
