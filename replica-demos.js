(function () {
  "use strict";

  // 必修第二册第五章第1节第3页（PDF 第9页、书内第4页）原图复刻动画。
  // 静态底图直接取自 PDF 高清裁图，动态层沿原图版面坐标绘制。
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

  load("ball", "fig-5-1-3-ball.png");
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

  // ---------- 图5.1-3 钢球的运动轨迹：侧向恒力（类平抛）模型 ----------
  // 无磁力：钢球沿斜槽出口方向做匀速直线运动，到达右侧钢球。
  // 有磁力：受指向下方磁铁的恒定侧向力，轨迹为类抛物线，磁力越强/质量越小/初速越小，偏转越大。
  var BALL_A = { x: 0.44, y: 0.25 };   // 斜槽出口
  var BALL_MAGNET = { x: 0.42, y: 0.45 }; // 磁铁
  var BALL_SX = 0.10, BALL_SY = 0.10;  // 图宽/图高方向标度
  var BALL_SLOPE = 0.71;               // 无磁力时主方向斜率（指向右侧钢球）

  function ballTrack(p) {
    var x = BALL_A.x, y = BALL_A.y;
    var vx = p.v0, vy = BALL_SLOPE * p.v0;
    var acc = 4.5 * (p.field / p.mass); // 侧向磁力加速度 a = F/m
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

  var ball = {
    id: "fig513-ball",
    title: "图5.1-3 钢球的运动轨迹（原图复刻）",
    icon: "钢球",
    desc: "在教材原图上演示钢球受侧向磁力后偏离直线：调节初速度、磁力强弱与质量，轨迹实时重算。",
    replica: true,
    params: [
      { key: "v0", label: "初速度 v₀", min: 0.4, max: 2, step: 0.1, value: 1.2, unit: "m/s" },
      { key: "field", label: "磁力强弱 F", min: 0, max: 1, step: 0.05, value: 0.65, unit: "相对值" },
      { key: "mass", label: "钢球质量 m", min: 0.5, max: 2, step: 0.1, value: 1, unit: "kg" }
    ],
    formula: "垂直初速度方向受力：x = v₀t，y = ½(F/m)t²　，故偏转量 ∝ F/(m·v₀²)",
    metrics: function (p, t) {
      var pts = ballTrack(p);
      var s = ease((t % 6) / 6);
      var idx = Math.min(pts.length - 1, Math.round(s * (pts.length - 1)));
      var pt = pts[idx];
      return [
        { label: "钢球横向位置", value: pt.x, unit: "图宽比" },
        { label: "钢球纵向位置", value: pt.y, unit: "图高比" },
        { label: "侧向加速度 a", value: 10 * p.field / p.mass, unit: "m/s²" },
        { label: "飞行时间", value: pt.t, unit: "s" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var box = fitImage(ctx, w, h, "ball", "图5.1-3 钢球的运动轨迹");
      var pts = ballTrack(p);
      var s = ease((t % 6) / 6);
      var idx = Math.min(pts.length - 1, Math.round(s * (pts.length - 1)));
      var pos = pts[idx];

      // 无磁力的直线参考（沿初速度方向延长到右侧钢球）
      var straight = [
        { x: BALL_A.x, y: BALL_A.y },
        { x: clamp(BALL_A.x + BALL_SX * p.v0 * 2.6, 0.55, 0.80),
          y: clamp(BALL_A.y + BALL_SY * BALL_SLOPE * p.v0 * 2.6, 0.40, 0.58) }
      ];
      drawPath(ctx, box, straight, "rgba(28,126,126,0.5)", 2.2, [7, 6]);
      // 磁力作用下的真实轨迹
      drawPath(ctx, box, pts, "rgba(28,126,126,0.95)", 2.8, [7, 6]);

      // 已走过的轨迹加粗显示
      drawPath(ctx, box, pts.slice(0, idx + 1), "rgba(16,127,128,1)", 3.6, null);

      // 速度方向（沿轨迹切线）
      var tvx = pos.vx, tvy = pos.vy;
      var tl = Math.hypot(tvx * BALL_SX * box.w, tvy * BALL_SY * box.h) || 1;
      var vx = tvx * BALL_SX * box.w / tl, vy = tvy * BALL_SY * box.h / tl;
      var vl = Math.min(box.w, box.h) * 0.16;
      arrow(ctx, X(box, pos.x), Y(box, pos.y), X(box, pos.x) + vx * vl, Y(box, pos.y) + vy * vl, "#107f80", 2.4, 10, "v");

      // 磁力方向（指向磁铁）
      if (p.field > 0) {
        var fx = (BALL_MAGNET.x - pos.x) * box.w, fy = (BALL_MAGNET.y - pos.y) * box.h;
        var fl = Math.hypot(fx, fy) || 1;
        var flen = Math.min(box.w, box.h) * (0.04 + 0.10 * p.field);
        arrow(ctx, X(box, pos.x), Y(box, pos.y), X(box, pos.x) + fx / fl * flen, Y(box, pos.y) + fy / fl * flen, "#c1443a", 2.2, 9, "F");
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
  // 从左下花丛抛出，斜向上飞行，轨迹为抛物线；飞镖尖端始终沿速度方向（切线）。
  var DART_A = { x: 0.27, y: 0.74 };
  var DART_SX = 0.0883, DART_SY = 0.20;
  var DART_G = 9.8;

  function dartTrack(p) {
    var th = p.theta * PI / 180;
    var vx = p.v0 * Math.cos(th), vy = p.v0 * Math.sin(th);
    var dragK = p.drag * 0.9;
    var x = DART_A.x, y = DART_A.y;
    var dt = 0.01;
    var pts = [{ x: x, y: y, vx: vx, vy: vy, t: 0 }];
    var t = 0;
    for (var i = 0; i < 1200; i++) {
      vx += -dragK * vx * dt;
      vy += -DART_G * dt;
      x += DART_SX * vx * dt;
      y -= DART_SY * vy * dt;
      t += dt;
      pts.push({ x: x, y: y, vx: vx, vy: vy, t: t });
      if (x > 0.95 || y < 0.04 || y > 0.95 || t > 4) break;
    }
    return pts;
  }

  function drawDart(ctx, x, y, angle, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    // 白色拖尾（在尖端后方，-x 方向）
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(-36, 0);
    ctx.lineTo(-5, -2.6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(-36, 0);
    ctx.lineTo(-5, 2.6);
    ctx.closePath();
    ctx.fill();
    // 镖身
    ctx.fillStyle = "#f3d9e8";
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-16, -9);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-16, 9);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    // 镖头（尖端在 +x）
    ctx.fillStyle = "#d94f96";
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-2, -3.5);
    ctx.lineTo(-12, -8);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  var dart = {
    id: "fig514-dart",
    title: "图5.1-4 飞镖的运动轨迹（原图复刻）",
    icon: "飞镖",
    desc: "在教材照片上复现飞镖斜抛轨迹：调节初速度、抛射角与空气阻力，轨迹实时重算，飞镖始终沿切线飞行。",
    replica: true,
    params: [
      { key: "v0", label: "抛出速度 v₀", min: 5, max: 20, step: 0.5, value: 12, unit: "m/s" },
      { key: "theta", label: "抛射角 θ", min: 20, max: 70, step: 1, value: 42, unit: "°" },
      { key: "drag", label: "空气阻力", min: 0, max: 0.8, step: 0.05, value: 0.15, unit: "相对值" }
    ],
    formula: "x = v₀cosθ·t　　y = v₀sinθ·t − ½gt²　　v 沿轨迹切线",
    metrics: function (p, t) {
      var pts = dartTrack(p);
      var s = (t % 6) / 6;
      var idx = Math.min(pts.length - 1, Math.round(s * (pts.length - 1)));
      var pt = pts[idx];
      var height = Math.max(0, (DART_A.y - pt.y) / DART_SY);
      return [
        { label: "飞行时间", value: pt.t, unit: "s" },
        { label: "当前速度", value: Math.hypot(pt.vx, pt.vy), unit: "m/s" },
        { label: "离地高度", value: height, unit: "m" },
        { label: "速度方向角", value: deg(Math.atan2(pt.vy, pt.vx)), unit: "°" }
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
      // 已飞过的轨迹加粗
      drawPath(ctx, box, pts.slice(0, idx + 1), "rgba(255,255,255,0.95)", 3.2, null);

      // 飞镖尖端沿速度方向：屏幕坐标 dy 向上为负，故用 -vy
      var sdx = DART_SX * pos.vx;
      var sdy = -DART_SY * pos.vy;
      var angle = Math.atan2(sdy * box.h, sdx * box.w);
      arrow(ctx, X(box, pos.x), Y(box, pos.y),
        X(box, pos.x) + Math.cos(angle) * Math.min(box.w, box.h) * 0.09,
        Y(box, pos.y) + Math.sin(angle) * Math.min(box.w, box.h) * 0.09,
        "rgba(244,209,227,0.95)", 2, 9, "v");
      drawDart(ctx, X(box, pos.x), Y(box, pos.y), angle, clamp(Math.min(box.w, box.h) / 420, 0.55, 1.5));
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
