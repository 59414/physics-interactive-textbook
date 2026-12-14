(function () {
  "use strict";

  var PI = Math.PI;
  var C = {
    bg: "#101a24",
    grid: "rgba(255,255,255,0.055)",
    axis: "rgba(220,234,245,0.42)",
    text: "#dbe7f2",
    dim: "#8fa8bb",
    blue: "#7fc4ff",
    orange: "#ffb56b",
    green: "#7ee0a3",
    red: "#ff8b8b",
    purple: "#c9a6ff",
    yellow: "#ffe08a"
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function num(v, d) { d = d === undefined ? 3 : d; return Number(v).toPrecision(d).replace(/\.?0+$/, ""); }
  function colorFromLambda(lambda) {
    var r = clamp(255 * (1 - Math.abs(lambda - 580) / 220), 40, 255);
    var g = clamp(255 * (1 - Math.abs(lambda - 540) / 190), 30, 255);
    var b = clamp(255 * (1 - Math.abs(lambda - 450) / 170), 30, 255);
    return "rgb(" + Math.round(r) + "," + Math.round(g) + "," + Math.round(b) + ")";
  }

  function bg(ctx, w, h, step) {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, w, h);
    step = step || 48;
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 0; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (var y = 0; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }

  function txt(ctx, s, x, y, color, size, align) {
    ctx.fillStyle = color || C.text;
    ctx.font = (size || 13) + 'px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillText(s, x, y);
  }

  function arrow(ctx, x1, y1, x2, y2, color, label, width) {
    var a = Math.atan2(y2 - y1, x2 - x1);
    var len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 3) return;
    width = width || 2;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    var head = 9;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(a - 0.42), y2 - head * Math.sin(a - 0.42));
    ctx.lineTo(x2 - head * Math.cos(a + 0.42), y2 - head * Math.sin(a + 0.42));
    ctx.closePath();
    ctx.fill();
    if (label) txt(ctx, label, (x1 + x2) / 2 + 8, (y1 + y2) / 2 - 9, color, 13);
  }

  function ball(ctx, x, y, r, color, glow) {
    if (glow) {
      var g = ctx.createRadialGradient(x, y, 1, x, y, r * 3);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * 3, 0, PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    var gr = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(0.28, color);
    gr.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fill();
  }

  function axes(ctx, x, y, w, h, xlab, ylab) {
    ctx.strokeStyle = C.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h);
    ctx.moveTo(x, y); ctx.lineTo(x, y + h);
    ctx.stroke();
    txt(ctx, xlab, x + w - 6, y + h + 15, C.dim, 11, "right");
    txt(ctx, ylab, x - 6, y + 4, C.dim, 11, "right");
  }

  function plot(ctx, x, y, w, h, xmax, ymin, ymax, fn, color, markerT) {
    var zero = y + h - (0 - ymin) / (ymax - ymin) * h;
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(x, zero); ctx.lineTo(x + w, zero); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (var i = 0; i <= 120; i++) {
      var xx = xmax * i / 120;
      var yy = fn(xx);
      var px = x + i / 120 * w;
      var py = y + h - (clamp(yy, ymin, ymax) - ymin) / (ymax - ymin) * h;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    if (markerT !== undefined) {
      var mx = x + clamp(markerT / xmax, 0, 1) * w;
      var my = y + h - (clamp(fn(markerT), ymin, ymax) - ymin) / (ymax - ymin) * h;
      ball(ctx, mx, my, 4, color);
    }
    return zero;
  }

  var DEMOS = [
    /* 1 匀变速直线运动 */
    {
      id: "uniform", title: "匀变速直线运动", icon: "v–t",
      desc: "调节初速度、加速度与质量，观察运动过程与 v-t 图像；位移等于图线与时间轴围成的面积。",
      params: [
        { key: "v0", label: "初速度 v₀", min: 0, max: 20, step: 0.5, value: 8, unit: "m/s" },
        { key: "a", label: "加速度 a", min: -8, max: 8, step: 0.2, value: 2, unit: "m/s²" },
        { key: "m", label: "质量 m", min: 0.5, max: 10, step: 0.5, value: 2, unit: "kg" }
      ],
      formula: "v = v₀ + at　　x = v₀t + ½at²　　F合 = ma",
      metrics: function (p, t) {
        var tau = t % 8;
        var v = p.v0 + p.a * tau;
        var x = p.v0 * tau + 0.5 * p.a * tau * tau;
        return [
          { label: "当前速度 v", value: v, unit: "m/s" },
          { label: "当前位移 x", value: x, unit: "m" },
          { label: "加速度 a", value: p.a, unit: "m/s²" },
          { label: "合力 F", value: p.m * p.a, unit: "N" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var tau = t % 8;
        var x = p.v0 * tau + 0.5 * p.a * tau * tau;
        var v = p.v0 + p.a * tau;
        var span = Math.max(20, Math.abs(p.v0 * 8 + 0.5 * p.a * 64), Math.abs(x) * 1.1);
        var scale = (w - 180) / span;
        var trackY = h * 0.76;
        var x0 = 90;
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(50, trackY); ctx.lineTo(w - 40, trackY); ctx.stroke();
        for (var i = 0; i < 9; i++) {
          var gx = x0 + i / 8 * (w - 180);
          ctx.beginPath(); ctx.moveTo(gx, trackY); ctx.lineTo(gx, trackY + 8); ctx.stroke();
        }
        var px = clamp(x0 + x * scale, 55, w - 50);
        ctx.fillStyle = C.blue;
        ctx.fillRect(px - 19, trackY - 26, 38, 26);
        txt(ctx, "m", px, trackY - 40, C.blue, 14, "center");
        arrow(ctx, px, trackY - 14, px + clamp(v, -9, 9) * 10, trackY - 14, C.green, "v", 2.4);
        arrow(ctx, px, trackY - 4, px + clamp(p.a, -8, 8) * 8, trackY - 4, C.orange, "a", 1.8);
        txt(ctx, "t = " + num(tau, 2) + " s　x = " + num(x, 3) + " m", 52, 34, C.dim, 13);

        var gx0 = 70, gy0 = 92, gw = Math.min(360, w * 0.38), gh = Math.min(150, h * 0.27);
        var vmax = Math.max(10, Math.abs(p.v0 + p.a * 8) * 1.15, Math.abs(p.v0) * 1.15);
        var vmin = -vmax;
        axes(ctx, gx0, gy0, gw, gh, "t/s", "v");
        plot(ctx, gx0, gy0, gw, gh, 8, vmin, vmax, function (tt) { return p.v0 + p.a * tt; }, C.blue, tau);
        txt(ctx, "v-t 图像：斜率 = a，面积 = 位移", gx0 + gw / 2, gy0 - 16, C.dim, 12, "center");
      }
    },

    /* 2 平抛运动 */
    {
      id: "projectile", title: "平抛运动", icon: "↘",
      desc: "改变初速度、抛出高度和重力加速度，观察水平匀速与竖直自由落体两个分运动的合成。",
      params: [
        { key: "v0", label: "初速度 v₀", min: 1, max: 30, step: 0.5, value: 14, unit: "m/s" },
        { key: "h0", label: "抛出高度 h", min: 1, max: 30, step: 0.5, value: 12, unit: "m" },
        { key: "g", label: "重力加速度 g", min: 1, max: 20, step: 0.1, value: 9.8, unit: "m/s²" }
      ],
      formula: "x = v₀t　　y = ½gt²　　R = v₀√(2h/g)",
      metrics: function (p, t) {
        var T = Math.sqrt(2 * p.h0 / p.g);
        var tau = t % T;
        var x = p.v0 * tau, y = 0.5 * p.g * tau * tau;
        return [
          { label: "飞行时间 T", value: T, unit: "s" },
          { label: "水平射程 R", value: p.v0 * T, unit: "m" },
          { label: "当前水平位移", value: x, unit: "m" },
          { label: "当前下落高度", value: y, unit: "m" },
          { label: "落地速度", value: Math.sqrt(p.v0 * p.v0 + 2 * p.g * p.h0), unit: "m/s" },
          { label: "当前竖直速度", value: p.g * tau, unit: "m/s" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var T = Math.sqrt(2 * p.h0 / p.g), R = p.v0 * T;
        var scale = Math.min((w - 150) / (R * 1.12), (h * 0.74 - 70) / (p.h0 * 1.12));
        var ox = 70, ground = h * 0.84;
        ctx.strokeStyle = "rgba(255,255,255,0.3)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(40, ground); ctx.lineTo(w - 30, ground); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ox, ground + 8); ctx.lineTo(ox, ground - p.h0 * scale - 22); ctx.stroke();
        txt(ctx, "h = " + num(p.h0, 3) + " m", ox - 12, ground - p.h0 * scale / 2, C.dim, 12, "right");

        ctx.strokeStyle = "rgba(127,196,255,0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (var i = 0; i <= 80; i++) {
          var tt = T * i / 80;
          var xx = ox + p.v0 * tt * scale, yy = ground - 0.5 * p.g * tt * tt * scale;
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.stroke();
        var tau = t % T;
        var bx = ox + p.v0 * tau * scale, by = ground - 0.5 * p.g * tau * tau * scale;
        ball(ctx, bx, by, 9, C.blue, true);
        arrow(ctx, bx, by, bx + 62, by, C.green, "vₓ = " + num(p.v0, 2), 2);
        arrow(ctx, bx, by, bx, by + clamp(p.g * tau * scale * 0.35, 4, 120), C.orange, "vᵧ", 2);
        var vxLine = bx - 62;
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(vxLine, by); ctx.moveTo(bx, by); ctx.lineTo(bx, ground); ctx.stroke();
        ctx.setLineDash([]);
        txt(ctx, "t = " + num(tau, 2) + " s　/　T = " + num(T, 2) + " s", 52, 34, C.dim, 13);
        txt(ctx, "射程 R = " + num(R, 3) + " m", ox + R * scale - 4, ground + 22, C.blue, 13, "right");
      }
    },

    /* 3 圆周运动 */
    {
      id: "circular", title: "圆周运动", icon: "◎",
      desc: "调节半径、角速度与质量，观察线速度与向心力的方向始终如何变化。",
      params: [
        { key: "r", label: "半径 r", min: 0.5, max: 5, step: 0.1, value: 2, unit: "m" },
        { key: "omega", label: "角速度 ω", min: 0.5, max: 6, step: 0.1, value: 2.4, unit: "rad/s" },
        { key: "m", label: "质量 m", min: 0.5, max: 5, step: 0.1, value: 1, unit: "kg" }
      ],
      formula: "v = ωr　　aₙ = ω²r　　Fₙ = mω²r　　T = 2π/ω",
      metrics: function (p) {
        return [
          { label: "线速度 v", value: p.omega * p.r, unit: "m/s" },
          { label: "向心加速度", value: p.omega * p.omega * p.r, unit: "m/s²" },
          { label: "向心力 Fₙ", value: p.m * p.omega * p.omega * p.r, unit: "N" },
          { label: "周期 T", value: 2 * PI / p.omega, unit: "s" },
          { label: "转速 n", value: p.omega / (2 * PI), unit: "r/s" },
          { label: "频率 f", value: p.omega / (2 * PI), unit: "Hz" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.34;
        ctx.strokeStyle = "rgba(127,196,255,0.4)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.setLineDash([5, 6]);
        ctx.beginPath(); ctx.moveTo(cx - R - 30, cy); ctx.lineTo(cx + R + 30, cy);
        ctx.moveTo(cx, cy - R - 30); ctx.lineTo(cx, cy + R + 30); ctx.stroke();
        ctx.setLineDash([]);
        ball(ctx, cx, cy, 13, C.orange, true);
        txt(ctx, "O", cx - 18, cy - 20, C.orange, 14);
        var a = p.omega * t;
        var bx = cx + R * Math.cos(a), by = cy + R * Math.sin(a);
        ball(ctx, bx, by, 11, C.blue, true);
        var tx = -Math.sin(a), ty = Math.cos(a);
        arrow(ctx, bx, by, bx + tx * 100, by + ty * 100, C.green, "v", 2.4);
        arrow(ctx, bx, by, bx - Math.cos(a) * 96, by - Math.sin(a) * 96, C.red, "Fₙ", 2.4);
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(bx, by); ctx.stroke();
        txt(ctx, "ω = " + num(p.omega, 3) + " rad/s　θ = " + num((a * 180 / PI) % 360, 3) + "°", 40, 34, C.dim, 13);
        txt(ctx, "向心力始终指向圆心，只改变速度方向", 40, h - 34, C.dim, 13);
      }
    },

    /* 4 斜面与牛顿第二定律 */
    {
      id: "incline", title: "斜面上的牛顿第二定律", icon: "△",
      desc: "调节质量、倾角与动摩擦因数，观察受力分解和加速度如何变化。",
      params: [
        { key: "m", label: "质量 m", min: 1, max: 20, step: 0.5, value: 5, unit: "kg" },
        { key: "theta", label: "倾角 θ", min: 5, max: 60, step: 1, value: 30, unit: "°" },
        { key: "mu", label: "动摩擦因数 μ", min: 0, max: 1, step: 0.01, value: 0.2, unit: "" }
      ],
      formula: "a = g(sinθ − μcosθ)　　N = mgcosθ　　f = μN",
      metrics: function (p) {
        var th = p.theta * PI / 180;
        var a = Math.max(0, 9.8 * (Math.sin(th) - p.mu * Math.cos(th)));
        var N = p.m * 9.8 * Math.cos(th);
        return [
          { label: "加速度 a", value: a, unit: "m/s²" },
          { label: "支持力 N", value: N, unit: "N" },
          { label: "滑动摩擦力 f", value: p.mu * N, unit: "N" },
          { label: "重力分量 mgsinθ", value: p.m * 9.8 * Math.sin(th), unit: "N" },
          { label: "合力 F", value: p.m * a, unit: "N" },
          { label: "重力 G", value: p.m * 9.8, unit: "N" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var th = p.theta * PI / 180;
        var a = Math.max(0, 9.8 * (Math.sin(th) - p.mu * Math.cos(th)));
        var L = Math.min(w * 0.62, 520);
        var ox = 70, oy = h * 0.78;
        var ex = ox + L, ey = oy - L * Math.tan(th);
        if (ey < 80) { ey = 80; }
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ox, oy); ctx.lineTo(ex, ey); ctx.lineTo(ox, oy); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, oy); ctx.stroke();
        var tau = t % 5;
        var s = Math.min(0.5 * a * tau * tau, L * 0.82);
        var ux = Math.cos(th), uy = -Math.sin(th);
        var bx = ox + (L * 0.12 + s) * ux, by = oy + (L * 0.12 + s) * uy;
        ctx.save();
        ctx.translate(bx, by); ctx.rotate(-th);
        ctx.fillStyle = C.blue;
        ctx.fillRect(-24, -30, 48, 30);
        ctx.restore();
        arrow(ctx, bx, by - 16, bx, by - 16 + 76, C.orange, "mg", 2);
        arrow(ctx, bx, by - 16, bx + Math.sin(th) * 66, by - 16 - Math.cos(th) * 66, C.green, "N", 2);
        arrow(ctx, bx, by - 16, bx - ux * 74, by - uy * 74, C.red, "f", 2);
        arrow(ctx, bx, by - 28, bx + ux * 90, by + uy * 90, C.yellow, "mgsinθ", 2);
        txt(ctx, "θ = " + p.theta + "°　μ = " + num(p.mu, 2) + "　a = " + num(a, 3) + " m/s²", 40, 34, C.dim, 13);
        txt(ctx, "当 mgsinθ ≤ μmgcosθ 时物体静止，a = 0", 40, h - 34, C.dim, 13);
      }
    },

    /* 5 万有引力与卫星 */
    {
      id: "orbit", title: "万有引力与卫星运动", icon: "☉",
      desc: "改变中心天体质量和轨道半径，观察卫星速度、周期与轨道半径的关系。",
      params: [
        { key: "M", label: "中心天体质量", min: 0.5, max: 12, step: 0.1, value: 5.97, unit: "×10²⁴kg" },
        { key: "r", label: "轨道半径 r", min: 5, max: 50, step: 0.5, value: 15, unit: "×10⁶m" }
      ],
      formula: "v = √(GM/r)　　T = 2π√(r³/GM)　　a = GM/r²",
      metrics: function (p) {
        var G = 6.67e-11, M = p.M * 1e24, r = p.r * 1e6;
        var v = Math.sqrt(G * M / r);
        return [
          { label: "线速度 v", value: v / 1000, unit: "km/s" },
          { label: "周期 T", value: 2 * PI * r / v / 3600, unit: "h" },
          { label: "向心加速度", value: v * v / r, unit: "m/s²" },
          { label: "GM", value: G * M, unit: "m³/s²" },
          { label: "引力常数 G", value: G, unit: "N·m²/kg²" },
          { label: "轨道周长", value: 2 * PI * r / 1e6, unit: "×10⁶m" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.33;
        var g = ctx.createRadialGradient(cx, cy, 5, cx, cy, 62);
        g.addColorStop(0, "#fff2c8"); g.addColorStop(0.45, C.orange); g.addColorStop(1, "rgba(255,181,107,0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, 62, 0, PI * 2); ctx.fill();
        ball(ctx, cx, cy, 24, C.orange, true);
        txt(ctx, "M", cx, cy + 40, C.orange, 13, "center");
        ctx.strokeStyle = "rgba(127,196,255,0.4)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, PI * 2); ctx.stroke();
        var omegaVis = 0.25 + 0.6 * Math.sqrt(5.97 / p.M) * Math.pow(15 / p.r, 1.5);
        var a = omegaVis * t;
        var bx = cx + R * Math.cos(a), by = cy + R * Math.sin(a);
        ball(ctx, bx, by, 9, C.blue, true);
        arrow(ctx, bx, by, bx - Math.cos(a) * 70, by - Math.sin(a) * 70, C.red, "F引", 2);
        arrow(ctx, bx, by, bx - Math.sin(a) * 76, by + Math.cos(a) * 76, C.green, "v", 2);
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = "rgba(255,255,255,0.16)";
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(bx, by); ctx.stroke();
        ctx.setLineDash([]);
        txt(ctx, "M = " + num(p.M, 3) + " ×10²⁴ kg　r = " + num(p.r, 3) + " ×10⁶ m", 40, 34, C.dim, 13);
        txt(ctx, "r 越大 → v 越小、T 越长", 40, h - 34, C.dim, 13);
      }
    },

    /* 6 机械能守恒 */
    {
      id: "energy", title: "机械能守恒", icon: "⇅",
      desc: "物体自由下落时重力势能转化为动能，柱状图实时显示两种能量及其总量。",
      params: [
        { key: "m", label: "质量 m", min: 0.5, max: 10, step: 0.5, value: 2, unit: "kg" },
        { key: "h0", label: "初始高度 h", min: 1, max: 30, step: 0.5, value: 15, unit: "m" },
        { key: "v0", label: "初速度 v₀", min: 0, max: 15, step: 0.5, value: 0, unit: "m/s" }
      ],
      formula: "Eₚ = mgh　　Eₖ = ½mv²　　E = Eₚ + Eₖ = 常量",
      metrics: function (p, t) {
        var T = Math.sqrt(2 * p.h0 / 9.8);
        var tau = t % T;
        var y = Math.max(0, p.h0 - 0.5 * 9.8 * tau * tau);
        var vy = Math.min(9.8 * tau, Math.sqrt(2 * 9.8 * p.h0));
        var v = Math.sqrt(p.v0 * p.v0 + vy * vy);
        return [
          { label: "重力势能 Eₚ", value: p.m * 9.8 * y, unit: "J" },
          { label: "动能 Eₖ", value: 0.5 * p.m * v * v, unit: "J" },
          { label: "机械能总量 E", value: p.m * 9.8 * p.h0 + 0.5 * p.m * p.v0 * p.v0, unit: "J" },
          { label: "当前高度 h", value: y, unit: "m" },
          { label: "当前速率 v", value: v, unit: "m/s" },
          { label: "落地时间", value: T, unit: "s" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var T = Math.sqrt(2 * p.h0 / 9.8), tau = t % T;
        var y = Math.max(0, p.h0 - 0.5 * 9.8 * tau * tau);
        var vy = 9.8 * tau;
        var v = Math.sqrt(p.v0 * p.v0 + vy * vy);
        var ground = h * 0.84, top = 70;
        var scale = (ground - top) / p.h0;
        var bx = w * 0.23, by = ground - y * scale;
        ctx.strokeStyle = "rgba(255,255,255,0.32)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(40, ground); ctx.lineTo(w - 40, ground); ctx.stroke();
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(bx, top); ctx.lineTo(bx, ground); ctx.stroke();
        ctx.setLineDash([]);
        ball(ctx, bx, by, 11, C.blue, true);
        arrow(ctx, bx, by, bx, by + 62, C.orange, "v", 2);
        txt(ctx, "h = " + num(y, 3) + " m", bx + 20, by, C.dim, 12);

        var Emax = p.m * 9.8 * p.h0 + 0.5 * p.m * p.v0 * p.v0;
        var Ep = p.m * 9.8 * y, Ek = 0.5 * p.m * v * v;
        var barX = w * 0.55, barW = 64, barH = h * 0.48, baseY = ground;
        ctx.strokeStyle = C.axis;
        ctx.beginPath(); ctx.moveTo(barX - 10, baseY); ctx.lineTo(barX + barW * 3 + 16, baseY); ctx.stroke();
        function bar(x, val, color, label) {
          var bh = barH * clamp(val / Emax, 0, 1);
          ctx.fillStyle = color;
          ctx.fillRect(x, baseY - bh, barW, bh);
          txt(ctx, label, x + barW / 2, baseY - bh - 14, color, 12, "center");
          txt(ctx, num(val, 3) + " J", x + barW / 2, baseY + 18, C.dim, 11, "center");
        }
        bar(barX, Ep, C.blue, "Eₚ");
        bar(barX + barW + 18, Ek, C.orange, "Eₖ");
        bar(barX + 2 * (barW + 18), Ep + Ek, C.green, "E总");
        txt(ctx, "只有重力做功 → 机械能守恒", 40, 34, C.dim, 13);
      }
    },

    /* 7 单摆 */
    {
      id: "pendulum", title: "单摆与简谐运动", icon: "◠",
      desc: "调节摆长、振幅和重力加速度，比较小摆角下的周期公式与角位移曲线。",
      params: [
        { key: "L", label: "摆长 L", min: 0.2, max: 3, step: 0.05, value: 1, unit: "m" },
        { key: "theta0", label: "初始摆角 θ₀", min: 5, max: 45, step: 1, value: 18, unit: "°" },
        { key: "g", label: "重力加速度 g", min: 1, max: 20, step: 0.1, value: 9.8, unit: "m/s²" }
      ],
      formula: "T = 2π√(L/g)　　θ = θ₀cos(2πt/T)",
      metrics: function (p, t) {
        var T = 2 * PI * Math.sqrt(p.L / p.g);
        var th = p.theta0 * Math.cos(2 * PI * t / T);
        return [
          { label: "周期 T", value: T, unit: "s" },
          { label: "频率 f", value: 1 / T, unit: "Hz" },
          { label: "当前摆角 θ", value: th, unit: "°" },
          { label: "最大角速度", value: p.theta0 * PI / 180 * 2 * PI / T, unit: "rad/s" },
          { label: "摆长 L", value: p.L, unit: "m" },
          { label: "重力 g", value: p.g, unit: "m/s²" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var T = 2 * PI * Math.sqrt(p.L / p.g);
        var th = p.theta0 * Math.cos(2 * PI * t / T) * PI / 180;
        var px = w * 0.31, py = 66, len = Math.min(h * 0.52, 340);
        ctx.strokeStyle = "rgba(255,255,255,0.28)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px - 80, py); ctx.lineTo(px + 80, py); ctx.stroke();
        ctx.fillStyle = C.orange;
        ctx.beginPath(); ctx.arc(px, py, 6, 0, PI * 2); ctx.fill();
        var bx = px + len * Math.sin(th), by = py + len * Math.cos(th);
        ctx.strokeStyle = C.text;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
        ball(ctx, bx, by, 12, C.blue, true);
        ctx.strokeStyle = "rgba(127,196,255,0.25)";
        ctx.beginPath(); ctx.arc(px, py, len, -p.theta0 * PI / 180, p.theta0 * PI / 180); ctx.stroke();
        arrow(ctx, bx, by, bx - Math.sin(th) * 70, by - Math.cos(th) * 70, C.orange, "T−mg", 1.8);

        var gx = w * 0.56, gy = 86, gw = w * 0.36, gh = h * 0.42;
        axes(ctx, gx, gy, gw, gh, "t/s", "θ");
        plot(ctx, gx, gy, gw, gh, 3 * T, -p.theta0 * 1.15, p.theta0 * 1.15,
          function (tt) { return p.theta0 * Math.cos(2 * PI * tt / T); }, C.green, t % (3 * T));
        txt(ctx, "θ-t 图像", gx + gw / 2, gy - 18, C.dim, 12, "center");
        txt(ctx, "T = " + num(T, 3) + " s（小角度近似，与振幅和质量无关）", 40, 34, C.dim, 13);
      }
    },

    /* 8 机械波 */
    {
      id: "wave", title: "机械波的形成与传播", icon: "∿",
      desc: "调节振幅、频率与波速，观察波形传播、质点振动以及波长的变化。",
      params: [
        { key: "A", label: "振幅 A", min: 0.1, max: 2, step: 0.05, value: 0.7, unit: "m" },
        { key: "f", label: "频率 f", min: 0.2, max: 5, step: 0.1, value: 1.2, unit: "Hz" },
        { key: "v", label: "波速 v", min: 0.5, max: 10, step: 0.1, value: 3, unit: "m/s" }
      ],
      formula: "λ = v/f　　y = A sin 2π(x/λ − ft)　　T = 1/f",
      metrics: function (p) {
        return [
          { label: "波长 λ", value: p.v / p.f, unit: "m" },
          { label: "周期 T", value: 1 / p.f, unit: "s" },
          { label: "角频率 ω", value: 2 * PI * p.f, unit: "rad/s" },
          { label: "波数 k", value: 2 * PI * p.f / p.v, unit: "rad/m" },
          { label: "振幅 A", value: p.A, unit: "m" },
          { label: "波速 v", value: p.v, unit: "m/s" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var lambda = p.v / p.f;
        var xmax = Math.max(lambda * 2.4, 1);
        var mid = h * 0.5, amp = Math.min(h * 0.29, 150);
        var x0 = 54, gw = w - 100;
        ctx.strokeStyle = C.axis;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x0, mid); ctx.lineTo(x0 + gw, mid); ctx.stroke();
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (var i = 0; i <= 220; i++) {
          var xx = xmax * i / 220;
          var yy = mid - Math.sin(2 * PI * (xx / lambda - p.f * t)) * amp;
          var px = x0 + i / 220 * gw;
          if (i === 0) ctx.moveTo(px, yy); else ctx.lineTo(px, yy);
        }
        ctx.stroke();
        for (var k = 0; k <= 24; k++) {
          var xm = xmax * k / 24;
          var px2 = x0 + k / 24 * gw;
          var py2 = mid - Math.sin(2 * PI * (xm / lambda - p.f * t)) * amp;
          ball(ctx, px2, py2, 3.6, C.green);
          ctx.strokeStyle = "rgba(126,224,163,0.28)";
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(px2, mid); ctx.lineTo(px2, py2); ctx.stroke();
        }
        var lx = x0 + gw * 0.55;
        var lw = gw * lambda / xmax;
        arrow(ctx, lx, mid + amp + 34, lx + lw, mid + amp + 34, C.orange, "λ = " + num(lambda, 3) + " m", 2);
        txt(ctx, "质点只在平衡位置附近振动，波形向右传播", 40, 34, C.dim, 13);
        txt(ctx, "v = λf（波速由介质决定，频率由波源决定）", 40, h - 32, C.dim, 13);
      }
    },

    /* 9 光的折射 */
    {
      id: "optics", title: "光的折射与全反射", icon: "∠",
      desc: "改变两种介质的折射率与入射角，观察折射角变化及全反射临界条件。",
      params: [
        { key: "n1", label: "入射介质 n₁", min: 1, max: 2, step: 0.01, value: 1, unit: "" },
        { key: "n2", label: "折射介质 n₂", min: 1, max: 2, step: 0.01, value: 1.5, unit: "" },
        { key: "theta1", label: "入射角 θ₁", min: 5, max: 80, step: 1, value: 35, unit: "°" },
        { key: "lambda", label: "真空波长 λ", min: 380, max: 750, step: 5, value: 550, unit: "nm" }
      ],
      formula: "n₁sinθ₁ = n₂sinθ₂　　sinC = n₂/n₁（n₁ > n₂）",
      metrics: function (p) {
        var s = p.n1 / p.n2 * Math.sin(p.theta1 * PI / 180);
        var tir = s > 1;
        var th2 = tir ? null : Math.asin(s) * 180 / PI;
        var critical = p.n1 > p.n2 ? Math.asin(p.n2 / p.n1) * 180 / PI : null;
        return [
          { label: "折射角 θ₂", value: tir ? "全反射" : th2, unit: tir ? "" : "°" },
          { label: "临界角 C", value: critical === null ? "无" : critical, unit: critical === null ? "" : "°" },
          { label: "相对折射率", value: p.n2 / p.n1, unit: "" },
          { label: "光频率", value: 3e8 / (p.lambda * 1e-9) / 1e14, unit: "×10¹⁴Hz" },
          { label: "介质中波速", value: 3e8 / p.n2 / 1e8, unit: "×10⁸m/s" },
          { label: "真空波长", value: p.lambda, unit: "nm" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var mid = h * 0.52, cx = w * 0.52;
        ctx.fillStyle = "rgba(127,196,255,0.05)";
        ctx.fillRect(0, 0, w, mid);
        ctx.fillStyle = "rgba(255,181,107,0.06)";
        ctx.fillRect(0, mid, w, h - mid);
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath(); ctx.moveTo(cx, 40); ctx.lineTo(cx, h - 40); ctx.stroke();
        ctx.setLineDash([]);
        txt(ctx, "n₁ = " + num(p.n1, 3), w - 24, mid - 22, C.blue, 13, "right");
        txt(ctx, "n₂ = " + num(p.n2, 3), w - 24, mid + 22, C.orange, 13, "right");
        txt(ctx, "法线", cx + 8, 52, C.dim, 12);
        var s = p.n1 / p.n2 * Math.sin(p.theta1 * PI / 180);
        var tir = s > 1;
        var th1 = p.theta1 * PI / 180;
        var th2 = tir ? null : Math.asin(s);
        var L = Math.min(w * 0.44, h * 0.5);
        var col = colorFromLambda(p.lambda);
        arrow(ctx, cx - L * Math.sin(th1), mid - L * Math.cos(th1), cx, mid, col, "入射光", 2.6);
        if (tir) {
          arrow(ctx, cx, mid, cx + L * Math.sin(th1), mid - L * Math.cos(th1), col, "全反射", 2.6);
          txt(ctx, "θ₁ > C，发生全反射", cx, mid + 62, C.red, 15, "center");
        } else {
          arrow(ctx, cx, mid, cx + L * Math.sin(th2), mid + L * Math.cos(th2), col, "折射光", 2.6);
          arrow(ctx, cx, mid, cx + L * Math.sin(th1), mid - L * Math.cos(th1), col, "反射光", 1.6);
        }
        txt(ctx, "θ₁ = " + p.theta1 + "°", cx - 86, mid - 60, C.text, 13);
        if (!tir) txt(ctx, "θ₂ = " + num(th2 * 180 / PI, 3) + "°", cx + 86, mid + 70, C.text, 13);
      }
    },

    /* 10 碰撞与动量守恒 */
    {
      id: "momentum", title: "一维碰撞与动量守恒", icon: "⇄",
      desc: "调节两滑块质量、初速度与恢复系数，观察碰撞前后速度与动量的变化。",
      params: [
        { key: "m1", label: "滑块 1 质量", min: 0.5, max: 10, step: 0.5, value: 2, unit: "kg" },
        { key: "m2", label: "滑块 2 质量", min: 0.5, max: 10, step: 0.5, value: 3, unit: "kg" },
        { key: "v1", label: "滑块 1 初速", min: -10, max: 10, step: 0.5, value: 6, unit: "m/s" },
        { key: "v2", label: "滑块 2 初速", min: -10, max: 10, step: 0.5, value: 0, unit: "m/s" },
        { key: "e", label: "恢复系数 e", min: 0, max: 1, step: 0.05, value: 1, unit: "" }
      ],
      formula: "m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′　　e = (v₂′−v₁′)/(v₁−v₂)",
      metrics: function (p) {
        var d = p.m1 + p.m2;
        var v1p = ((p.m1 - p.e * p.m2) * p.v1 + (1 + p.e) * p.m2 * p.v2) / d;
        var v2p = ((p.m2 - p.e * p.m1) * p.v2 + (1 + p.e) * p.m1 * p.v1) / d;
        return [
          { label: "碰前总动量", value: p.m1 * p.v1 + p.m2 * p.v2, unit: "kg·m/s" },
          { label: "碰后总动量", value: p.m1 * v1p + p.m2 * v2p, unit: "kg·m/s" },
          { label: "滑块1 碰后速度", value: v1p, unit: "m/s" },
          { label: "滑块2 碰后速度", value: v2p, unit: "m/s" },
          { label: "碰前动能", value: 0.5 * p.m1 * p.v1 * p.v1 + 0.5 * p.m2 * p.v2 * p.v2, unit: "J" },
          { label: "碰后动能", value: 0.5 * p.m1 * v1p * v1p + 0.5 * p.m2 * v2p * v2p, unit: "J" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var d = p.m1 + p.m2;
        var v1p = ((p.m1 - p.e * p.m2) * p.v1 + (1 + p.e) * p.m2 * p.v2) / d;
        var v2p = ((p.m2 - p.e * p.m1) * p.v2 + (1 + p.e) * p.m1 * p.v1) / d;
        var trackY = h * 0.66;
        ctx.strokeStyle = "rgba(255,255,255,0.3)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(40, trackY); ctx.lineTo(w - 40, trackY); ctx.stroke();
        var phase = (t % 6) / 6;
        var s1 = p.v1 >= p.v2 ? -1 : 1;
        var center = w / 2;
        var gap = 130;
        var x1, x2, u1, u2;
        if (phase < 0.42) {
          var k = phase / 0.42;
          x1 = center - gap + (p.v1 * k * 1.3) * 26 * (s1 === -1 ? 1 : -1);
          x2 = center + gap + (p.v2 * k * 1.3) * 26 * (s1 === -1 ? 1 : -1);
          u1 = p.v1; u2 = p.v2;
        } else {
          var k2 = (phase - 0.42) / 0.58;
          x1 = center - 26 + v1p * k2 * 90;
          x2 = center + 26 + v2p * k2 * 90;
          u1 = v1p; u2 = v2p;
        }
        x1 = clamp(x1, 60, w - 60); x2 = clamp(x2, 60, w - 60);
        function cart(x, mass, vel, color, name) {
          var cw = 46 + mass * 3, ch = 40;
          ctx.fillStyle = color;
          ctx.fillRect(x - cw / 2, trackY - ch, cw, ch);
          ctx.fillStyle = "#0d1620";
          ctx.beginPath(); ctx.arc(x - cw / 4, trackY + 6, 7, 0, PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(x + cw / 4, trackY + 6, 7, 0, PI * 2); ctx.fill();
          txt(ctx, name + " " + num(mass, 2) + "kg", x, trackY - ch - 16, color, 12, "center");
          if (Math.abs(vel) > 0.05) arrow(ctx, x, trackY - ch / 2, x + clamp(vel, -10, 10) * 8, trackY - ch / 2, color, "v=" + num(vel, 2), 2);
        }
        cart(x1, p.m1, u1, C.blue, "1");
        cart(x2, p.m2, u2, C.orange, "2");
        txt(ctx, phase < 0.42 ? "碰撞前" : "碰撞后　e = " + num(p.e, 2), 40, 34, C.dim, 14);
        txt(ctx, "系统合外力为零时，总动量守恒；弹性碰撞还守恒动能", 40, h - 34, C.dim, 13);
      }
    },

    /* 11 库仑力 */
    {
      id: "coulomb", title: "库仑定律与电场强度", icon: "⊕",
      desc: "调节两个点电荷的电荷量与间距，观察库仑力方向和电场强度的变化。",
      params: [
        { key: "q1", label: "电荷 q₁", min: -10, max: 10, step: 0.5, value: 6, unit: "μC" },
        { key: "q2", label: "电荷 q₂", min: -10, max: 10, step: 0.5, value: -4, unit: "μC" },
        { key: "r", label: "间距 r", min: 0.1, max: 2, step: 0.05, value: 0.6, unit: "m" }
      ],
      formula: "F = kq₁q₂/r²　　E = k|q|/r²　　k = 9.0×10⁹ N·m²/C²",
      metrics: function (p) {
        var k = 9e9, f = k * p.q1 * 1e-6 * p.q2 * 1e-6 / (p.r * p.r);
        return [
          { label: "库仑力 F", value: Math.abs(f), unit: "N" },
          { label: "作用性质", value: f > 0 ? "排斥" : "吸引", unit: "" },
          { label: "q₁ 处场强", value: k * Math.abs(p.q2) * 1e-6 / (p.r * p.r), unit: "N/C" },
          { label: "q₂ 处场强", value: k * Math.abs(p.q1) * 1e-6 / (p.r * p.r), unit: "N/C" },
          { label: "电荷量 q₁", value: p.q1, unit: "μC" },
          { label: "电荷量 q₂", value: p.q2, unit: "μC" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var y = h * 0.52, x1 = w * 0.32, x2 = w * 0.68;
        var len = (x2 - x1) * clamp(p.r / 2, 0.18, 1);
        x1 = w / 2 - len / 2; x2 = w / 2 + len / 2;
        ctx.strokeStyle = "rgba(255,255,255,0.2)";
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
        ctx.setLineDash([]);
        var attract = p.q1 * p.q2 < 0;
        ball(ctx, x1, y, 17, p.q1 >= 0 ? C.red : C.blue, true);
        ball(ctx, x2, y, 17, p.q2 >= 0 ? C.red : C.blue, true);
        txt(ctx, (p.q1 >= 0 ? "+" : "") + p.q1 + " μC", x1, y - 40, C.text, 13, "center");
        txt(ctx, (p.q2 >= 0 ? "+" : "") + p.q2 + " μC", x2, y - 40, C.text, 13, "center");
        for (var i = 1; i <= 3; i++) {
          var rr = 40 + i * 26 + (t * 22) % 26;
          ctx.strokeStyle = "rgba(127,196,255," + (0.16 - i * 0.035) + ")";
          ctx.beginPath(); ctx.arc(x1, y, rr, 0, PI * 2); ctx.stroke();
        }
        var f = 9e9 * p.q1 * 1e-6 * p.q2 * 1e-6 / (p.r * p.r);
        var dir = f > 0 ? 1 : -1;
        arrow(ctx, x1 + dir * 26, y - 8, x1 + dir * 100, y - 8, C.orange, "F₁₂", 2.4);
        arrow(ctx, x2 - dir * 26, y + 8, x2 - dir * 100, y + 8, C.green, "F₂₁", 2.4);
        txt(ctx, attract ? "异种电荷相互吸引" : "同种电荷相互排斥", w / 2, h - 48, attract ? C.green : C.red, 15, "center");
        txt(ctx, "r = " + num(p.r, 3) + " m　F ∝ 1/r²", 40, 34, C.dim, 13);
      }
    },

    /* 12 电路 */
    {
      id: "circuit", title: "串联电路与欧姆定律", icon: "⌁",
      desc: "改变电源电压与两个电阻，观察串联分压、电流与功率，动画中的圆点表示电荷定向移动。",
      params: [
        { key: "U", label: "电源电压 U", min: 1, max: 24, step: 0.5, value: 12, unit: "V" },
        { key: "R1", label: "电阻 R₁", min: 1, max: 100, step: 1, value: 20, unit: "Ω" },
        { key: "R2", label: "电阻 R₂", min: 1, max: 100, step: 1, value: 30, unit: "Ω" }
      ],
      formula: "I = U/(R₁+R₂)　　U₁ = IR₁　　U₂ = IR₂　　P = UI",
      metrics: function (p) {
        var I = p.U / (p.R1 + p.R2);
        return [
          { label: "电流 I", value: I, unit: "A" },
          { label: "R₁ 电压", value: I * p.R1, unit: "V" },
          { label: "R₂ 电压", value: I * p.R2, unit: "V" },
          { label: "总功率 P", value: p.U * I, unit: "W" },
          { label: "R₁ 功率", value: I * I * p.R1, unit: "W" },
          { label: "总电阻", value: p.R1 + p.R2, unit: "Ω" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var I = p.U / (p.R1 + p.R2);
        var x0 = w * 0.18, x1 = w * 0.82, y0 = h * 0.28, y1 = h * 0.72;
        ctx.strokeStyle = "rgba(255,255,255,0.55)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y0);
        ctx.stroke();
        ctx.strokeStyle = C.axis;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x0, y0 + 40); ctx.lineTo(x0, y1 - 40); ctx.stroke();
        txt(ctx, "U = " + num(p.U, 3) + " V", x0 - 12, (y0 + y1) / 2, C.orange, 13, "right");
        function zigzag(xa, ya, xb, yb, color, label, offset) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          var dx = xb - xa, dy = yb - ya, n = 7;
          for (var i = 0; i <= n; i++) {
            var f = i / n;
            var px = xa + dx * f, py = ya + dy * f;
            if (i > 0 && i < n) {
              if (Math.abs(dx) > Math.abs(dy)) py += (i % 2 ? -1 : 1) * 13;
              else px += (i % 2 ? -1 : 1) * 13;
            }
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          txt(ctx, label, (xa + xb) / 2 + offset[0], (ya + yb) / 2 + offset[1], color, 13, "center");
        }
        zigzag(x0 + (x1 - x0) * 0.28, y0, x0 + (x1 - x0) * 0.62, y0, C.blue, "R₁ = " + p.R1 + "Ω", [0, -22]);
        zigzag(x1, y0 + (y1 - y0) * 0.3, x1, y0 + (y1 - y0) * 0.68, C.green, "R₂ = " + p.R2 + "Ω", [58, 0]);
        var perimeter = 2 * ((x1 - x0) + (y1 - y0));
        for (var k = 0; k < 18; k++) {
          var d = ((k / 18 + t * 0.06 * clamp(I, 0.1, 1.6)) % 1) * perimeter;
          var px, py;
          if (d < x1 - x0) { px = x0 + d; py = y0; }
          else if (d < (x1 - x0) + (y1 - y0)) { px = x1; py = y0 + d - (x1 - x0); }
          else if (d < 2 * (x1 - x0) + (y1 - y0)) { px = x1 - (d - (x1 - x0) - (y1 - y0)); py = y1; }
          else { px = x0; py = y1 - (d - 2 * (x1 - x0) - (y1 - y0)); }
          ball(ctx, px, py, 3.4, C.yellow);
        }
        txt(ctx, "I = " + num(I, 3) + " A　串联分压：U₁:U₂ = R₁:R₂", 40, 34, C.dim, 13);
        txt(ctx, "电流处处相等，电荷定向移动形成电流", 40, h - 34, C.dim, 13);
      }
    },

    /* 13 电磁感应 */
    {
      id: "induction", title: "导体切割磁感线", icon: "⊗",
      desc: "调节磁感应强度、导体长度、运动速度和电阻，观察感应电动势、电流与安培力。",
      params: [
        { key: "B", label: "磁感应强度 B", min: 0.1, max: 2, step: 0.05, value: 0.8, unit: "T" },
        { key: "L", label: "导体长度 L", min: 0.1, max: 1, step: 0.05, value: 0.5, unit: "m" },
        { key: "v", label: "运动速度 v", min: 0.1, max: 5, step: 0.1, value: 2, unit: "m/s" },
        { key: "R", label: "回路电阻 R", min: 0.5, max: 20, step: 0.5, value: 5, unit: "Ω" }
      ],
      formula: "ε = BLv　　I = ε/R　　F安 = BIL　　P = I²R",
      metrics: function (p) {
        var emf = p.B * p.L * p.v, I = emf / p.R;
        return [
          { label: "感应电动势 ε", value: emf, unit: "V" },
          { label: "感应电流 I", value: I, unit: "A" },
          { label: "安培力 F", value: p.B * I * p.L, unit: "N" },
          { label: "电功率 P", value: I * I * p.R, unit: "W" },
          { label: "外力功率", value: p.B * I * p.L * p.v, unit: "W" },
          { label: "磁通变化率", value: emf, unit: "Wb/s" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var yTop = h * 0.3, yBot = h * 0.74, x0 = 80, x1 = w - 90;
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x0, yTop); ctx.lineTo(x1, yTop); ctx.moveTo(x0, yBot); ctx.lineTo(x1, yBot); ctx.stroke();
        for (var i = 0; i < 8; i++) {
          for (var j = 0; j < 3; j++) {
            var xx = x0 + 40 + i * 62, yy = yTop + 36 + j * 60;
            ctx.strokeStyle = "rgba(201,166,255,0.38)";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(xx - 7, yy - 7); ctx.lineTo(xx + 7, yy + 7);
            ctx.moveTo(xx + 7, yy - 7); ctx.lineTo(xx - 7, yy + 7);
            ctx.stroke();
          }
        }
        txt(ctx, "B 垂直纸面向里 (⊗)", x0 + 12, yTop - 22, C.purple, 13);
        var period = (x1 - x0 - 100) / 80;
        var phase = (t * clamp(p.v, 0.2, 5) * 0.22) % period;
        var rx = x0 + 60 + phase * 80;
        ctx.strokeStyle = C.orange;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(rx, yTop); ctx.lineTo(rx, yBot); ctx.stroke();
        arrow(ctx, rx, (yTop + yBot) / 2 - 46, rx + 82, (yTop + yBot) / 2 - 46, C.green, "v", 2.4);
        arrow(ctx, rx, (yTop + yBot) / 2 + 44, rx - 72, (yTop + yBot) / 2 + 44, C.red, "F安", 2.2);
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x0, yTop); ctx.lineTo(x0, yBot); ctx.stroke();
        txt(ctx, "R = " + num(p.R, 3) + "Ω", x0 - 12, (yTop + yBot) / 2, C.blue, 13, "right");
        txt(ctx, "ε = BLv = " + num(p.B * p.L * p.v, 3) + " V　I = " + num(p.B * p.L * p.v / p.R, 3) + " A", 40, 34, C.dim, 13);
        txt(ctx, "感应电流的效果总是阻碍引起感应电流的原因（楞次定律）", 40, h - 34, C.dim, 13);
      }
    },

    /* 14 磁场中的带电粒子 */
    {
      id: "magnetic", title: "带电粒子在匀强磁场中的运动", icon: "⊙",
      desc: "调节电荷量、速度、磁感应强度和质量，观察洛伦兹力如何使粒子做匀速圆周运动。",
      params: [
        { key: "q", label: "电荷量 q", min: 1, max: 10, step: 1, value: 2, unit: "e" },
        { key: "v", label: "速度 v", min: 0.1, max: 10, step: 0.1, value: 3, unit: "×10⁶m/s" },
        { key: "B", label: "磁感应强度 B", min: 0.01, max: 2, step: 0.01, value: 0.5, unit: "T" },
        { key: "m", label: "质量 m", min: 0.5, max: 20, step: 0.5, value: 1, unit: "×10⁻²⁷kg" }
      ],
      formula: "r = mv/(qB)　　ω = qB/m　　T = 2πm/(qB)",
      metrics: function (p) {
        var q = p.q * 1.602e-19, m = p.m * 1e-27, v = p.v * 1e6;
        var r = m * v / (q * p.B);
        return [
          { label: "轨道半径 r", value: r * 1000, unit: "mm" },
          { label: "角速度 ω", value: q * p.B / m, unit: "rad/s" },
          { label: "周期 T", value: 2 * PI * m / (q * p.B), unit: "s" },
          { label: "洛伦兹力 F", value: q * v * p.B, unit: "N" },
          { label: "速度 v", value: p.v, unit: "×10⁶m/s" },
          { label: "比荷 q/m", value: q / m, unit: "C/kg" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.32;
        for (var i = 0; i < 9; i++) {
          for (var j = 0; j < 4; j++) {
            var xx = 50 + i * (w - 100) / 8, yy = 60 + j * (h - 120) / 3;
            ctx.strokeStyle = "rgba(201,166,255,0.3)";
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(xx - 6, yy - 6); ctx.lineTo(xx + 6, yy + 6);
            ctx.moveTo(xx + 6, yy - 6); ctx.lineTo(xx - 6, yy + 6); ctx.stroke();
          }
        }
        txt(ctx, "B 垂直纸面向里 (⊗)", 44, 34, C.purple, 13);
        ctx.strokeStyle = "rgba(127,196,255,0.45)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, PI * 2); ctx.stroke();
        var omegaVis = 0.4 + 0.12 * (p.q * p.B / p.m);
        var a = omegaVis * t;
        var bx = cx + R * Math.cos(a), by = cy + R * Math.sin(a);
        ball(ctx, bx, by, 10, C.blue, true);
        arrow(ctx, bx, by, bx - Math.sin(a) * 86, by + Math.cos(a) * 86, C.green, "v", 2.2);
        arrow(ctx, bx, by, bx - Math.cos(a) * 80, by - Math.sin(a) * 80, C.red, "f洛", 2.2);
        txt(ctx, "洛伦兹力始终与速度垂直 → 不做功，速率不变", 40, h - 34, C.dim, 13);
      }
    },

    /* 15 交变电流 */
    {
      id: "ac", title: "交变电流与有效值", icon: "∿",
      desc: "观察线圈在磁场中转动产生正弦交变电流，并比较峰值、有效值与周期。",
      params: [
        { key: "Um", label: "电压峰值 Uₘ", min: 10, max: 311, step: 1, value: 220, unit: "V" },
        { key: "f", label: "频率 f", min: 10, max: 100, step: 1, value: 50, unit: "Hz" },
        { key: "R", label: "负载电阻 R", min: 10, max: 1000, step: 10, value: 100, unit: "Ω" }
      ],
      formula: "u = Uₘsinωt　　U = Uₘ/√2　　I = U/R　　T = 1/f",
      metrics: function (p) {
        var U = p.Um / Math.SQRT2;
        return [
          { label: "电压有效值 U", value: U, unit: "V" },
          { label: "电流有效值 I", value: U / p.R, unit: "A" },
          { label: "电流峰值", value: p.Um / p.R, unit: "A" },
          { label: "平均功率 P", value: U * U / p.R, unit: "W" },
          { label: "周期 T", value: 1 / p.f, unit: "s" },
          { label: "角频率 ω", value: 2 * PI * p.f, unit: "rad/s" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var cx = w * 0.24, cy = h * 0.48;
        var phase = (t * 0.9) % (PI * 2);
        ctx.strokeStyle = "rgba(201,166,255,0.5)";
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx, cy, 96, 0, PI * 2); ctx.stroke();
        txt(ctx, "匀强磁场 B", cx - 40, cy - 116, C.purple, 12);
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(phase);
        ctx.strokeStyle = C.blue;
        ctx.lineWidth = 4;
        ctx.strokeRect(-62, -26, 124, 52);
        ctx.restore();
        var gx = w * 0.46, gy = 86, gw = w * 0.46, gh = h * 0.52;
        axes(ctx, gx, gy, gw, gh, "ωt", "u");
        plot(ctx, gx, gy, gw, gh, 2 * PI, -p.Um * 1.15, p.Um * 1.15,
          function (a) { return p.Um * Math.sin(a); }, C.blue, phase);
        txt(ctx, "u = Uₘ sinωt（动画已放慢，实际 f = " + p.f + " Hz）", gx + gw / 2, gy - 18, C.dim, 12, "center");
        txt(ctx, "U有效 = " + num(p.Um / Math.SQRT2, 4) + " V　I有效 = " + num(p.Um / Math.SQRT2 / p.R, 4) + " A", 40, h - 34, C.dim, 13);
      }
    },

    /* 16 气体状态方程 */
    {
      id: "gas", title: "理想气体状态方程", icon: "▤",
      desc: "调节物质的量、温度与体积，观察活塞位置、分子热运动以及 p-V 图上状态点的移动。",
      params: [
        { key: "n", label: "物质的量 n", min: 0.01, max: 1, step: 0.01, value: 0.2, unit: "mol" },
        { key: "T", label: "热力学温度 T", min: 200, max: 600, step: 5, value: 300, unit: "K" },
        { key: "V", label: "体积 V", min: 1, max: 20, step: 0.5, value: 5, unit: "L" }
      ],
      formula: "pV = nRT　　p = nRT/V　　vᵣₘₛ = √(3RT/M)",
      metrics: function (p) {
        return [
          { label: "压强 p", value: p.n * 8.314 * p.T / (p.V * 1e-3) / 1000, unit: "kPa" },
          { label: "pV", value: p.n * 8.314 * p.T, unit: "J" },
          { label: "nRT", value: p.n * 8.314 * p.T, unit: "J" },
          { label: "分子均方根速率", value: Math.sqrt(3 * 8.314 * p.T / 0.029), unit: "m/s" },
          { label: "压强 p", value: p.n * 8.314 * p.T / p.V, unit: "kPa·L" },
          { label: "温度 t", value: p.T - 273.15, unit: "℃" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var cylX = w * 0.12, cylW = 130, bottom = h * 0.82, top = 80;
        var pistonY = bottom - (bottom - top) * (p.V / 20) * 0.86;
        ctx.strokeStyle = "rgba(255,255,255,0.5)";
        ctx.lineWidth = 3;
        ctx.strokeRect(cylX, top, cylW, bottom - top);
        ctx.fillStyle = C.orange;
        ctx.fillRect(cylX - 8, pistonY - 8, cylW + 16, 10);
        txt(ctx, "V = " + num(p.V, 3) + " L", cylX + cylW / 2, pistonY + 26, C.orange, 13, "center");
        var speed = Math.sqrt(p.T / 300) * 46;
        for (var i = 0; i < 34; i++) {
          var seed = i * 79.7;
          var px = cylX + 12 + ((seed + t * speed) % (cylW - 24));
          var py = pistonY - 10 - ((seed * 1.7 + t * speed * 0.7) % Math.max(20, pistonY - top - 22));
          if (py > top + 8) ball(ctx, px, py, 3, i % 3 === 0 ? C.yellow : C.green);
        }
        var gx = w * 0.46, gy = 86, gw = w * 0.44, gh = h * 0.5;
        var pMax = p.n * 8.314 * p.T / 1;
        axes(ctx, gx, gy, gw, gh, "V/L", "p");
        plot(ctx, gx, gy, gw, gh, 20, 0, pMax * 0.55,
          function (V) { return Math.min(p.n * 8.314 * p.T / Math.max(V, 0.8), pMax * 0.55); }, C.blue);
        var px2 = gx + p.V / 20 * gw;
        var py2 = gy + gh - clamp(p.n * 8.314 * p.T / p.V, 0, pMax * 0.55) / (pMax * 0.55) * gh;
        ball(ctx, px2, py2, 6, C.orange, true);
        txt(ctx, "等温线 pV = nRT", gx + gw / 2, gy - 18, C.dim, 12, "center");
        txt(ctx, "p = " + num(p.n * 8.314 * p.T / (p.V * 1e-3) / 1000, 3) + " kPa　T = " + p.T + " K", 40, h - 34, C.dim, 13);
      }
    },

    /* 17 光电效应 */
    {
      id: "photoelectric", title: "光电效应", icon: "☀",
      desc: "调节入射光频率、光强与金属逸出功，观察光电子是否逸出及最大初动能的变化。",
      params: [
        { key: "nu", label: "光频率 ν", min: 4, max: 15, step: 0.1, value: 9, unit: "×10¹⁴Hz" },
        { key: "intensity", label: "光强", min: 0.1, max: 2, step: 0.1, value: 1, unit: "相对值" },
        { key: "W", label: "逸出功 W₀", min: 1.5, max: 5, step: 0.1, value: 2.3, unit: "eV" }
      ],
      formula: "E = hν　　Eₖₘₐₓ = hν − W₀　　U截 = Eₖₘₐₓ/e",
      metrics: function (p) {
        var h = 6.626e-34, e = 1.602e-19;
        var E = h * p.nu * 1e14 / e;
        var K = E - p.W;
        return [
          { label: "光子能量 hν", value: E, unit: "eV" },
          { label: "最大初动能", value: Math.max(0, K), unit: "eV" },
          { label: "遏止电压", value: Math.max(0, K), unit: "V" },
          { label: "截止频率 ν₀", value: p.W * e / h / 1e14, unit: "×10¹⁴Hz" },
          { label: "逸出功 W₀", value: p.W, unit: "eV" },
          { label: "是否发生", value: K > 0 ? "发生" : "不发生", unit: "" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var hC = 6.626e-34, eC = 1.602e-19;
        var E = hC * p.nu * 1e14 / eC;
        var K = E - p.W;
        var col = colorFromLambda(3e8 / (p.nu * 1e14) * 1e9);
        var plateX = w * 0.62, plateY = h * 0.2, plateH = h * 0.6;
        ctx.fillStyle = "rgba(255,255,255,0.16)";
        ctx.strokeStyle = "rgba(255,255,255,0.55)";
        ctx.lineWidth = 2;
        ctx.fillRect(plateX, plateY, 16, plateH);
        ctx.strokeRect(plateX, plateY, 16, plateH);
        txt(ctx, "金属 K", plateX + 8, plateY - 20, C.text, 13, "center");
        var photons = Math.round(5 + p.intensity * 7);
        for (var i = 0; i < photons; i++) {
          var fy = plateY + 30 + (i * 67) % (plateH - 60);
          var fx = 50 + ((t * 210 + i * 93) % (plateX - 110));
          arrow(ctx, fx, fy, fx + 28, fy, col, null, 1.8);
        }
        if (K > 0) {
          var electrons = Math.round(2 + p.intensity * 6);
          for (var j = 0; j < electrons; j++) {
            var ey = plateY + 40 + (j * 83) % (plateH - 80);
            var ex = plateX - ((t * (60 + K * 22) + j * 71) % (w * 0.34));
            ball(ctx, ex, ey, 4.5, C.green, true);
          }
          ctx.strokeStyle = C.green;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(plateX - 30, plateY + 40); ctx.lineTo(plateX - 30, plateY + plateH - 40);
          ctx.stroke();
          txt(ctx, "e⁻", plateX - 44, plateY + 26, C.green, 13);
        }
        txt(ctx, "hν = " + num(E, 3) + " eV　W₀ = " + num(p.W, 3) + " eV　Eₖₘₐₓ = " + num(Math.max(0, K), 3) + " eV", 40, 34, C.dim, 13);
        txt(ctx, K > 0 ? "ν > ν₀：光电子逸出" : "ν < ν₀：无论光多强都不逸出", 40, h - 34, K > 0 ? C.green : C.red, 14);
      }
    },

    /* 18 放射性衰变 */
    {
      id: "decay", title: "放射性元素的衰变", icon: "◌",
      desc: "调节初始核数与半衰期，观察剩余原子核按指数规律减少以及活度的变化。",
      params: [
        { key: "N0", label: "初始核数 N₀", min: 20, max: 200, step: 10, value: 100, unit: "个" },
        { key: "half", label: "半衰期 T½", min: 1, max: 20, step: 0.5, value: 5, unit: "s" }
      ],
      formula: "N = N₀(1/2)^(t/T½)　　λ = ln2/T½　　A = λN",
      metrics: function (p, t) {
        var tau = t % (4 * p.half);
        var lam = Math.LN2 / p.half;
        var N = p.N0 * Math.exp(-lam * tau);
        return [
          { label: "剩余核数 N", value: N, unit: "个" },
          { label: "已衰变核数", value: p.N0 - N, unit: "个" },
          { label: "衰变常数 λ", value: lam, unit: "s⁻¹" },
          { label: "活度 A", value: lam * N, unit: "s⁻¹" },
          { label: "半衰期 T½", value: p.half, unit: "s" },
          { label: "经历半衰期数", value: tau / p.half, unit: "个" }
        ];
      },
      draw: function (ctx, w, h, p, t) {
        bg(ctx, w, h);
        var period = 4 * p.half;
        var tau = t % period;
        var lam = Math.LN2 / p.half;
        var cols = 14, rows = Math.ceil(p.N0 / cols);
        var gx0 = 50, gy0 = 70, cell = Math.min(18, (h * 0.6) / rows);
        for (var i = 0; i < p.N0; i++) {
          var decayTime = -Math.log(Math.max(0.0001, 1 - (i + 0.5) / p.N0)) / lam;
          var decayed = decayTime <= tau;
          var x = gx0 + (i % cols) * cell;
          var y = gy0 + Math.floor(i / cols) * cell;
          ball(ctx, x, y, 5, decayed ? "rgba(255,139,139,0.32)" : C.green);
        }
        var gx = w * 0.42, gy = 80, gw = w * 0.5, gh = h * 0.55;
        axes(ctx, gx, gy, gw, gh, "t/s", "N");
        plot(ctx, gx, gy, gw, gh, period, 0, p.N0 * 1.1,
          function (tt) { return p.N0 * Math.exp(-lam * tt); }, C.orange, tau);
        txt(ctx, "N = " + num(p.N0 * Math.exp(-lam * tau), 3) + "　t = " + num(tau, 2) + " s", gx + gw / 2, gy - 18, C.dim, 12, "center");
        txt(ctx, "半衰期由原子核本身决定，与温度、压强、化学状态无关", 40, h - 34, C.dim, 13);
      }
    }
  ];

  window.DEMOS = DEMOS;
  var map = {};
  DEMOS.forEach(function (d) { map[d.id] = d; });
  window.DEMO_MAP = map;
})();
