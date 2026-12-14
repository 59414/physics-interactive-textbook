(function () {
  "use strict";

  // 必修第二册第五章第1节第2—4页原图复刻动画。
  // 静态底图直接取自 PDF 高清裁图，动态层沿原图版面坐标绘制。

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

  load("tangent", "fig-5-1-2-tangent.png");
  load("ball", "fig-5-1-3-ball.png");
  load("dart", "fig-5-1-4-dart.png");
  load("diver", "fig-5-1-5-diver.png");
  load("river", "fig-5-1-6-river.png");
  load("force", "fig-5-1-7-force.png");

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, s) { return a + (b - a) * s; }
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
      ctx.fillRect((w - maxW) / 2, 18 + (maxH - maxH) / 2, maxW, maxH);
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

  function bez2(a, b, c, s) {
    return {
      x: (1 - s) * (1 - s) * a.x + 2 * (1 - s) * s * b.x + s * s * c.x,
      y: (1 - s) * (1 - s) * a.y + 2 * (1 - s) * s * b.y + s * s * c.y
    };
  }

  function bez2tan(a, b, c, s) {
    return {
      x: 2 * (1 - s) * (b.x - a.x) + 2 * s * (c.x - b.x),
      y: 2 * (1 - s) * (b.y - a.y) + 2 * s * (c.y - b.y)
    };
  }

  function bez3(a, b, c, d, s) {
    var q = 1 - s;
    return {
      x: q * q * q * a.x + 3 * q * q * s * b.x + 3 * q * s * s * c.x + s * s * s * d.x,
      y: q * q * q * a.y + 3 * q * q * s * b.y + 3 * q * s * s * c.y + s * s * s * d.y
    };
  }

  function bez3tan(a, b, c, d, s) {
    var q = 1 - s;
    return {
      x: 3 * q * q * (b.x - a.x) + 6 * q * s * (c.x - b.x) + 3 * s * s * (d.x - c.x),
      y: 3 * q * q * (b.y - a.y) + 6 * q * s * (c.y - b.y) + 3 * s * s * (d.y - c.y)
    };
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

  /* ---------- 图5.1-2 曲线的切线 ---------- */
  var tangent = {
    id: "fig512-tangent",
    title: "图5.1-2 曲线的切线（原图复刻）",
    icon: "切线",
    desc: "在教材原图上动态演示 B 点沿曲线逼近 A 点，割线逐渐趋近切线；速度方向始终沿轨迹切线。",
    replica: true,
    params: [
      { key: "start", label: "B 起始位置", min: 0.55, max: 0.95, step: 0.05, value: 0.82, unit: "曲线参数" },
      { key: "gap", label: "B 最近距离", min: 0.01, max: 0.16, step: 0.01, value: 0.02, unit: "曲线参数" },
      { key: "curve", label: "曲线弯曲程度", min: 0.6, max: 1.4, step: 0.1, value: 1.0, unit: "倍" }
    ],
    formula: "B → A 时，割线 AB → A 点切线；瞬时速度 v 沿切线方向",
    metrics: function (p, t) {
      var a = { x: 0.232, y: 0.553 };
      var b1 = { x: 0.55, y: 0.55 - 0.35 * p.curve };
      var b2 = { x: 0.86, y: 0.52 };
      var phase = (t % 6) / 6;
      var bt = lerp(p.start, p.gap, ease(phase));
      var b = bez2(a, b1, b2, bt);
      var dvA = bez2tan(a, b1, b2, 0);
      var sec = deg(Math.atan2((b.y - a.y) * 1.55, b.x - a.x));
      var tan = deg(Math.atan2(dvA.y * 1.55, dvA.x));
      var diff = Math.abs(((tan - sec + 540) % 360) - 180);
      return [
        { label: "B 点曲线参数", value: bt, unit: "" },
        { label: "割线与切线夹角", value: diff, unit: "°" },
        { label: "A、B 参数间距", value: bt - p.gap, unit: "" },
        { label: "A 点速度方向", value: tan, unit: "°" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var box = fitImage(ctx, w, h, "tangent", "图5.1-2 曲线的切线");
      var a = { x: 0.232, y: 0.553 };
      var c1 = { x: 0.55, y: 0.55 - 0.35 * p.curve };
      var c2 = { x: 0.86, y: 0.52 };
      var phase = (t % 6) / 6;
      var bt = lerp(p.start, p.gap, ease(phase));
      var b = bez2(a, c1, c2, bt);
      var dvA = bez2tan(a, c1, c2, 0);

      for (var i = 1; i <= 4; i++) {
        var q = lerp(bt, p.start, i / 5);
        var pj = bez2(a, c1, c2, q);
        line(ctx, X(box, a.x), Y(box, a.y), X(box, pj.x), Y(box, pj.y), "rgba(193,75,61,0.45)", 1.2, [5, 5]);
      }

      line(ctx, X(box, a.x), Y(box, a.y), X(box, b.x), Y(box, b.y), "#e07a3f", 2.2);
      var tl = Math.hypot(dvA.x * box.w, dvA.y * box.h) || 1;
      var tx = dvA.x * box.w / tl;
      var ty = dvA.y * box.h / tl;
      var len = Math.min(box.w, box.h) * 0.24;
      arrow(ctx, X(box, a.x) - tx * len * 0.32, Y(box, a.y) - ty * len * 0.32,
        X(box, a.x) + tx * len * 0.68, Y(box, a.y) + ty * len * 0.68, "#c1443a", 2.6, 11, "切线");
      arrow(ctx, X(box, a.x), Y(box, a.y), X(box, a.x) + tx * len * 0.7, Y(box, a.y) + ty * len * 0.7, "#1668a8", 2.2, 10, "v");
      dot(ctx, X(box, b.x), Y(box, b.y), 7, "#e07a3f", "#ffffff");
      tag(ctx, "B", X(box, b.x) + 9, Y(box, b.y) - 12, "#e07a3f");
      tag(ctx, "B → A", X(box, a.x) + 14, Y(box, a.y) + 28, "#c1443a");
    }
  };

  /* ---------- 图5.1-3 钢球的运动轨迹 ---------- */
  var ball = {
    id: "fig513-ball",
    title: "图5.1-3 钢球的运动轨迹（原图复刻）",
    icon: "钢球",
    desc: "在教材原图上演示钢球受侧向磁力后偏离直线的过程；可调节初速度、磁力强弱与钢球质量。",
    replica: true,
    params: [
      { key: "v0", label: "初速度 v₀", min: 0.4, max: 2, step: 0.1, value: 1.2, unit: "m/s" },
      { key: "field", label: "磁力强弱", min: 0, max: 1, step: 0.05, value: 0.65, unit: "相对值" },
      { key: "mass", label: "钢球质量 m", min: 0.5, max: 2, step: 0.1, value: 1, unit: "kg" }
    ],
    formula: "F ⊥ v 时只改变速度方向；a = F/m，轨迹向合力一侧弯曲",
    metrics: function (p, t) {
      var period = 6 / p.v0;
      var s = ease((t % period) / period);
      var def = clamp(0.12 + 0.28 * p.field / p.mass, 0.06, 0.5);
      var a = { x: 0.425, y: 0.238 }, b = { x: 0.56, y: 0.26 }, c = { x: 0.46, y: 0.3 + def }, d = { x: 0.752, y: 0.47 };
      var pos = bez3(a, b, c, d, s);
      var tv = bez3tan(a, b, c, d, s);
      return [
        { label: "钢球横向位置", value: pos.x, unit: "图宽比" },
        { label: "钢球纵向位置", value: pos.y, unit: "图高比" },
        { label: "速度方向", value: deg(Math.atan2(tv.y * 1.5, tv.x)), unit: "°" },
        { label: "磁力 F", value: 10 * p.field / p.mass, unit: "N" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var box = fitImage(ctx, w, h, "ball", "图5.1-3 钢球的运动轨迹");
      var period = 6 / p.v0;
      var s = ease((t % period) / period);
      var def = clamp(0.12 + 0.28 * p.field / p.mass, 0.06, 0.5);
      var a = { x: 0.425, y: 0.238 }, b = { x: 0.56, y: 0.26 }, c = { x: 0.46, y: 0.3 + def }, d = { x: 0.752, y: 0.47 };
      var magnet = { x: 0.405, y: 0.425 };
      var path = [];
      for (var i = 0; i <= 40; i++) path.push(bez3(a, b, c, d, i / 40));
      drawPath(ctx, box, path, "rgba(28,126,126,0.85)", 2.6, [7, 6]);
      line(ctx, X(box, a.x), Y(box, a.y), X(box, d.x), Y(box, d.y), "rgba(90,100,100,0.45)", 1.4, [5, 6]);

      var pos = bez3(a, b, c, d, s);
      var tv = bez3tan(a, b, c, d, s);
      var tl = Math.hypot(tv.x * box.w, tv.y * box.h) || 1;
      var vx = tv.x * box.w / tl, vy = tv.y * box.h / tl;
      var vl = Math.min(box.w, box.h) * 0.16;
      arrow(ctx, X(box, pos.x), Y(box, pos.y), X(box, pos.x) + vx * vl, Y(box, pos.y) + vy * vl, "#107f80", 2.4, 10, "v");

      var fx = (magnet.x - pos.x) * box.w, fy = (magnet.y - pos.y) * box.h;
      var fl = Math.hypot(fx, fy) || 1;
      var flen = Math.min(box.w, box.h) * (0.04 + 0.09 * p.field);
      arrow(ctx, X(box, pos.x), Y(box, pos.y), X(box, pos.x) + fx / fl * flen, Y(box, pos.y) + fy / fl * flen, "#c1443a", 2.2, 9, "F");
      demoCircle(ctx, box, pos.x, pos.y, 0.018, "#6f7c84");
      ctx.save();
      ctx.strokeStyle = "rgba(240,176,55,0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X(box, pos.x), Y(box, pos.y), Math.max(8, Math.min(box.w, box.h) * 0.028), 0, PI * 2);
      ctx.stroke();
      ctx.restore();
      tag(ctx, "F ⊥ v → 改变方向", X(box, 0.54), Y(box, 0.18), "#c1443a");
    }
  };

  /* ---------- 图5.1-4 飞镖的运动轨迹 ---------- */
  function drawDart(ctx, x, y, angle, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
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
    desc: "在教材照片上复现飞镖抛出后的曲线轨迹，观察飞镖指向与轨迹切线的关系。",
    replica: true,
    params: [
      { key: "v0", label: "抛出速度 v₀", min: 5, max: 20, step: 0.5, value: 12, unit: "m/s" },
      { key: "theta", label: "抛射角 θ", min: 20, max: 70, step: 1, value: 42, unit: "°" },
      { key: "drag", label: "空气阻力", min: 0, max: 0.8, step: 0.05, value: 0.15, unit: "相对值" }
    ],
    formula: "x = v₀cosθ·t　　y = v₀sinθ·t − ½gt²　　v 沿轨迹切线",
    metrics: function (p, t) {
      var tau = (t % 6) / 6 * 3;
      var th = p.theta * PI / 180;
      var vx = p.v0 * Math.cos(th) * (1 - p.drag * tau / 6);
      var vy = p.v0 * Math.sin(th) - 9.8 * tau;
      var height = Math.max(0, p.v0 * Math.sin(th) * tau - 4.9 * tau * tau);
      return [
        { label: "飞行时间", value: tau, unit: "s" },
        { label: "当前速度", value: Math.hypot(vx, vy), unit: "m/s" },
        { label: "离地高度", value: height, unit: "m" },
        { label: "速度方向角", value: deg(Math.atan2(-vy, vx)), unit: "°" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var box = fitImage(ctx, w, h, "dart", "图5.1-4 飞镖的运动轨迹");
      var th = p.theta * PI / 180;
      var lift = clamp(0.55 * Math.sin(th) * p.v0 / 15, 0.12, 0.62);
      var endX = clamp(0.3 + 0.032 * p.v0 * (1 - 0.35 * p.drag), 0.48, 0.86);
      var endY = clamp(0.72 - lift, 0.08, 0.55);
      var a = { x: 0.28, y: 0.72 };
      var b = { x: 0.3 + 0.13 * (1 - 0.3 * p.drag), y: 0.7 - 0.58 * Math.sin(th) };
      var c = { x: endX - 0.09, y: endY - 0.02 };
      var d = { x: endX, y: endY };
      var path = [];
      for (var i = 0; i <= 36; i++) path.push(bez3(a, b, c, d, i / 36));
      drawPath(ctx, box, path, "rgba(255,230,245,0.78)", 2.2, [6, 7]);
      for (var j = 0; j < path.length; j += 5) {
        dot(ctx, X(box, path[j].x), Y(box, path[j].y), 2.2, "rgba(255,255,255,0.9)");
      }
      var s = (t % 6) / 6;
      var pos = bez3(a, b, c, d, s);
      var tv = bez3tan(a, b, c, d, s);
      var angle = Math.atan2(tv.y * box.h, tv.x * box.w);
      arrow(ctx, X(box, pos.x), Y(box, pos.y),
        X(box, pos.x) + Math.cos(angle) * Math.min(box.w, box.h) * 0.09,
        Y(box, pos.y) + Math.sin(angle) * Math.min(box.w, box.h) * 0.09,
        "#f4d1e3", 2, 9, "v");
      drawDart(ctx, X(box, pos.x), Y(box, pos.y), angle, clamp(Math.min(box.w, box.h) / 420, 0.55, 1.5));
      tag(ctx, "飞镖指向 ≈ 速度方向", X(box, 0.11), Y(box, 0.09), "#d94f96");
    }
  };

  function diverPos(s, h) {
    var lift = (h - 1.5) * 0.025;
    var a = { x: 0.70, y: 0.27 - lift };
    var b = { x: 0.48, y: 0.08 - lift };
    var c = { x: 0.22, y: 0.08 };
    var d = { x: 0.25, y: 0.30 };
    var e = { x: 0.30, y: 0.50 };
    var f = { x: 0.42, y: 0.42 };
    var g = { x: 0.30, y: 0.52 };
    var k = { x: 0.25, y: 0.62 };
    var m = { x: 0.30, y: 0.73 };
    var n = { x: 0.30, y: 0.80 + lift * 0.5 };
    if (s < 0.38) return { p: bez3(a, b, c, d, s / 0.38), t: bez3tan(a, b, c, d, s / 0.38) };
    if (s < 0.67) return { p: bez3(d, e, f, g, (s - 0.38) / 0.29), t: bez3tan(d, e, f, g, (s - 0.38) / 0.29) };
    return { p: bez3(g, k, m, n, (s - 0.67) / 0.33), t: bez3tan(g, k, m, n, (s - 0.67) / 0.33) };
  }

  var diver = {
    id: "fig515-diver",
    title: "图5.1-5 跳水运动轨迹（原图复刻）",
    icon: "跳水",
    desc: "沿教材虚线轨迹演示跳水运动员的位置、速度方向与翻转姿态；可调节入水速度、翻转圈数与跳台高度。",
    replica: true,
    params: [
      { key: "v", label: "入水速度 v", min: 1, max: 8, step: 0.2, value: 4, unit: "m/s" },
      { key: "spin", label: "翻转圈数", min: 0.5, max: 3, step: 0.1, value: 1.5, unit: "圈" },
      { key: "h", label: "跳台高度", min: 0.5, max: 3, step: 0.1, value: 1.5, unit: "m" }
    ],
    formula: "曲线运动中，物体在某点的速度方向沿该点轨迹的切线方向",
    metrics: function (p, t) {
      var s = (t % (6 / p.v * 2)) / (6 / p.v * 2);
      var r = diverPos(s, p.h);
      var ang = deg(Math.atan2(r.t.y * 1.8, r.t.x));
      return [
        { label: "轨迹横向位置", value: r.p.x, unit: "图宽比" },
        { label: "距水面高度", value: Math.max(0, (0.8 - r.p.y) * p.h), unit: "m" },
        { label: "速度方向", value: ang, unit: "°" },
        { label: "翻转相位", value: (s * p.spin) % 1, unit: "圈" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var box = fitImage(ctx, w, h, "diver", "图5.1-5 跳水运动轨迹");
      var period = 6 / p.v * 2;
      var s = (t % period) / period;
      var r = diverPos(s, p.h);
      var ang = Math.atan2(r.t.y * box.h, r.t.x * box.w);
      var px = X(box, r.p.x), py = Y(box, r.p.y);

      var trace = [];
      for (var i = 0; i <= 80; i++) trace.push(diverPos(i / 80, p.h).p);
      drawPath(ctx, box, trace, "rgba(13,139,150,0.22)", 2.4);
      arrow(ctx, px, py, px + Math.cos(ang) * Math.min(box.w, box.h) * 0.12,
        py + Math.sin(ang) * Math.min(box.w, box.h) * 0.12, "#e75a86", 2.6, 10, "v");

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang + PI / 2 + s * p.spin * PI * 2);
      var sc = clamp(Math.min(box.w, box.h) / 520, 0.5, 1.2);
      ctx.scale(sc, sc);
      ctx.strokeStyle = "#c86a45";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 11); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -3); ctx.lineTo(9, -3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(-7, 20); ctx.moveTo(0, 11); ctx.lineTo(7, 20); ctx.stroke();
      dot(ctx, 0, -18, 5, "#e2a07f", "#ffffff");
      ctx.restore();
      tag(ctx, "v 沿轨迹切线", X(box, 0.04), Y(box, 0.08), "#e75a86");
    }
  };

  var riverPath = [
    { x: 0.72, y: 0.91 }, { x: 0.77, y: 0.76 }, { x: 0.61, y: 0.62 },
    { x: 0.42, y: 0.57 }, { x: 0.54, y: 0.49 }, { x: 0.78, y: 0.47 },
    { x: 0.72, y: 0.37 }, { x: 0.56, y: 0.30 }, { x: 0.48, y: 0.18 },
    { x: 0.30, y: 0.25 }, { x: 0.18, y: 0.38 }, { x: 0.30, y: 0.46 },
    { x: 0.43, y: 0.42 }, { x: 0.38, y: 0.30 }, { x: 0.25, y: 0.18 }, { x: 0.10, y: 0.12 }
  ];

  function riverAt(s) {
    var lens = [], total = 0;
    for (var i = 1; i < riverPath.length; i++) {
      var l = Math.hypot(riverPath[i].x - riverPath[i - 1].x, riverPath[i].y - riverPath[i - 1].y);
      lens.push(l); total += l;
    }
    var target = clamp(s, 0, 1) * total;
    for (var j = 0; j < lens.length; j++) {
      if (target <= lens[j] || j === lens.length - 1) {
        var q = clamp(target / lens[j], 0, 1);
        return {
          x: lerp(riverPath[j].x, riverPath[j + 1].x, q),
          y: lerp(riverPath[j].y, riverPath[j + 1].y, q),
          dx: riverPath[j + 1].x - riverPath[j].x,
          dy: riverPath[j + 1].y - riverPath[j].y
        };
      }
      target -= lens[j];
    }
    return { x: riverPath[0].x, y: riverPath[0].y, dx: 1, dy: 0 };
  }

  var river = {
    id: "fig516-river",
    title: "图5.1-6 河流弯道流速（原图复刻）",
    icon: "河流",
    desc: "在教材航拍原图上显示河水沿弯道各点的瞬时速度方向，验证曲线运动中速度沿轨迹切线。",
    replica: true,
    params: [
      { key: "v", label: "水流速度", min: 0.2, max: 2, step: 0.1, value: 1, unit: "m/s" },
      { key: "arrows", label: "箭头数量", min: 3, max: 12, step: 1, value: 7, unit: "个" },
      { key: "len", label: "箭头长度", min: 16, max: 46, step: 2, value: 28, unit: "px" }
    ],
    formula: "河水在任一点的速度方向，沿该点河道中心线的切线方向",
    metrics: function (p, t) {
      var here = riverAt(0.40 + 0.04 * Math.sin(t * 0.4));
      var ang = deg(Math.atan2(here.dy * 1.1, here.dx));
      return [
        { label: "P 点流速", value: p.v, unit: "m/s" },
        { label: "P 点流向角", value: ang, unit: "°" },
        { label: "显示箭头", value: p.arrows, unit: "个" },
        { label: "运动类型", value: 1, unit: "曲线" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var box = fitImage(ctx, w, h, "river", "图5.1-6 河流弯道流速");
      drawPath(ctx, box, riverPath, "rgba(220,245,255,0.28)", 2);
      var count = Math.round(p.arrows);
      for (var i = 0; i < count; i++) {
        var s = ((t * 0.055 * p.v + i / count) % 1 + 1) % 1;
        var q = riverAt(s);
        var len = Math.hypot(q.dx, q.dy) || 1;
        var ux = q.dx / len, uy = q.dy / len;
        var x = X(box, q.x), y = Y(box, q.y);
        arrow(ctx, x - ux * p.len * 0.5, y - uy * p.len * 0.5,
          x + ux * p.len * 0.5, y + uy * p.len * 0.5, "rgba(235,250,255,0.92)", 2.2, 9);
      }
      var pInfo = riverAt(0.407);
      var pl = Math.hypot(pInfo.dx, pInfo.dy) || 1;
      var pux = pInfo.dx / pl, puy = pInfo.dy / pl;
      var px = X(box, pInfo.x), py = Y(box, pInfo.y);
      arrow(ctx, px, py, px + pux * p.len * 1.25, py + puy * p.len * 1.25, "#fff2a8", 3.2, 12, "v");
      dot(ctx, px, py, 5, "#fff2a8", "#ffffff");
      tag(ctx, "P", px - 18, py + 16, "#fff2a8");
    }
  };

  var force = {
    id: "fig517-force",
    title: "图5.1-7 受力与轨迹（原图复刻）",
    icon: "受力",
    desc: "在教材图框中演示：合力与速度不共线时轨迹弯曲，合力与速度同向时做直线加速。",
    replica: true,
    params: [
      { key: "v0", label: "初速度 v₀", min: 0.5, max: 3, step: 0.1, value: 1.6, unit: "m/s" },
      { key: "F", label: "合力大小 F", min: 0.5, max: 5, step: 0.1, value: 2.2, unit: "N" },
      { key: "tB", label: "B 点时刻", min: 0.2, max: 0.5, step: 0.05, value: 0.38, unit: "周期比" },
      { key: "tC", label: "C 点时刻", min: 0.55, max: 0.85, step: 0.05, value: 0.68, unit: "周期比" }
    ],
    formula: "a = F/m；F 与 v 不共线 → 曲线，F 与 v 同向 → 直线",
    metrics: function (p, t) {
      var r = forceState(p, t);
      var vdir = r.seg < 0 ? 180 : deg(Math.atan2(r.tan.y * 1.2, r.tan.x));
      var fdir = r.seg < 0 ? 145 : (r.seg < 1 ? vdir : 35);
      return [
        { label: "当前速度", value: p.v0 * (1 + 0.35 * r.s), unit: "m/s" },
        { label: "速度方向", value: vdir, unit: "°" },
        { label: "合力方向", value: fdir, unit: "°" },
        { label: "阶段", value: r.seg < 0 ? 1 : (r.seg < 1 ? 2 : 3), unit: "" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      var box = fitImage(ctx, w, h, "force", "图5.1-7 受力与轨迹");
      var r = forceState(p, t);
      var full = forcePoints(p, 1);
      drawPath(ctx, box, full, "rgba(42,140,143,0.32)", 2.4);
      drawPath(ctx, box, r.path, "#168c8c", 3);

      var marks = [{ k: "A", s: 0 }, { k: "B", s: p.tB }, { k: "C", s: p.tC }, { k: "D", s: 1 }];
      marks.forEach(function (m) {
        if (r.s + 0.001 < m.s) return;
        var q = forcePoints(p, m.s)[m.s === 1 ? 3 : (m.s === 0 ? 0 : (m.s === p.tB ? 1 : 2))];
        dot(ctx, X(box, q.x), Y(box, q.y), 4.5, "#168c8c", "#ffffff");
        tag(ctx, m.k, X(box, q.x) + 8, Y(box, q.y) - 10, "#168c8c");
      });

      var px = X(box, r.pos.x), py = Y(box, r.pos.y);
      var vl = Math.min(box.w, box.h) * 0.13;
      var tl = Math.hypot(r.tan.x, r.tan.y) || 1;
      arrow(ctx, px, py, px + r.tan.x / tl * vl, py + r.tan.y / tl * vl, "#168c8c", 2.6, 10, "v");
      var fa = r.seg < 0 ? 145 * PI / 180 : (r.seg < 1 ? Math.atan2(r.tan.y, r.tan.x) : 35 * PI / 180);
      var fl = Math.min(box.w, box.h) * (0.055 + 0.012 * p.F);
      arrow(ctx, px, py, px + Math.cos(fa) * fl, py - Math.sin(fa) * fl, "#c1443a", 2.6, 10, "F");
      dot(ctx, px, py, 7, "#6f7c84", "#ffffff");
      tag(ctx, r.seg < 0 ? "F 与 v 不共线 → 曲线" : "F 与 v 同向 → 直线", X(box, 0.08), Y(box, 0.08), "#c1443a");
    }
  };

  function forcePoints(p, s) {
    var A = { x: 0.72, y: 0.80 };
    var curve = (p.F - 2.2) * 0.035;
    var B = { x: 0.44 - curve * 0.5, y: 0.55 + curve };
    var C = { x: 0.28, y: 0.30 };
    var D = { x: 0.20 + curve * 0.6, y: 0.16 };
    var C1 = { x: 0.58 - curve, y: 0.80 - curve * 0.8 };
    var C2 = { x: 0.35 + curve * 0.8, y: 0.18 + curve * 0.4 };
    var pts = [];
    if (s <= p.tB) {
      for (var i = 0; i <= 30; i++) pts.push(bez3(A, { x: 0.60, y: 0.80 }, C1, B, i / 30 * s / p.tB));
      return pts;
    }
    for (var j = 0; j <= 30; j++) pts.push(bez3(A, { x: 0.60, y: 0.80 }, C1, B, j / 30));
    if (s <= p.tC) {
      var q = (s - p.tB) / (p.tC - p.tB);
      for (var k = 1; k <= 20; k++) pts.push({ x: lerp(B.x, C.x, q * k / 20), y: lerp(B.y, C.y, q * k / 20) });
      return pts;
    }
    for (var m = 1; m <= 20; m++) pts.push({ x: lerp(B.x, C.x, m / 20), y: lerp(B.y, C.y, m / 20) });
    for (var n = 1; n <= 30; n++) pts.push(bez3(C, { x: 0.31, y: 0.22 }, C2, D, n / 30 * (s - p.tC) / (1 - p.tC)));
    return pts;
  }

  function forceState(p, t) {
    var period = 8 / p.v0;
    var s = (t % period) / period;
    var path = forcePoints(p, s);
    var pos = path[path.length - 1] || { x: 0.72, y: 0.80 };
    var prev = path[Math.max(0, path.length - 3)] || pos;
    var tan = { x: pos.x - prev.x, y: pos.y - prev.y };
    if (Math.hypot(tan.x, tan.y) < 0.0001) tan = { x: -1, y: 0 };
    return { s: s, seg: s < p.tB ? -1 : (s < p.tC ? 0 : 1), pos: pos, tan: tan, path: path };
  }

  var replicas = [tangent, ball, dart, diver, river, force];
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
