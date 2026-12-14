(function () {
  "use strict";

  // 必修第二册第五章第1节第3页（PDF 第9页、书内第4页）原图复刻动画。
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

  load("ball", "fig-5-1-3-ball.png");
  load("dart", "fig-5-1-4-dart.png");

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
