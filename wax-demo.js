(function () {
  "use strict";

  // 必修第二册第五章第2节（书内第6页 / PDF 第11页）图5.2-1「蜡块的运动」精修动画。
  // 对标第4页钢球/飞镖标准：真实物理模型 + 参数驱动 + 矢量随动 + 读数同源。
  // 物理模型：玻璃管相对地面水平匀速 vx；蜡块相对管竖直匀速 vy。
  //   蜡块相对地面：匀速直线运动 v=(vx, vy)，x=vx·t，y=vy·t，
  //   合速度 v=√(vx²+vy²)，合位移 s=√(x²+y²)，三加速度均为 0。
  // 教材原图为四阶段拼图（含静态蜡块与矢量标注），故采用矢量精细绘制单一动态场景，
  //   风格对齐教材（浅蓝管身、灰色管塞、红色蜡块、青色分速度、粉色合速度）。

  var PI = Math.PI;
  var FONT = '"PingFang SC","Microsoft YaHei",sans-serif';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // 每米对应的画面高度比例（横向与纵向共用同一标度，保证合速度方向真实）。
  var PPM = 0.42;
  // 水平可走距离（占画面高度的比例），用于保证管始终在画面内循环。
  var H_TRAVEL = 0.55;

  function period(p) {
    var tVert = p.tubeLen / p.vy;              // 蜡块升满管所需时间
    var tHoriz = H_TRAVEL / (p.vx * PPM);      // 管走到画面边界所需时间
    return Math.max(0.6, Math.min(tVert, tHoriz));
  }

  // 物理状态：draw 与 metrics 共用，保证读数与画面同源。
  function phys(p, tGlobal) {
    var T = period(p);
    var te = ((tGlobal % T) + T) % T;
    var x = p.vx * te;
    var y = Math.min(p.vy * te, p.tubeLen);
    var vx = p.vx, vy = p.vy;
    return {
      te: te, T: T,
      x: x, y: y,
      vx: vx, vy: vy,
      v: Math.hypot(vx, vy),
      s: Math.hypot(x, y),
      ax: 0, ay: 0, a: 0,
      theta: Math.atan2(vy, vx) * 180 / PI,
      upFrac: clamp(y / p.tubeLen, 0, 1)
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
      ctx.font = "bold 15px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var lx = x1 + (x2 - x1) * 0.55;
      var ly = y1 + (y2 - y1) * 0.55;
      ctx.fillStyle = "rgba(255,255,255,0.82)";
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
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillRect(x - 5, y - 12, tw + 10, 24);
    ctx.fillStyle = color || "#1f6f6a";
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // 画一根玻璃管；cx 为管中心 x，bottom 为管内底面 y，tubeH/tubeW 为像素尺寸。
  function drawTube(ctx, cx, bottom, tubeW, tubeH, waxY, waxSize, ghost) {
    var left = cx - tubeW / 2;
    var top = bottom - tubeH;
    ctx.save();
    if (ghost) {
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = "rgba(120,140,150,0.55)";
      ctx.lineWidth = 2;
      roundRect(ctx, left, top, tubeW, tubeH, tubeW / 2);
      ctx.stroke();
      ctx.restore();
      return;
    }
    // 管身（水）
    roundRect(ctx, left, top, tubeW, tubeH, tubeW / 2);
    ctx.fillStyle = "rgba(216,238,247,0.92)";
    ctx.fill();
    ctx.strokeStyle = "#7fa8bd";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // 水面高光
    ctx.save();
    roundRect(ctx, left, top, tubeW, tubeH, tubeW / 2);
    ctx.clip();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(left + tubeW * 0.16, top + 6, tubeW * 0.18, tubeH - 12);
    ctx.restore();
    // 底部管塞
    ctx.fillStyle = "#98a6ad";
    roundRect(ctx, left - 1, bottom, tubeW + 2, tubeH * 0.045, 3);
    ctx.fill();
    ctx.fillStyle = "#7d8b92";
    ctx.fillRect(left - 1, bottom + tubeH * 0.045, tubeW + 2, 3);
    // 蜡块（红色小方块，位于管内）
    var s = tubeW * 0.52 * waxSize;
    ctx.fillStyle = "#e8606a";
    roundRect(ctx, cx - s / 2, waxY - s / 2, s, s, 3);
    ctx.fill();
    ctx.strokeStyle = "#c94350";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillRect(cx - s / 2 + 2, waxY - s / 2 + 2, s * 0.35, s * 0.3);
    ctx.restore();
  }

  /* ---------- DEMO 定义 ---------- */
  var wax = {
    id: "fig521-wax",
    title: "图5.2-1 蜡块的运动（原图复刻 · 动态演示）",
    icon: "蜡块",
    desc: "蜡块随玻璃管向右匀速运动，同时在管内缓慢匀速上升。调节水平速度、上升速度与管长，观察速度、位移、加速度三分量的合成关系；读数与画面同源。",
    replica: true,
    params: [
      { key: "vx", label: "玻璃管水平速度 vₓ", min: 0.1, max: 1.5, step: 0.05, value: 0.6, unit: "m/s" },
      { key: "vy", label: "蜡块上升速度 vᵧ", min: 0.05, max: 0.8, step: 0.05, value: 0.25, unit: "m/s" },
      { key: "tubeLen", label: "玻璃管长度 L", min: 0.5, max: 1.4, step: 0.1, value: 1.0, unit: "m" },
      { key: "waxSize", label: "蜡块大小", min: 0.6, max: 1.6, step: 0.1, value: 1.0, unit: "×" }
    ],
    formula: "x = vₓt　y = vᵧt　v = √(vₓ²+vᵧ²)　s = √(x²+y²)　；两个匀速直线运动的合运动仍是匀速直线运动，aₓ = aᵧ = a合 = 0",
    metrics: function (p, t) {
      var s = phys(p, t);
      return [
        { label: "水平速度 vₓ", value: s.vx, unit: "m/s" },
        { label: "竖直速度 vᵧ", value: s.vy, unit: "m/s" },
        { label: "合速度 v", value: s.v, unit: "m/s" },
        { label: "水平位移 x", value: s.x, unit: "m" },
        { label: "竖直位移 y", value: s.y, unit: "m" },
        { label: "合位移 s", value: s.s, unit: "m" },
        { label: "水平加速度 aₓ", value: s.ax, unit: "m/s²" },
        { label: "竖直加速度 aᵧ", value: s.ay, unit: "m/s²" },
        { label: "合加速度 a", value: s.a, unit: "m/s²" },
        { label: "合速度方向 θ", value: s.theta, unit: "°" }
      ];
    },
    draw: function (ctx, w, h, p, t) {
      // 背景
      ctx.fillStyle = "#fbfaf6";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#2e6f68";
      ctx.fillRect(0, 0, w, 3);
      ctx.font = "12px " + FONT;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#2e6f68";
      ctx.fillText("原图复刻 · 图5.2-1 蜡块的运动（动态演示）", 14, 18);

      var s = phys(p, t);
      var ppm = PPM * h;                        // 每米像素
      var groundY = h * 0.90;                   // 地面基线
      var capH = h * 0.022;                     // 管塞高度
      var tubeBottom = groundY - capH;          // 管内底面
      var tubeH = p.tubeLen * ppm;              // 管长（像素）
      var tubeTop = tubeBottom - tubeH;
      var tubeW = clamp(h * 0.055, 26, 54);     // 管宽（像素）
      var x0 = w * 0.13;                        // 管初始中心 x
      var tubeX = x0 + s.x * ppm;               // 当前管中心 x（相机固定在地面）
      var waxScreenY = tubeBottom - s.y * ppm;  // 蜡块当前屏幕 y

      // ---- 地面与标尺（体现管的绝对位移）----
      line(ctx, w * 0.04, groundY + capH + 10, w * 0.96, groundY + capH + 10, "#cfd8d4", 1.5);
      ctx.save();
      ctx.font = "11px " + FONT;
      ctx.fillStyle = "#8a9793";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      var stepPx = ppm * 0.5; // 每 0.5 m 一个刻度
      var kStart = Math.max(0, Math.floor((tubeX - x0 - w * 0.1) / stepPx));
      for (var k = kStart; k < 40; k++) {
        var tickX = x0 + k * stepPx;
        if (tickX > w * 0.96) break;
        if (tickX < w * 0.04) continue;
        line(ctx, tickX, groundY + capH + 8, tickX, groundY + capH + 14, "#b9c4c0", 1);
        ctx.fillText((k * 0.5).toFixed(1), tickX, groundY + capH + 16);
      }
      ctx.restore();

      // ---- 起点虚影管（t=0 时管的位置）----
      if (tubeX - x0 > tubeW * 0.8) {
        drawTube(ctx, x0, tubeBottom, tubeW, tubeH, tubeBottom, p.waxSize, true);
        ctx.save();
        ctx.font = "11px " + FONT;
        ctx.fillStyle = "#93a09c";
        ctx.textAlign = "center";
        ctx.fillText("起点", x0, tubeTop - 12);
        ctx.restore();
      }

      // ---- 蜡块相对地面的合运动轨迹（起点 → 当前）----
      var startX = x0;                 // 起点蜡块中心 x
      var startY = tubeBottom;         // 起点蜡块中心 y（管底）
      var curX = tubeX, curY = waxScreenY;

      // 位移三角形（青：水平 x；绿：竖直 y；粉：合位移 s）
      line(ctx, startX, startY, curX, startY, "rgba(26,156,156,0.55)", 1.6, [6, 5]);
      line(ctx, curX, startY, curX, curY, "rgba(47,158,95,0.55)", 1.6, [6, 5]);
      arrow(ctx, startX, startY, curX, curY, "#d94f96", 2.4, 10, "s");
      if (Math.abs(curX - startX) > 24) {
        arrow(ctx, startX, startY + 16, curX, startY + 16, "#1a9c9c", 1.8, 8, "x");
      }
      if (Math.abs(curY - startY) > 24) {
        arrow(ctx, curX + tubeW * 0.9, startY, curX + tubeW * 0.9, curY, "#2f9e5f", 1.8, 8, "y");
      }

      // ---- 玻璃管与蜡块 ----
      drawTube(ctx, tubeX, tubeBottom, tubeW, tubeH, waxScreenY, p.waxSize, false);
      // 蜡块标注 A
      ctx.save();
      ctx.font = "bold 13px " + FONT;
      ctx.fillStyle = "#c94350";
      ctx.textAlign = "left";
      ctx.fillText("A", curX + tubeW * 0.42, curY - 4);
      ctx.restore();

      // ---- 速度矢量组（以蜡块质心为共同起点，平行四边形合成）----
      var vScale = h * 0.17; // 每 (m/s) 对应像素，视觉标度
      var vxPx = s.vx * vScale;
      var vyPx = s.vy * vScale;
      // 平行四边形辅助虚线
      line(ctx, curX + vxPx, curY, curX + vxPx, curY - vyPx, "rgba(120,140,150,0.45)", 1.2, [4, 4]);
      line(ctx, curX, curY - vyPx, curX + vxPx, curY - vyPx, "rgba(120,140,150,0.45)", 1.2, [4, 4]);
      if (vxPx > 8) arrow(ctx, curX, curY, curX + vxPx, curY, "#1a9c9c", 2.6, 10, "vₓ");
      if (vyPx > 8) arrow(ctx, curX, curY, curX, curY - vyPx, "#2f9e5f", 2.6, 10, "vᵧ");
      arrow(ctx, curX, curY, curX + vxPx, curY - vyPx, "#d94f96", 3, 12, "v");

      // ---- 加速度说明（两个匀速分运动，合加速度为零）----
      var boxX = w * 0.70, boxY = h * 0.14;
      ctx.save();
      ctx.font = "12px " + FONT;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.strokeStyle = "rgba(46,111,104,0.35)";
      ctx.lineWidth = 1;
      roundRect(ctx, boxX - 14, boxY - 26, Math.min(230, w - boxX - 6), 108, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#2e6f68";
      ctx.font = "bold 13px " + FONT;
      ctx.textAlign = "left";
      ctx.fillText("加速度合成", boxX, boxY - 8);
      ctx.font = "13px " + FONT;
      ctx.fillStyle = "#52606d";
      ctx.fillText("aₓ = 0　aᵧ = 0　a合 = 0", boxX, boxY + 16);
      ctx.font = "11px " + FONT;
      ctx.fillStyle = "#7a8783";
      ctx.fillText("匀速 + 匀速 = 匀速", boxX, boxY + 40);
      ctx.fillText("合加速度为零", boxX, boxY + 58);
      ctx.restore();

      // 图例
      ctx.save();
      ctx.font = "12px " + FONT;
      ctx.textBaseline = "middle";
      var lx = w * 0.05, ly = h * 0.96;
      var legend = [
        ["#1a9c9c", "水平分量 vₓ / x"],
        ["#2f9e5f", "竖直分量 vᵧ / y"],
        ["#d94f96", "合量 v / s"]
      ];
      legend.forEach(function (g, i) {
        var gx = lx + i * Math.min(180, w * 0.27);
        line(ctx, gx, ly, gx + 20, ly, g[0], 3);
        ctx.fillStyle = "#52606d";
        ctx.textAlign = "left";
        ctx.fillText(g[1], gx + 26, ly);
      });
      ctx.restore();
    }
  };

  // 覆盖 ch5-replica.js 中生成的同名通用 vec 动画（脚本在 ch5-replica.js 之后加载）。
  var demos = window.DEMOS || [];
  var map = window.DEMO_MAP || {};
  var idx = -1;
  for (var i = 0; i < demos.length; i++) if (demos[i].id === wax.id) idx = i;
  if (idx >= 0) demos[idx] = wax; else demos.push(wax);
  map[wax.id] = wax;
  window.DEMOS = demos;
  window.DEMO_MAP = map;
})();
