(function () {
  "use strict";

  // 人教版《物理 必修 第二册》第五章（抛体运动）全部图画的原图复刻动画。
  // 风格与 fig513/fig514 一致：PDF 300dpi 高清裁图作底图 + 真实物理方程动画层，
  // 参数真实驱动轨迹几何，metrics 读数与画面同源。数据驱动，按 kind 分派物理模型。

  var PI = Math.PI;
  var FONT = '"PingFang SC","Microsoft YaHei",sans-serif';
  var IMG = {};
  var BASE = "";
  (function () {
    try {
      var s = document.scripts;
      for (var i = 0; i < s.length; i++) {
        if (/ch5-replica\.js($|\?)/.test(s[i].src)) { BASE = s[i].src.replace(/[^/]*$/, ""); break; }
      }
    } catch (e) { BASE = ""; }
  })();

  function load(key, file) { var im = new Image(); im.src = BASE + "replica-assets/" + file; IMG[key] = im; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rad(d) { return d * PI / 180; }
  function deg(r) { return r * 180 / PI; }
  function ready(k) { var im = IMG[k]; return !!(im && im.complete && im.naturalWidth > 0); }

  function fitImage(ctx, w, h, key, title) {
    ctx.fillStyle = "#fbfaf6";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#2e6f68";
    ctx.fillRect(0, 0, w, 3);
    ctx.font = "12px " + FONT;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#2e6f68";
    ctx.fillText("第五章原图复刻 · " + title, 14, 18);
    var pad = Math.max(18, Math.min(w, h) * 0.04);
    var maxW = w - pad * 2, maxH = h - pad * 2 - 18;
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
    var sc = Math.min(maxW / im.naturalWidth, maxH / im.naturalHeight);
    var dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
    var dx = (w - dw) / 2, dy = 18 + (maxH - dh) / 2;
    ctx.drawImage(im, dx, dy, dw, dh);
    ctx.strokeStyle = "rgba(46,111,104,0.16)";
    ctx.lineWidth = 1;
    ctx.strokeRect(dx + 0.5, dy + 0.5, dw - 1, dh - 1);
    return { x: dx, y: dy, w: dw, h: dh };
  }

  function X(b, u) { return b.x + u * b.w; }
  function Y(b, v) { return b.y + v * b.h; }

  function line(ctx, x1, y1, x2, y2, color, width, dash) {
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width || 1.5;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.restore();
  }
  function arrow(ctx, x1, y1, x2, y2, color, width, head, label) {
    var a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 2) return;
    width = width || 2; head = head || 9;
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(a - 0.45), y2 - head * Math.sin(a - 0.45));
    ctx.lineTo(x2 - head * Math.cos(a + 0.45), y2 - head * Math.sin(a + 0.45));
    ctx.closePath(); ctx.fill();
    if (label) {
      ctx.font = "bold 13px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, x1 + (x2 - x1) * 0.56, y1 + (y2 - y1) * 0.56 - 9);
    }
    ctx.restore();
  }
  function dot(ctx, x, y, r, fill, stroke) {
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.lineWidth = 1.5; ctx.strokeStyle = stroke; ctx.stroke(); }
    ctx.restore();
  }
  function tag(ctx, text, x, y, color) {
    ctx.save(); ctx.font = "bold 12.5px " + FONT; ctx.textAlign = "left"; ctx.textBaseline = "middle";
    var tw = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(255,255,255,0.86)"; ctx.fillRect(x - 4, y - 11, tw + 8, 22);
    ctx.fillStyle = color || "#c14b3d"; ctx.fillText(text, x, y); ctx.restore();
  }
  function drawPath(ctx, box, pts, color, width, dash) {
    if (!pts || pts.length < 2) return;
    ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width || 2;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(X(box, pts[0].x), Y(box, pts[0].y));
    for (var i = 1; i < pts.length; i++) ctx.lineTo(X(box, pts[i].x), Y(box, pts[i].y));
    ctx.stroke(); ctx.restore();
  }
  function ball(ctx, x, y, r, fill) {
    dot(ctx, x, y, r, fill || "#6f7c84", "#ffffff");
  }

  /* ============ 物理模型 ============ */
  // 抛体：在归一化图坐标内，用默认参数标定换标系数，使默认轨迹经过 from→to；
  // 参数变化时按真实抛体方程 x=v₀cosθ·t, y=-v₀sinθ·t+½gt² 重算轨迹。
  function projPts(cfg, p) {
    var g = cfg.geo, d = cfg.def, T = cfg.T || 1;
    var th0 = rad(d.angle), th = rad(p.angle);
    var Dx = g.to[0] - g.from[0], Dy = g.to[1] - g.from[1];
    var c0 = Math.cos(th0);
    var Kx = Math.abs(c0) > 0.08 ? Dx / (d.v0 * c0 * T) : Dx / (d.v0 * T);
    var den = -d.v0 * Math.sin(th0) * T + 0.5 * d.g * T * T;
    var Ky = Math.abs(den) > 1e-6 ? Dy / den : (Dx !== 0 ? Dy / (0.5 * d.g * T * T) : 1);
    var vx = Kx * p.v0 * Math.cos(th);
    var vy0 = -p.v0 * Math.sin(th);
    var pts = [];
    for (var i = 0; i <= 64; i++) {
      var t = i / 64 * T * 1.08;
      var x = g.from[0] + vx * t;
      var y = g.from[1] + Ky * (vy0 * t + 0.5 * p.g * t * t);
      pts.push({ x: x, y: y, t: t, vx: vx, vy: Ky * (vy0 + p.g * t) });
    }
    return pts;
  }
  function phase(t, cycle) { return (t % (cycle || 6)) / (cycle || 6); }

  /* ============ 绘制器：按 kind 分派 ============ */
  var DRAW = {};

  DRAW.projectile = function (ctx, box, cfg, p, t) {
    var pts = projPts(cfg, p);
    drawPath(ctx, box, pts, "rgba(46,140,132,0.55)", 2.2, [7, 6]);
    var idx = Math.min(pts.length - 1, Math.round(phase(t, cfg.cycle) * (pts.length - 1)));
    drawPath(ctx, box, pts.slice(0, idx + 1), "rgba(16,127,128,0.95)", 3.1, null);
    var pos = pts[idx], nxt = pts[Math.min(idx + 1, pts.length - 1)];
    var cx = X(box, pos.x), cy = Y(box, pos.y);
    var ang = Math.atan2(nxt.y - pos.y, nxt.x - pos.x);
    var L = Math.min(box.w, box.h) * 0.085;
    arrow(ctx, cx, cy, cx + Math.cos(ang) * L, cy + Math.sin(ang) * L, "#107f80", 2.2, 9, "v");
    arrow(ctx, cx, cy, cx, cy + L * 0.8, "#c1443a", 2, 8, "g");
    ball(ctx, cx, cy, Math.max(5, Math.min(box.w, box.h) * 0.016), "#d94f96");
    if (cfg.tag) tag(ctx, cfg.tag, X(box, cfg.tagAt ? cfg.tagAt[0] : 0.05), Y(box, cfg.tagAt ? cfg.tagAt[1] : 0.06), "#107f80");
  };

  DRAW.strobe = function (ctx, box, cfg, p, t) {
    var pts = projPts(cfg, p);
    drawPath(ctx, box, pts, "rgba(120,120,120,0.45)", 1.6, [5, 6]);
    var step = Math.max(2, Math.round(pts.length / 12));
    for (var i = 0; i < pts.length; i += step) {
      dot(ctx, X(box, pts[i].x), Y(box, pts[i].y), Math.max(3, Math.min(box.w, box.h) * 0.010), "rgba(217,79,150,0.85)");
    }
    var idx = Math.min(pts.length - 1, Math.round(phase(t, cfg.cycle) * (pts.length - 1)));
    var pos = pts[idx];
    ball(ctx, X(box, pos.x), Y(box, pos.y), Math.max(5, Math.min(box.w, box.h) * 0.015), "#c1443a");
    if (cfg.tag) tag(ctx, cfg.tag, X(box, 0.05), Y(box, 0.06), "#c1443a");
  };

  DRAW.vector = function (ctx, box, cfg, p, t) {
    var g = cfg.geo, o = g.o || [0.12, 0.82];
    var ox = X(box, o[0]), oy = Y(box, o[1]);
    var L = Math.min(box.w, box.h) * 0.15;
    var v1 = p.v1, v2 = p.v2, phi = rad(p.angle);
    var s1 = L * (v1 / 8), s2 = L * (v2 / 8);
    var ax = ox + s1, ay = oy;
    var bx = ox + s2 * Math.cos(phi), by = oy - s2 * Math.sin(phi);
    var cx = ox + s1 + s2 * Math.cos(phi), cy = oy - s2 * Math.sin(phi);
    line(ctx, ax, ay, cx, cy, "rgba(120,120,120,0.5)", 1.4, [4, 4]);
    line(ctx, bx, by, cx, cy, "rgba(120,120,120,0.5)", 1.4, [4, 4]);
    arrow(ctx, ox, oy, ax, ay, "#2e6f68", 2.4, 10, "v₁");
    arrow(ctx, ox, oy, bx, by, "#c1443a", 2.4, 10, "v₂");
    arrow(ctx, ox, oy, cx, cy, "#d94f96", 2.8, 11, "v合");
    var s = phase(t, cfg.cycle);
    ball(ctx, ox + (cx - ox) * s, oy + (cy - oy) * s, Math.max(5, Math.min(box.w, box.h) * 0.015), "#d94f96");
    if (cfg.tag) tag(ctx, cfg.tag, X(box, cfg.tagAt ? cfg.tagAt[0] : 0.04), Y(box, 0.06), "#2e6f68");
  };

  DRAW.tangent = function (ctx, box, cfg, p, t) {
    var g = cfg.geo;
    var cx = X(box, g.c[0]), cy = Y(box, g.c[1]);
    var rx = box.w * g.r, ry = box.h * (g.ry || g.r);
    var pts = [];
    for (var i = 0; i <= 72; i++) {
      var ph = rad(g.a0 + (g.a1 - g.a0) * i / 72);
      pts.push({ x: g.c[0] + g.r * Math.cos(ph), y: g.c[1] + (g.ry || g.r) * Math.sin(ph) });
    }
    drawPath(ctx, box, pts, "rgba(46,140,132,0.5)", 2.2, [6, 6]);
    var s = phase(t, cfg.cycle);
    var ph = rad(g.a0 + (g.a1 - g.a0) * s);
    var px = g.c[0] + g.r * Math.cos(ph), py = g.c[1] + (g.ry || g.r) * Math.sin(ph);
    var X0 = X(box, px), Y0 = Y(box, py);
    var tx = -g.r * Math.sin(ph) * (g.dir || 1), ty = (g.ry || g.r) * Math.cos(ph) * (g.dir || 1);
    var tl = Math.hypot(tx * box.w, ty * box.h) || 1;
    var vl = Math.min(box.w, box.h) * 0.12 * (p.speed / 8);
    arrow(ctx, X0, Y0, X0 + tx * box.w / tl * vl, Y0 + ty * box.h / tl * vl, "#107f80", 2.6, 10, "v");
    if (g.force) {
      var fx = X0, fy = Y0 + vl * 0.9;
      arrow(ctx, X0, Y0, fx, fy, "#c1443a", 2.2, 9, "F");
    }
    ball(ctx, X0, Y0, Math.max(5, Math.min(box.w, box.h) * 0.016), "#d94f96");
    if (g.leave) {
      var ex = px + tx * 0.10 * (g.leaveK || 1), ey = py + ty * 0.10 * (g.leaveK || 1);
      line(ctx, X0, Y0, X(box, ex), Y(box, ey), "rgba(192,68,58,0.7)", 2, [5, 5]);
    }
    if (cfg.tag) tag(ctx, cfg.tag, X(box, 0.04), Y(box, 0.06), "#107f80");
  };

  DRAW.compare = function (ctx, box, cfg, p, t) {
    var g = cfg.geo, T = cfg.T || 1;
    var g0 = cfg.def;
    var Kx = g.to[0] - g.from[0];
    var Ky = g.to[1] - g.from[1];
    var s = phase(t, cfg.cycle);
    // A：水平抛出（匀速 x + 重力 y）；B：同处自由落体（x 不变）
    var ptsA = [], ptsB = [];
    for (var i = 0; i <= 50; i++) {
      var tt = i / 50 * T;
      ptsA.push({ x: g.from[0] + Kx * tt / T, y: g.from[1] + Ky * (tt / T) * (tt / T) });
      ptsB.push({ x: g.fromB ? g.fromB[0] : g.from[0] - 0.18, y: (g.fromB ? g.fromB[1] : g.from[1]) + Ky * (tt / T) * (tt / T) });
    }
    drawPath(ctx, box, ptsA, "rgba(46,140,132,0.55)", 2.2, [6, 6]);
    drawPath(ctx, box, ptsB, "rgba(192,68,58,0.55)", 2.2, [6, 6]);
    var ia = Math.min(50, Math.round(s * 50));
    ball(ctx, X(box, ptsA[ia].x), Y(box, ptsA[ia].y), Math.max(5, Math.min(box.w, box.h) * 0.015), "#107f80");
    ball(ctx, X(box, ptsB[ia].x), Y(box, ptsB[ia].y), Math.max(5, Math.min(box.w, box.h) * 0.015), "#c1443a");
    tag(ctx, "A 平抛", X(box, ptsA[ia].x) + 10, Y(box, ptsA[ia].y) - 12, "#107f80");
    tag(ctx, "B 自由落体", X(box, ptsB[ia].x) + 10, Y(box, ptsB[ia].y) + 12, "#c1443a");
  };

  DRAW.graph = function (ctx, box, cfg, p, t) {
    var g = cfg.geo, o = g.o || [0.2, 0.8];
    var ox = X(box, o[0]), oy = Y(box, o[1]);
    var W = box.w * (g.w || 0.6), H = box.h * (g.h || 0.55);
    line(ctx, ox, oy, ox + W, oy, "#64736f", 1.6);
    line(ctx, ox, oy, ox, oy - H, "#64736f", 1.6);
    var slope = p.k;
    var ex = ox + W, ey = oy - clamp(slope / 10, 0.05, 1) * H;
    line(ctx, ox, oy, ex, ey, "#d94f96", 2.6);
    var s = phase(t, cfg.cycle);
    var px = ox + W * s, py = oy + (ey - oy) * s;
    dot(ctx, px, py, Math.max(5, Math.min(box.w, box.h) * 0.014), "#c1443a", "#fff");
    tag(ctx, "斜率 k = " + Number(slope).toFixed(1), ox + 6, oy - H - 14, "#d94f96");
  };

  DRAW.grid = function (ctx, box, cfg, p, t) {
    var g = cfg.geo, o = g.o || [0.16, 0.18];
    var gx = X(box, o[0]), gy = Y(box, o[1]);
    var W = box.w * (g.w || 0.62), H = box.h * (g.h || 0.58);
    var nx = g.nx || 9, ny = g.ny || 10;
    ctx.save(); ctx.strokeStyle = "rgba(46,140,132,0.35)"; ctx.lineWidth = 1;
    for (var i = 0; i <= nx; i++) { ctx.beginPath(); ctx.moveTo(gx + W * i / nx, gy); ctx.lineTo(gx + W * i / nx, gy + H); ctx.stroke(); }
    for (var j = 0; j <= ny; j++) { ctx.beginPath(); ctx.moveTo(gx, gy + H * j / ny); ctx.lineTo(gx + W, gy + H * j / ny); ctx.stroke(); }
    ctx.restore();
    var s = phase(t, cfg.cycle);
    var col = clamp(Math.round(p.cx), 0, nx), row = clamp(Math.round(p.cy), 0, ny);
    var px = gx + W * col / nx, py = gy + H * row / ny;
    dot(ctx, px, py, Math.max(6, Math.min(box.w, box.h) * 0.016), "#d94f96", "#fff");
    tag(ctx, "位置 (" + col + ", " + row + ")", gx, gy - 14, "#2e6f68");
  };

  /* ============ 参数模板 ============ */
  function P_proj(v0, angle, g) {
    return [
      { key: "v0", label: "初速度 v₀", min: 0.4, max: 58, step: 0.5, value: v0, unit: "m/s" },
      { key: "angle", label: "抛射角 θ", min: 0, max: 90, step: 1, value: angle, unit: "°" },
      { key: "g", label: "重力加速度 g", min: 0.4, max: 38, step: 0.5, value: g, unit: "m/s²" }
    ];
  }
  function P_tan(speed) {
    return [{ key: "speed", label: "线速度 v", min: 0.4, max: 30, step: 0.5, value: speed, unit: "m/s" }];
  }
  function P_vec(v1, v2, angle) {
    return [
      { key: "v1", label: "分速度 v₁", min: 0, max: 32, step: 0.5, value: v1, unit: "m/s" },
      { key: "v2", label: "分速度 v₂", min: 0, max: 32, step: 0.5, value: v2, unit: "m/s" },
      { key: "angle", label: "夹角 φ", min: 0, max: 180, step: 1, value: angle, unit: "°" }
    ];
  }
  function P_graph(k) { return [{ key: "k", label: "斜率 / 加速度", min: 0.2, max: 19, step: 0.5, value: k, unit: "" }]; }
  function P_grid(cx, cy) {
    return [
      { key: "cx", label: "横向位置 x", min: 0, max: 9, step: 1, value: cx, unit: "格" },
      { key: "cy", label: "纵向位置 y", min: 0, max: 10, step: 1, value: cy, unit: "格" }
    ];
  }

  /* ============ 配置 ============ */
  var CFG = [];

  function proj(id, title, file, page, spot, from, to, o) {
    o = o || {};
    var v0 = o.v0 || 12, angle = o.angle === undefined ? 0 : o.angle, g = o.g || 10;
    return {
      id: id, title: title, file: file, kind: o.kind || "projectile",
      geo: { from: from, to: to }, params: P_proj(v0, angle, g),
      formula: o.formula || "x = v₀cosθ·t　　y = v₀sinθ·t + ½gt²",
      desc: o.desc || "在教材原图上复现运动轨迹：调节初速度、抛射角与重力，轨迹按真实抛体方程实时重算，读数与画面同源。",
      page: page, spot: spot, icon: o.icon || "抛体", scale: o.scale || 10,
      vscale: o.vscale || 8, tag: o.tag, tagAt: o.tagAt, cycle: o.cycle || 6, T: o.T || 1
    };
  }
  function tan(id, title, file, page, spot, c, r, o) {
    o = o || {};
    var geo = { c: c, r: r, a0: o.a0 === undefined ? 0 : o.a0, a1: o.a1 === undefined ? 140 : o.a1,
      ry: o.ry, dir: o.dir || 1, force: o.force, leave: o.leave, leaveK: o.leaveK };
    return {
      id: id, title: title, file: file, kind: "tangent", geo: geo,
      params: P_tan(o.speed || 8),
      formula: "v 沿轨迹切线方向　　aₙ = v²/r（合力指向圆心一侧）",
      desc: o.desc || "在原图上演示物体沿曲线运动：速度始终沿切线方向；调节线速度观察方向箭头如何变化。",
      page: page, spot: spot, icon: o.icon || "切线", tag: o.tag
    };
  }
  function vec(id, title, file, page, spot, o) {
    o = o || {};
    return {
      id: id, title: title, file: file, kind: "vector",
      geo: { o: o.o || [0.14, 0.82] }, params: P_vec(o.v1 === undefined ? 6 : o.v1, o.v2 === undefined ? 6 : o.v2, o.angle === undefined ? 90 : o.angle),
      formula: "v合 = v₁ + v₂（矢量合成）　　|v合| = √(v₁² + v₂² + 2v₁v₂cosφ)",
      desc: o.desc || "在原图上演示运动的合成：两个分速度与合速度构成平行四边形，调节分速度与夹角实时重算。",
      page: page, spot: spot, icon: o.icon || "合成", tag: o.tag
    };
  }
  function strobe(id, title, file, page, spot, from, to, o) {
    o = o || {};
    var c = proj(id, title, file, page, spot, from, to, o);
    c.kind = "strobe";
    c.formula = "相等时间间隔 Δt 内的位置：水平等距，竖直方向 Δy ∝ (2n−1)";
    c.desc = "在教材频闪照片上复现运动：离散光点与真实抛体轨迹对照，调节参数看间距如何变化。";
    c.icon = "频闪";
    return c;
  }

  // 第6页 · 章首篮球投篮
  CFG.push(proj("ch06-basket", "章首：篮球的曲线轨迹", "c-ch06-basket.png", 6, [38, 55, 78, 92],
    [0.06, 0.86], [0.62, 0.40], { angle: 52, v0: 16, g: 10, tag: "投篮抛物线", tagAt: [0.04, 0.06], icon: "篮球" }));

  // 第7页 · 第一节第1面（删除原通用动画，改为原图复刻）
  CFG.push(tan("p7-grind", "砂轮打磨：火星沿切线飞出", "c-p7-grind.png", 7, [57, 25, 68, 38],
    [0.5, 0.5], 0.36, { a0: -40, a1: 60, speed: 9, tag: "v 沿切线", icon: "砂轮",
      desc: "砂轮边缘的炽热微粒沿切线飞出：调节线速度观察飞出方向始终与该点半径垂直。" }));
  CFG.push(tan("p7-hammer", "链球：放手后沿切线飞出", "c-p7-hammer.png", 7, [68, 24, 88, 38],
    [0.5, 0.5], 0.32, { a0: 20, a1: 130, speed: 10, leave: true, leaveK: 1, tag: "v 沿切线", icon: "链球",
      desc: "链球在做圆周运动，放手瞬间沿该点切线飞出：调节线速度与出手角度观察方向。" }));
  CFG.push(tan("fig511-ball", "图5.1-1 钢球离开轨道时的速度方向", "c-fig511-ball.png", 7, [9, 72, 32, 87],
    [0.62, 0.5], 0.42, { ry: 0.5, a0: 60, a1: 170, speed: 8, leave: true, leaveK: 0.8, tag: "切线方向", icon: "钢球",
      desc: "钢球沿弯曲轨道滚下，离开轨道后沿出口处切线方向运动：调节速度观察方向箭头。" }));

  // 第8页 · 曲线的切线
  CFG.push(tan("fig512-tangent", "图5.1-2 曲线的切线", "c-fig512-tangent.png", 8, [64, 26, 91, 42],
    [0.52, 0.62], 0.42, { ry: 0.30, a0: 150, a1: 25, speed: 8, tag: "割线→切线", icon: "切线",
      desc: "B 点沿曲线逼近 A，割线逐渐趋近切线：调节运动速度观察速度方向如何趋于 A 点切线。" }));

  // 第9页 · 保留已精修的钢球与飞镖复刻动画（existing）
  CFG.push({ id: "fig513-ball", title: "图5.1-3 钢球的运动轨迹（原图复刻）", file: "fig-5-1-3-ball.png",
    page: 9, spot: [7.5, 10.5, 36, 24], existing: true });
  CFG.push({ id: "fig514-dart", title: "图5.1-4 飞镖的运动轨迹（原图复刻）", file: "fig-5-1-4-dart.png",
    page: 9, spot: [49, 58.5, 88, 82], existing: true });

  // 第10页 · 练习与应用
  CFG.push(proj("fig515-diver", "图5.1-5 跳水运动轨迹", "c-fig515-diver.png", 10, [29, 10, 50, 36],
    [0.72, 0.16], [0.34, 0.86], { angle: 62, v0: 13, g: 10, tag: "跳水轨迹", tagAt: [0.04, 0.05], icon: "跳水",
      desc: "跳水运动员离开跳台后的曲线运动：调节初速度与抛射角重算轨迹。" }));
  CFG.push(tan("fig516-river", "图5.1-6 河流弯道各点流速方向", "c-fig516-river.png", 10, [9, 53, 49, 83],
    [0.5, 0.5], 0.4, { ry: 0.45, a0: -60, a1: 120, speed: 8, tag: "P 点流速沿切线", icon: "河流",
      desc: "河水沿弯曲河道流动，P 点速度沿河岸切线方向：调节流速观察方向箭头。" }));
  CFG.push(tan("fig517-force", "图5.1-7 受力改变运动方向", "c-fig517-force.png", 10, [52, 54, 91, 84],
    [0.62, 0.6], 0.26, { a0: 150, a1: 40, speed: 8, force: true, tag: "F 改变 v 方向", icon: "受力",
      desc: "小球受与速度不共线的合力而做曲线运动：调节速度观察 v 与合力 F 的关系。" }));

  // 第11页 · 第二节 第1面
  CFG.push(vec("p11-swim", "问题：游泳时水速与人速的合成", "c-p11-swim.png", 11, [59, 18, 84, 30],
    { o: [0.34, 0.72], v1: 5, v2: 4, angle: 75, tag: "顺流而下", icon: "合成",
      desc: "人相对水的速度与水流速度合成实际运动：调节两者大小与夹角，观察合速度方向。" }));
  CFG.push(vec("fig521-wax", "图5.2-1 蜡块运动的合成", "c-fig521-wax.png", 11, [9, 61, 42, 83],
    { o: [0.12, 0.86], v1: 4, v2: 6, angle: 90, tag: "蜡块合运动", icon: "蜡块",
      desc: "蜡块竖直上升同时玻璃管水平移动，两个分运动合成右上方的运动：调节分速度观察轨迹。" }));

  // 第12页 · 图5.2-2 研究蜡块的运动
  CFG.push(vec("fig522-waxcoord", "图5.2-2 蜡块运动的速度分解", "c-fig522-waxcoord.png", 12, [67, 30, 90, 48],
    { o: [0.16, 0.84], v1: 6, v2: 5, angle: 90, tag: "vx / vy / v", icon: "坐标",
      desc: "在坐标系中把蜡块速度分解为水平与竖直分量：调节分量观察合速度与轨迹斜率。" }));

  // 第13页 · 扶梯例题
  CFG.push(vec("fig523-escalator", "图5.2-3 自动扶梯上的运动合成", "c-fig523-escalator.png", 13, [66, 59, 86, 71],
    { o: [0.16, 0.84], v1: 6, v2: 4, angle: 30, tag: "扶梯 + 人", icon: "扶梯",
      desc: "顾客在自动扶梯上的运动是扶梯速度与自身速度的合成：调节两者比较到达时间。" }));
  CFG.push(vec("fig524-vector", "图5.2-4 速度合成的矢量图", "c-fig524-vector.png", 13, [66, 73, 86, 86],
    { o: [0.14, 0.8], v1: 8, v2: 4, angle: 60, tag: "矢量合成", icon: "矢量",
      desc: "用平行四边形定则合成两个分速度：调节分速度与夹角，合矢量实时重算。" }));

  // 第14页 · 火炮、跳伞、坐标网格、汽艇
  CFG.push(proj("fig525-cannon", "图5.2-5 炮弹的斜抛", "c-fig525-cannon.png", 14, [15, 40, 45, 53],
    [0.12, 0.74], [0.86, 0.5], { angle: 32, v0: 20, g: 10, tag: "炮弹轨迹", tagAt: [0.04, 0.06], icon: "火炮",
      desc: "炮弹斜向上发射：调节初速度、抛射角与重力，观察射程与轨迹的变化。" }));
  CFG.push(vec("fig526-parachute", "图5.2-6 跳伞运动员的运动合成", "c-fig526-parachute.png", 14, [10, 84, 45, 100],
    { o: [0.5, 0.16], v1: 4, v2: 3, angle: 90, tag: "竖直+水平", icon: "跳伞",
      desc: "跳伞运动员竖直下落同时被风水平吹动：调节两个分速度看落地合成速度。" }));
  CFG.push({ id: "fig527-grid", title: "图5.2-7 蜡块轨迹坐标网格", file: "c-fig527-grid.png", kind: "grid",
    geo: { o: [0.12, 0.1], w: 0.7, h: 0.72, nx: 8, ny: 8 }, params: P_grid(4, 4),
    formula: "x = vₓ t　　y = vᵧ t　　y = (vᵧ/vₓ) x",
    desc: "在坐标网格上标记蜡块位置：调节横纵坐标，观察分运动如何决定轨迹。",
    page: 14, spot: [58, 53, 84, 73], icon: "网格" });
  CFG.push(vec("p14-boat", "汽艇渡河的速度合成", "c-p14-boat.png", 14, [50, 78, 100, 100],
    { o: [0.16, 0.78], v1: 5, v2: 3, angle: 90, tag: "渡河合成", icon: "渡河",
      desc: "汽艇垂直河岸行驶同时被水流带走：调节船速与水速观察靠岸位置。" }));

  // 第15页 · 频闪照片
  CFG.push(strobe("fig531-strobe", "图5.3-1 小球平抛的频闪照片", "c-fig531-strobe.png", 15, [9, 74, 33, 89],
    [0.10, 0.14], [0.88, 0.86], { angle: 0, v0: 14, g: 12, tag: "等时频闪", icon: "频闪" }));

  // 第16页 · A球平抛 B球自由落体对比
  CFG.push({ id: "fig532-vertical", title: "图5.3-2 平抛竖直分运动对比实验", file: "c-fig532-vertical.png",
    kind: "compare", geo: { from: [0.42, 0.2], to: [0.4, 0.82], fromB: [0.18, 0.2] },
    params: P_proj(8, 0, 10), T: 1, cycle: 6, scale: 10,
    formula: "A 平抛、B 自由落体：竖直方向同为 y = ½gt²，同时落地",
    desc: "A 球水平抛出、B 球同时自由下落：调节重力观察两球始终同时落地，说明平抛竖直分运动是自由落体。",
    page: 16, spot: [68, 73, 82, 88], icon: "对比" });

  // 第17页 · 描迹装置
  CFG.push(proj("fig533-track", "图5.3-3 描绘小球平抛运动的轨迹", "c-fig533-track.png", 17, [60, 22, 88, 40],
    [0.28, 0.2], [0.82, 0.82], { angle: 0, v0: 16, g: 10, tag: "平抛轨迹", tagAt: [0.04, 0.05], icon: "描迹",
      desc: "钢球从斜槽末端水平飞出，落在倾斜挡板上留下印迹：调节初速度重算轨迹。" }));

  // 第18页 · 传感器实验与轨迹
  CFG.push(strobe("fig534-sensor", "图5.3-4 用传感器研究平抛运动", "c-fig534-sensor.png", 18, [10, 8, 32, 25],
    [0.14, 0.2], [0.86, 0.82], { angle: 0, v0: 15, g: 10, icon: "传感器" }));
  CFG.push(proj("fig535-sensorpic", "图5.3-5 传感器实验装置", "c-fig535-sensorpic.png", 18, [33, 8, 50, 25],
    [0.2, 0.22], [0.84, 0.8], { angle: 0, v0: 15, g: 10, icon: "装置" }));
  CFG.push(strobe("fig536-computer", "图5.3-6 计算机描绘的平抛轨迹", "c-fig536-computer.png", 18, [50, 8, 88, 25],
    [0.1, 0.16], [0.9, 0.86], { angle: 0, v0: 15, g: 10, icon: "轨迹" }));
  CFG.push(proj("fig537-home", "图5.3-7 描迹法实验装置", "c-fig537-home.png", 18, [17, 62, 42, 78],
    [0.34, 0.28], [0.86, 0.84], { angle: 0, v0: 14, g: 10, icon: "实验" }));
  CFG.push(proj("fig538-opcurve", "图5.3-8 OP 轨迹曲线", "c-fig538-opcurve.png", 18, [55, 70, 85, 88],
    [0.12, 0.86], [0.88, 0.2], { angle: 40, v0: 16, g: 10, tag: "轨迹曲线", tagAt: [0.04, 0.06], icon: "曲线" }));

  // 第19页 · 排球、速度分解
  CFG.push(proj("p19-volleyball", "问题：排球的斜抛运动", "c-p19-volleyball.png", 19, [61, 18, 79, 35],
    [0.12, 0.72], [0.86, 0.4], { angle: 38, v0: 18, g: 10, tag: "排球轨迹", tagAt: [0.04, 0.05], icon: "排球" }));
  // 图5.4-1「速度和它在 x、y 方向上的分矢量」改用 fig544-demo.js 的专用平抛动画：
  // 它同样以抛出点为原点、x 右 y 下，能体现分速度/合速度与夹角 α、β，比通用矢量分解更贴合原图。
  // 这里只保留热点定义，不再注册旧 fig541-veldecomp demo。
  var fig541Spot = proj("fig544-horizontal", "图5.4-1 速度的分解", "c-fig541-veldecomp.png", 19, [10, 60, 28, 79],
    [0.3, 0.18], [0.84, 0.86], { angle: 0, v0: 6, g: 9.8, icon: "分解" });
  fig541Spot.existing = true;
  CFG.push(fig541Spot);

  // 第20页 · 平抛落地
  CFG.push(proj("fig542-landing", "图5.4-2 平抛运动的速度与位移", "c-fig542-landing.png", 20, [62, 63, 88, 80],
    [0.36, 0.2], [0.82, 0.84], { angle: 0, v0: 16, g: 10, tag: "平抛落地", tagAt: [0.04, 0.04], icon: "平抛",
      desc: "物体从高处水平抛出：调节初速度与重力，观察落地位置与速度方向的变化。" }));

  // 第22页 · 无人机投弹、平抛、斜抛
  CFG.push(proj("fig543-drone", "图5.4-3 无人机投弹", "c-fig543-drone.png", 22, [65, 20, 87, 34],
    [0.46, 0.2], [0.84, 0.84], { angle: 0, v0: 14, g: 10, tag: "投弹轨迹", tagAt: [0.04, 0.05], icon: "无人机" }));
  // 图5.4-4 改用 fig544-demo.js 的专用平抛动画（含 α/β 夹角与 tanα=2tanβ）。
  // 这里只保留热点定义，不再注册旧 projectile demo，避免与专用脚本重复。
  var fig544Spot = proj("fig544-horizontal", "图5.4-4 平抛运动", "c-fig544-flat.png", 22, [69, 50, 82, 71],
    [0.3, 0.18], [0.84, 0.86], { angle: 0, v0: 6, g: 9.8, icon: "平抛" });
  fig544Spot.existing = true;
  CFG.push(fig544Spot);
  CFG.push(proj("fig545-oblique", "图5.4-5 斜抛物体的轨迹", "c-fig545-oblique.png", 22, [68, 75, 88, 90],
    [0.12, 0.86], [0.88, 0.86], { angle: 55, v0: 18, g: 10, tag: "斜抛轨迹", tagAt: [0.04, 0.05], icon: "斜抛",
      desc: "斜抛物体的轨迹是抛物线：调节抛射角与初速度，观察射程与最高点变化。" }));

  // 第23页 · 喷泉、桌面小球
  CFG.push(strobe("fig546-fountain", "图5.4-6 喷出的水做斜抛运动", "c-fig546-fountain.png", 23, [10, 7, 33, 20],
    [0.12, 0.84], [0.88, 0.6], { angle: 58, v0: 18, g: 10, icon: "喷泉",
      desc: "喷泉水流可视为斜抛运动：调节速度与水柱夹角观察水流轨迹。" }));
  CFG.push(proj("fig547-tableball", "图5.4-7 小球离开桌面做平抛", "c-fig547-tableball.png", 23, [17, 76, 34, 90],
    [0.3, 0.24], [0.84, 0.86], { angle: 0, v0: 14, g: 10, icon: "平抛" }));

  // 第24页 · 棋盘坐标、曲线轨迹、摩托车
  CFG.push({ id: "fig5-1-chess", title: "图5-1 棋盘坐标定位", file: "c-fig5-1-chess.png", kind: "grid",
    geo: { o: [0.14, 0.12], w: 0.7, h: 0.68, nx: 9, ny: 9 }, params: P_grid(5, 2),
    formula: "用有序数对 (x, y) 表示平面内位置",
    desc: "在中国象棋棋盘上用坐标表示棋子位置：调节横纵坐标定位棋子。",
    page: 24, spot: [16, 57, 39, 80], icon: "坐标" });
  CFG.push(tan("fig5-2-curve", "图5-2 曲线运动的速度方向", "c-fig5-2-curve.png", 24, [58, 14, 85, 29],
    [0.5, 0.6], 0.44, { ry: 0.34, a0: 160, a1: 30, speed: 8, tag: "v 沿 a/b/c 切线", icon: "曲线",
      desc: "质点沿曲线从 A 到 B，受力后速度沿新方向：调节速度观察切线方向。" }));
  CFG.push(proj("fig5-3-moto", "图5-3 摩托车飞跃壕沟", "c-fig5-3-moto.png", 24, [58, 63, 88, 78],
    [0.16, 0.44], [0.8, 0.6], { angle: 14, v0: 18, g: 10, tag: "飞跃轨迹", tagAt: [0.04, 0.05], icon: "摩托",
      desc: "摩托车飞离沟岸后做抛体运动：调节速度与抛射角判断能否安全越过壕沟。" }));

  // 第25页 · 玻璃管、滑雪、篮球、排污管
  CFG.push(vec("fig5-4-tube", "图5-4 玻璃管中蜡块的运动", "c-fig5-4-tube.png", 25, [20, 30, 35, 46],
    { o: [0.2, 0.84], v1: 4, v2: 6, angle: 90, tag: "蜡块合成", icon: "蜡块" }));
  CFG.push(proj("fig5-5-ski", "图5-5 滑雪运动员的斜抛", "c-fig5-5-ski.png", 25, [58, 28, 88, 43],
    [0.14, 0.66], [0.84, 0.34], { angle: 30, v0: 18, g: 10, tag: "腾空轨迹", tagAt: [0.04, 0.05], icon: "滑雪",
      desc: "滑雪运动员沿斜坡跃起做斜抛运动：调节速度与抛射角观察腾空高度与落点。" }));
  CFG.push(proj("fig5-6-basket", "图5-6 篮球投篮", "c-fig5-6-basket.png", 25, [16, 70, 42, 86],
    [0.12, 0.82], [0.68, 0.3], { angle: 55, v0: 16, g: 10, tag: "投篮轨迹", tagAt: [0.04, 0.05], icon: "篮球" }));
  CFG.push(proj("fig5-7-pipe", "图5-7 排污管口水流的抛射", "c-fig5-7-pipe.png", 25, [60, 78, 85, 90],
    [0.2, 0.3], [0.84, 0.82], { angle: 18, v0: 14, g: 10, tag: "水流轨迹", tagAt: [0.04, 0.06], icon: "水流" }));

  // 第26页 · 炸弹、速度矢量、v-t 图
  CFG.push(proj("fig5-8-bomb", "图5-8 炸弹平抛轰炸", "c-fig5-8-bomb.png", 26, [14, 16, 42, 31],
    [0.1, 0.16], [0.7, 0.78], { angle: 0, v0: 14, g: 10, tag: "轰炸轨迹", tagAt: [0.04, 0.05], icon: "炸弹",
      desc: "轰炸机水平飞行投弹，炸弹做平抛运动：调节飞行速度观察落点。" }));
  CFG.push(vec("fig5-9-vec", "图5-9 质点的速度与合力", "c-fig5-9-vec.png", 26, [37, 44, 53, 64],
    { o: [0.2, 0.82], v1: 6, v2: 4, angle: 45, tag: "v 与合力", icon: "矢量",
      desc: "质点受沿 −y 方向的合力：调节初速度分量观察速度方向与轨迹的变化。" }));
  CFG.push({ id: "fig5-10-vt", title: "图5-10 速度与位移随时间变化", file: "c-fig5-10-vt.png", kind: "graph",
    geo: { o: [0.14, 0.82], w: 0.68, h: 0.56 }, params: P_graph(5),
    formula: "vₓ = v₀ + aₓt　　y = y₀ − k·t（图示线性变化）",
    desc: "在 v-t、y-t 图像上调节斜率：观察直线运动的速度与位移如何随时间变化。",
    page: 26, spot: [55, 42, 88, 59], icon: "图像" });

  function makeDemo(c) {
    var def = {};
    c.params.forEach(function (x) { def[x.key] = x.value; });
    var cfg = {
      geo: c.geo, def: c.def || def, T: c.T || 1, cycle: c.cycle || 6,
      tag: c.tag, tagAt: c.tagAt, imp: c.imp
    };
    return {
      id: c.id, title: c.title, icon: c.icon || "图", desc: c.desc, replica: true,
      params: c.params, formula: c.formula,
      metrics: function (p, t) { return metricsFor(c, p, t); },
      draw: function (ctx, w, h, p, t) {
        var box = fitImage(ctx, w, h, c.id, c.title);
        (DRAW[c.kind] || DRAW.projectile)(ctx, box, cfg, p, t);
      }
    };
  }

  function metricsFor(c, p, t) {
    try {
      if (c.kind === "projectile" || c.kind === "strobe") {
        var pts = projPts({ geo: c.geo, def: c.def || c.params.reduce(function (a, x) { a[x.key] = x.value; return a; }, {}), T: c.T || 1 }, p);
        var idx = Math.min(pts.length - 1, Math.round(phase(t, c.cycle) * (pts.length - 1)));
        var pos = pts[idx];
        return [
          { label: "水平位移", value: (pos.x - c.geo.from[0]) * (c.scale || 10), unit: "m" },
          { label: "下落高度", value: (pos.y - c.geo.from[1]) * (c.scale || 10), unit: "m" },
          { label: "速度大小", value: Math.hypot(pos.vx, pos.vy) * (c.vscale || 8), unit: "m/s" },
          { label: "飞行时间", value: pos.t, unit: "s" }
        ];
      }
      if (c.kind === "vector") {
        var v1 = p.v1, v2 = p.v2, ph = rad(p.angle);
        return [
          { label: "分速度 v₁", value: v1, unit: "m/s" },
          { label: "分速度 v₂", value: v2, unit: "m/s" },
          { label: "合速度 v", value: Math.sqrt(v1 * v1 + v2 * v2 + 2 * v1 * v2 * Math.cos(ph)), unit: "m/s" },
          { label: "夹角 φ", value: p.angle, unit: "°" }
        ];
      }
      if (c.kind === "tangent") {
        return [
          { label: "线速度 v", value: p.speed, unit: "m/s" },
          { label: "速率倍数", value: Number(p.speed).toFixed(1), unit: "" },
          { label: "切向方向", value: Math.round((c.geo.a1 - c.geo.a0) * phase(t, c.cycle) + c.geo.a0), unit: "°" },
          { label: "半径 r", value: c.geo.r, unit: "图宽比" }
        ];
      }
      if (c.kind === "graph") {
        return [
          { label: "斜率 k", value: p.k, unit: "" },
          { label: "当前值", value: p.k * phase(t, c.cycle) * 10, unit: "" },
          { label: "时间", value: phase(t, c.cycle) * 2, unit: "s" }
        ];
      }
      if (c.kind === "grid") {
        return [
          { label: "横坐标 x", value: p.cx, unit: "格" },
          { label: "纵坐标 y", value: p.cy, unit: "格" },
          { label: "合位移", value: Math.hypot(p.cx, p.cy), unit: "格" }
        ];
      }
      if (c.kind === "compare") {
        return [
          { label: "下落进度", value: phase(t, c.cycle), unit: "" },
          { label: "下落高度", value: phase(t, c.cycle) * (c.scale || 10), unit: "m" },
          { label: "A 水平速度", value: p.v0 || 8, unit: "m/s" }
        ];
      }
    } catch (e) { /* 保证读数健壮 */ }
    return [{ label: "状态", value: 0, unit: "" }];
  }

  /* ============ 注册 ============ */
  var demos = window.DEMOS || [], map = window.DEMO_MAP || {};
  var spots = [];
  CFG.forEach(function (c) {
    load(c.id, c.file);
    if (!c.existing) {
      var d = makeDemo(c);
      var idx = -1;
      for (var i = 0; i < demos.length; i++) if (demos[i].id === d.id) idx = i;
      if (idx >= 0) demos[idx] = d; else demos.push(d);
      map[d.id] = d;
    }
    spots.push({ page: c.page, x: c.spot[0], y: c.spot[1], w: c.spot[2] - c.spot[0], h: c.spot[3] - c.spot[1], demo: c.id, label: c.title });
  });
  window.DEMOS = demos;
  window.DEMO_MAP = map;
  window.CH5_SPOTS = spots;
})();
