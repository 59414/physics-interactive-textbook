(function () {
  "use strict";

  // 必修第二册 第六章 第1节（书内第23~26页）「圆周运动」专用交互演示。
  // 围绕本节核心：线速度 v = Δs/Δt（方向沿切线）、角速度 ω = Δθ/Δt、
  // 周期 T 与转速 n，以及把"线"与"角"联系起来的核心关系 v = ωr。
  // 两种传动方式对比（本节最重要、也最易错的辨析）：
  //   ① 链条传动（同缘）：两轮边缘线速度相等 v₁ = v₂，故 ω₁r₁ = ω₂r₂，半径大的角速度小（转得慢）。
  //   ② 同轴转动：两轮角速度相等 ω₁ = ω₂，故 v₁ = ωr₁、v₂ = ωr₂，半径大的线速度大。
  // 参数 ω、r₁、r₂ 均真实进入模型，读数与结论随参数实时变化。

  var PI = Math.PI;
  var FONT = '"PingFang SC","Microsoft YaHei",sans-serif';
  var COLOR = {
    bg: "#101a24", grid: "rgba(255,255,255,0.05)",
    text: "#dbe7f2", dim: "#93a9ba",
    big: "#7fc4ff", small: "#ffb56b",
    v: "#7ee0a3", omega: "#c9a6ff", chain: "#8d9aa6",
    point: "#ffe08a", ok: "#7ee0a3"
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fix(v, n) { return Number(v).toFixed(n === undefined ? 2 : n); }
  // 课堂模式：字号由 app.js 的 ctx 代理放大约 1.8 倍，面板行距/内边距需同步放大，
  // 否则读数会重叠。vm 测试环境无 document，回退为 1（标准模式）。
  function classroomK() {
    try {
      return (typeof document !== "undefined" && document.body &&
        document.body.classList && document.body.classList.contains("classroom-mode")) ? 1.7 : 1;
    } catch (e) { return 1; }
  }

  // ---------- 真人实景背景叠加层 ----------
  // 把真人旋转木马俯拍照片作为半透明背景，物理圆盘/辐条/箭头叠加其上照常转动，
  // 既有真实感又保留参数可调。默认开启，可用各动画工具栏的「实景背景」按钮切换。
  // vm 测试环境无 document/Image 时安全降级：不加载、不绘制，物理模型表现不变。
  var showPhoto = true;
  var photoImg = null;
  function ensurePhoto() {
    if (photoImg || typeof Image === "undefined" || typeof document === "undefined") return;
    try {
      photoImg = new Image();
      photoImg.src = "media/carousel-photo.jpg";
    } catch (e) { photoImg = null; }
  }
  function photoBackdrop(ctx, cx, cy, leftW, h) {
    if (!showPhoto) return;
    ensurePhoto();
    if (!photoImg || !photoImg.complete || !photoImg.naturalWidth) return;
    ctx.save();
    // 限制在左侧动画区，避免覆盖右侧读数面板。
    ctx.beginPath(); ctx.rect(0, 0, leftW, h); ctx.clip();
    ctx.globalAlpha = 0.38;
    var ph = h * 0.8;
    var pw = ph * photoImg.naturalWidth / photoImg.naturalHeight;
    // 照片中心（旋转木马轴心）对齐动画圆心，圆盘叠加在实拍图上转动。
    ctx.drawImage(photoImg, cx - pw / 2, cy - ph / 2, pw, ph);
    ctx.restore();
  }
  function photoAction() {
    return {
      label: function () { return "实景背景：" + (showPhoto ? "开" : "关"); },
      title: "点击切换真人旋转木马实景背景。开启时物理圆盘与箭头叠加在实拍图上转动，参数照常可调",
      onClick: function () { showPhoto = !showPhoto; }
    };
  }

  function bg(ctx, w, h) {
    ctx.fillStyle = COLOR.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = COLOR.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 0; x < w; x += 48) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (var y = 0; y < h; y += 48) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
  }

  function txt(ctx, s, x, y, color, size, align) {
    ctx.fillStyle = color || COLOR.text;
    ctx.font = (size || 13) + "px " + FONT;
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillText(s, x, y);
  }

  function arrow(ctx, x1, y1, x2, y2, color, label, width) {
    var a = Math.atan2(y2 - y1, x2 - x1);
    var len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 3) return;
    width = width || 2;
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    var head = 9;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(a - 0.42), y2 - head * Math.sin(a - 0.42));
    ctx.lineTo(x2 - head * Math.cos(a + 0.42), y2 - head * Math.sin(a + 0.42));
    ctx.closePath(); ctx.fill();
    if (label) txt(ctx, label, (x1 + x2) / 2 + 8, (y1 + y2) / 2 - 10, color, 12);
  }

  function ball(ctx, x, y, r, color, glow) {
    if (glow) {
      var g = ctx.createRadialGradient(x, y, 1, x, y, r * 3);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = 0.35; ctx.fillStyle = g;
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

  function panel(ctx, x, y, w, h) {
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fill(); ctx.stroke();
  }

  function drawWheel(ctx, cx, cy, R, r, th, color, name, sub, v, w, vScale) {
    // 轮缘
    ctx.strokeStyle = color; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, PI * 2); ctx.stroke();
    // 辐条（随角速度旋转，直观体现转动快慢）
    ctx.strokeStyle = color; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (var k = 0; k < 6; k++) {
      var a = th + k * PI / 3;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + R * 0.92 * Math.cos(a), cy + R * 0.92 * Math.sin(a));
    }
    ctx.stroke();
    // 轴心
    ball(ctx, cx, cy, 5, color, false);
    // 半径标注
    txt(ctx, sub + " r=" + fix(r, 1) + "m", cx - R - 4, cy - R - 16, color, 12);
    // 边缘标记点（在轮缘，随相位转动）
    var px = cx + R * Math.cos(th), py = cy + R * Math.sin(th);
    ball(ctx, px, py, 7, COLOR.point, true);
    // 切线方向线速度箭头（逆时针切向）
    var tx = -Math.sin(th), ty = Math.cos(th);
    var L = clamp(v * vScale, 20, 96);
    arrow(ctx, px, py, px + tx * L, py + ty * L, COLOR.v, "v=" + fix(v, 1), 2.4);
    // 角速度弧（虚线弧 + 箭头，标 ω）
    ctx.save();
    ctx.strokeStyle = COLOR.omega; ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.55, th, th + 1.5); ctx.stroke();
    ctx.restore();
    var ae = th + 1.5;
    var ex = cx + R * 0.55 * Math.cos(ae), ey = cy + R * 0.55 * Math.sin(ae);
    var at = ae + PI / 2;
    ctx.fillStyle = COLOR.omega;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - 8 * Math.cos(at - 0.4), ey - 8 * Math.sin(at - 0.4));
    ctx.lineTo(ex - 8 * Math.cos(at + 0.4), ey - 8 * Math.sin(at + 0.4));
    ctx.closePath(); ctx.fill();
    txt(ctx, name + " ω=" + fix(w, 2), cx + R * 0.35, cy + R * 0.35, COLOR.omega, 12);
  }

  /* ---------- 物理模型 ---------- */
  var relMode = "belt"; // "belt" 同缘（链条传动） | "axis" 同轴
  function model(p) {
    var w1 = p.omega, r1 = p.r1, r2 = p.r2;
    var w2, v1, v2;
    if (relMode === "belt") {
      v1 = w1 * r1;
      v2 = v1;               // 同缘：边缘线速度相等
      w2 = v2 / r2;          // 由 v = ωr 得从动轮角速度
    } else {
      w2 = w1;               // 同轴：角速度相等
      v1 = w1 * r1;
      v2 = w1 * r2;
    }
    return {
      rel: relMode, w1: w1, w2: w2, r1: r1, r2: r2,
      v1: v1, v2: v2,
      T1: 2 * PI / w1, T2: 2 * PI / w2,
      n1: w1 / (2 * PI), n2: w2 / (2 * PI)
    };
  }

  /* ---------- demo 定义 ---------- */
  var demo = {
    id: "ch6-circular",
    title: "第六章 圆周运动 · 线速度与角速度",
    icon: "◎",
    replica: true,
    desc: "第六章第1节「圆周运动」：调节主动轮角速度 ω 与两轮半径 r₁、r₂，观察线速度（沿切线）、角速度、周期与转速。两种传动对比——链条传动（同缘）边缘线速度相等 v₁=v₂，半径大的转得慢；同轴转动角速度相等 ω₁=ω₂，半径大的线速度大。核心关系 v = ωr 贯穿始终。",
    params: [
      { key: "omega", label: "主动轮角速度 ω", min: 0.2, max: 10, step: 0.1, value: 3, unit: "rad/s" },
      { key: "r1", label: "轮1半径 r₁", min: 0.5, max: 5, step: 0.1, value: 3, unit: "m" },
      { key: "r2", label: "轮2半径 r₂", min: 0.5, max: 4, step: 0.1, value: 1.5, unit: "m" }
    ],
    formula: "v = Δs/Δt　ω = Δθ/Δt　v = ωr　T = 2π/ω = 2πr/v",
    metrics: function (p, t) {
      var m = model(p);
      if (m.rel === "belt") {
        return [
          { label: "主动轮角速度 ω₁", value: m.w1, unit: "rad/s" },
          { label: "从动轮角速度 ω₂", value: m.w2, unit: "rad/s" },
          { label: "边缘线速度 v₁ = v₂", value: m.v1, unit: "m/s" },
          { label: "角速度比 ω₁/ω₂", value: m.w1 / m.w2, unit: "×" },
          { label: "半径比 r₁/r₂", value: m.r1 / m.r2, unit: "×" },
          { label: "主动轮周期 T₁", value: m.T1, unit: "s" },
          { label: "从动轮周期 T₂", value: m.T2, unit: "s" },
          { label: "主动轮转速 n₁", value: m.n1, unit: "r/s" }
        ];
      }
      return [
        { label: "角速度 ω₁ = ω₂", value: m.w1, unit: "rad/s" },
        { label: "外缘线速度 v₁", value: m.v1, unit: "m/s" },
        { label: "内缘线速度 v₂", value: m.v2, unit: "m/s" },
        { label: "线速度比 v₁/v₂", value: m.v1 / m.v2, unit: "×" },
        { label: "半径比 r₁/r₂", value: m.r1 / m.r2, unit: "×" },
        { label: "周期 T", value: m.T1, unit: "s" },
        { label: "转速 n", value: m.n1, unit: "r/s" }
      ];
    },
    notes: function (p, t) {
      var m = model(p);
      var head = {
        title: "第六章 第1节 · 圆周运动",
        lines: [
          "① 线速度：v = Δs/Δt，Δt 极小时为瞬时速度，方向沿圆周该点的切线方向。当前 v₁ = " + fix(m.v1, 2) + " m/s，v₂ = " + fix(m.v2, 2) + " m/s。",
          "② 角速度：ω = Δθ/Δt，单位 rad/s（弧度可省略写 s⁻¹）。当前 ω₁ = " + fix(m.w1, 2) + " rad/s，ω₂ = " + fix(m.w2, 2) + " rad/s。",
          "③ 周期 T = 2π/ω = 2πr/v（转一圈所用时间）；转速 n = ω/2π（单位时间转过的圈数）。",
          "④ 由弧长与圆心角关系 Δs = r·Δθ，两边同除以 Δt 得核心公式 v = ωr：线速度大小等于角速度与半径的乘积。"
        ]
      };
      if (m.rel === "belt") {
        head.lines.push("⑤ 链条传动（同缘）：两轮边缘线速度相等 v₁ = v₂ = " + fix(m.v1, 2) + " m/s，故 ω₁r₁ = ω₂r₂；角速度比 ω₁/ω₂ = r₂/r₁ = " + fix(m.r2 / m.r1, 3) + "——半径大的转得慢。");
      } else {
        head.lines.push("⑤ 同轴转动：两轮角速度相等 ω₁ = ω₂ = " + fix(m.w1, 2) + " rad/s，故 v₁/v₂ = r₁/r₂ = " + fix(m.r1 / m.r2, 3) + "——半径大的线速度大。");
      }
      return head;
    },
    actions: [
      {
        label: function () { return relMode === "belt" ? "切换到：同轴转动" : "切换到：链条传动（同缘）"; },
        title: "切换传动方式：同缘传动边缘线速度相等；同轴转动角速度相等",
        onClick: function () { relMode = relMode === "belt" ? "axis" : "belt"; }
      },
      photoAction()
    ],
    onReset: function () { relMode = "belt"; },

    draw: function (ctx, w, h, p, t) {
      bg(ctx, w, h);
      var m = model(p);
      var leftW = Math.max(360, w * 0.62);
      var cx = leftW * 0.5, cy = h * 0.54;
      photoBackdrop(ctx, cx, cy, leftW, h);
      // 固定像素/米比例：圆的大小真实随半径 r 变化（不再随 r 反比抵消）。
      // 大半径时圆会挤占其它空间，这是刻意的——保证"半径多大、圆就多大"的直观映射。
      var scale = Math.min(w, h) * 0.075;
      var R1 = m.r1 * scale, R2 = m.r2 * scale;
      var vScale = 62 / Math.max(m.v1, m.v2, 0.1);

      txt(ctx, m.rel === "belt" ? "链条传动（同缘）· 边缘线速度相等" : "同轴转动 · 角速度相等",
        leftW / 2, 32, COLOR.text, 15, "center");

      var th1 = (m.w1 * t) % (2 * PI);
      var th2 = (m.w2 * t) % (2 * PI);

      if (m.rel === "belt") {
        var D = R1 + R2 + 46;
        var cx1 = cx - D / 2, cx2 = cx + D / 2;
        // 链条（上下两段公切线）
        ctx.strokeStyle = COLOR.chain; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx1, cy - R1); ctx.lineTo(cx2, cy - R2);
        ctx.moveTo(cx1, cy + R1); ctx.lineTo(cx2, cy + R2);
        ctx.stroke();
        // 链节随时间平移，体现传动
        var shift = (th1 * R1) % 18;
        ctx.fillStyle = COLOR.chain;
        for (var s = 0; s < 14; s++) {
          var u = s / 13;
          var lx = cx1 + (cx2 - cx1) * ((u + shift / (cx2 - cx1)) % 1);
          var lyTop = cy - R1 + ((-R2) - (-R1)) * ((lx - cx1) / (cx2 - cx1));
          ctx.beginPath(); ctx.arc(lx, lyTop, 1.6, 0, PI * 2); ctx.fill();
        }
        drawWheel(ctx, cx1, cy, R1, m.r1, th1, COLOR.big, "轮1", "主动轮", m.v1, m.w1, vScale);
        drawWheel(ctx, cx2, cy, R2, m.r2, th2, COLOR.small, "轮2", "从动轮", m.v2, m.w2, vScale);
      } else {
        drawWheel(ctx, cx, cy, R1, m.r1, th1, COLOR.big, "外缘", "外轮", m.v1, m.w1, vScale);
        drawWheel(ctx, cx, cy, R2, m.r2, th2, COLOR.small, "内缘", "内轮", m.v2, m.w2, vScale);
        ball(ctx, cx, cy, 8, COLOR.point, true);
        txt(ctx, "同一转轴", cx, cy + 24, COLOR.dim, 12, "center");
      }

      // 右侧读数与验证面板：高度贴合内容，避免大片空白占据画布。
      var k = classroomK();
      var px = leftW + 16, py = 66, pw = w - px - 16;
      var lines;
      if (m.rel === "belt") {
        lines = [
          ["主动轮 ω₁", fix(m.w1, 2) + " rad/s", COLOR.big],
          ["从动轮 ω₂", fix(m.w2, 2) + " rad/s", COLOR.small],
          ["边缘线速度 v", fix(m.v1, 2) + " m/s", COLOR.v],
          ["周期 T₁ / T₂", fix(m.T1, 2) + " / " + fix(m.T2, 2) + " s", COLOR.dim],
          ["转速 n₁ / n₂", fix(m.n1, 2) + " / " + fix(m.n2, 2) + " r/s", COLOR.dim],
          ["ω₁/ω₂ = r₂/r₁", fix(m.w1 / m.w2, 3), COLOR.omega]
        ];
      } else {
        lines = [
          ["角速度 ω₁ = ω₂", fix(m.w1, 2) + " rad/s", COLOR.omega],
          ["外缘线速度 v₁", fix(m.v1, 2) + " m/s", COLOR.big],
          ["内缘线速度 v₂", fix(m.v2, 2) + " m/s", COLOR.small],
          ["周期 T", fix(m.T1, 2) + " s", COLOR.dim],
          ["转速 n", fix(m.n1, 2) + " r/s", COLOR.dim],
          ["v₁/v₂ = r₁/r₂", fix(m.v1 / m.v2, 3), COLOR.v]
        ];
      }
      var rowH = 30 * k, pad = 16 * k;
      // 面板高度 = 标题区 + 数据行 + 底部公式区，贴合内容而非占满画布；课堂模式整体放大。
      var ph = 44 * k + lines.length * rowH + 34 * k;
      panel(ctx, px, py, pw, ph);
      txt(ctx, "读数与验证", px + pad, py + 22 * k, COLOR.text, 14);
      var ly = py + 54 * k;
      for (var i = 0; i < lines.length; i++) {
        txt(ctx, lines[i][0], px + pad, ly, COLOR.dim, 12);
        txt(ctx, lines[i][1], px + pw - pad, ly, lines[i][2], 13, "right");
        ly += rowH;
      }
      txt(ctx, "v = ωr", px + pw / 2, py + ph - 18 * k, COLOR.omega, 16, "center");

      // 底部结论条
      var concl = m.rel === "belt"
        ? "同缘传动：v₁ = v₂ = ω₁r₁ = ω₂r₂　半径大的转得慢（ω 与 r 成反比）"
        : "同轴转动：ω₁ = ω₂ = ω　v₁ = ωr₁、v₂ = ωr₂　半径大的线速度大（v 与 r 成正比）";
      txt(ctx, concl, 16, h - 48, COLOR.ok, 13, "left");
      txt(ctx, "绿：线速度 v（沿切线）　紫：角速度 ω　点：轮缘标记点　拖动右侧滑块观察数值变化",
        16, h - 24, COLOR.dim, 11, "left");
    }
  };

  /* ---------- 动画①：曲线运动的线速度（图6.1-1） ---------- */
  var limitLin = false; // Δt→0 极限演示开关
  function effDtLin(p, t) {
    if (!limitLin) return p.dt;
    var phase = (Math.sin(t * 1.1) + 1) / 2; // 0..1 往复
    return 0.02 + (p.dt - 0.02) * phase;
  }

  var demoLinear = {
    id: "ch6-linear-velocity",
    title: "第六章 第1节 · 曲线运动的线速度",
    icon: "↗",
    replica: true,
    desc: "图6.1-1：物体沿圆弧从 A 运动到 B，在极短时间 Δt 内通过的弧长 Δs 与时间之比 Δs/Δt 描述 A 点附近的快慢；Δt→0 时即为 A 点的瞬时速度，方向沿该点切线。调节半径 r、角速度 ω 与取样时间 Δt，观察弧长、弦长与速度方向。",
    params: [
      { key: "r", label: "半径 r", min: 0.5, max: 5, step: 0.1, value: 3, unit: "m" },
      { key: "omega", label: "角速度 ω", min: 0.2, max: 6, step: 0.1, value: 1.5, unit: "rad/s" },
      { key: "dt", label: "取样时间 Δt", min: 0.05, max: 1.5, step: 0.05, value: 0.8, unit: "s" }
    ],
    formula: "v = Δs/Δt（Δt→0）　Δs = r·Δθ　Δθ = ωΔt",
    metrics: function (p, t) {
      var dt = effDtLin(p, t);
      var dth = p.omega * dt;
      var ds = p.r * dth;
      var chord = 2 * p.r * Math.sin(dth / 2);
      return [
        { label: "取样时间 Δt", value: dt, unit: "s" },
        { label: "圆心角 Δθ", value: dth, unit: "rad" },
        { label: "弧长 Δs", value: ds, unit: "m" },
        { label: "弦长 |AB|", value: chord, unit: "m" },
        { label: "Δs/Δt", value: ds / dt, unit: "m/s" },
        { label: "瞬时速度 v", value: p.r * p.omega, unit: "m/s" }
      ];
    },
    notes: function (p, t) {
      var dt = effDtLin(p, t);
      var dth = p.omega * dt;
      var ds = p.r * dth;
      var chord = 2 * p.r * Math.sin(dth / 2);
      return {
        title: "第六章 第1节 · 曲线运动的线速度",
        lines: [
          "① 物体沿圆弧从 A 到 B，用时 Δt = " + fix(dt, 2) + " s，通过弧长 Δs = " + fix(ds, 2) + " m，用 Δs/Δt = " + fix(ds / dt, 2) + " m/s 描述 A 点附近的快慢。",
          "② 当 Δt 非常小时，弧 AB 与弦 AB 几乎重合，Δs/Δt 就是 A 点的瞬时速度，大小 v = ωr = " + fix(p.r * p.omega, 2) + " m/s。",
          "③ 线速度的方向沿圆周该点的切线方向（图中绿色箭头），与半径 OA 垂直。",
          "④ 当前 Δθ = " + fix(dth, 2) + " rad，弦长 = " + fix(chord, 2) + " m；点“Δt→0 演示”可见弦逼近弧、割线方向逼近切线方向。"
        ]
      };
    },
    actions: [
      {
        label: function () { return limitLin ? "停止 Δt→0 演示" : "Δt→0 极限演示"; },
        title: "让 Δt 在设定值与极小值间往复，观察弧长逼近弦长、割线方向逼近切线方向",
        onClick: function () { limitLin = !limitLin; }
      },
      photoAction()
    ],
    onReset: function () { limitLin = false; },
    draw: function (ctx, w, h, p, t) {
      bg(ctx, w, h);
      var dt = effDtLin(p, t);
      var dth = p.omega * dt;
      var v = p.r * p.omega;
      var leftW = Math.max(360, w * 0.62);
      var cx = leftW * 0.5, cy = h * 0.54;
      photoBackdrop(ctx, cx, cy, leftW, h);
      // 固定像素/米比例：圆随半径真实变大，挤占其它空间也在所不惜。
      var scale = Math.min(leftW, h) * 0.085;
      var R = p.r * scale;
      var thA = (p.omega * t) % (2 * PI);
      var thB = thA + dth;
      var Ax = cx + R * Math.cos(thA), Ay = cy + R * Math.sin(thA);
      var Bx = cx + R * Math.cos(thB), By = cy + R * Math.sin(thB);

      txt(ctx, "曲线运动的线速度（图6.1-1）· Δt→0 时割线逼近切线", leftW / 2, 30, COLOR.text, 14, "center");

      ctx.strokeStyle = "rgba(255,255,255,0.2)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, PI * 2); ctx.stroke();
      ctx.strokeStyle = COLOR.dim; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(Ax, Ay); ctx.stroke();
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(Bx, By); ctx.stroke();
      ctx.setLineDash([]);
      ball(ctx, cx, cy, 4, COLOR.dim, false);
      txt(ctx, "O", cx - 14, cy + 14, COLOR.dim, 12);

      ctx.strokeStyle = COLOR.big; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy, R, thA, thB); ctx.stroke();
      ctx.strokeStyle = COLOR.small; ctx.lineWidth = 1.6; ctx.setLineDash([5, 3]);
      ctx.beginPath(); ctx.moveTo(Ax, Ay); ctx.lineTo(Bx, By); ctx.stroke();
      ctx.setLineDash([]);

      ball(ctx, Ax, Ay, 8, COLOR.point, true);
      txt(ctx, "A", Ax - 16, Ay - 10, COLOR.point, 13);
      ball(ctx, Bx, By, 5, COLOR.small, false);
      txt(ctx, "B", Bx + 8, By + 2, COLOR.small, 12);

      var tx = -Math.sin(thA), ty = Math.cos(thA);
      var vLen = clamp(v * 14, 28, 110);
      arrow(ctx, Ax, Ay, Ax + tx * vLen, Ay + ty * vLen, COLOR.v, "v=" + fix(v, 1), 2.4);
      if (dth > 0.02) {
        ctx.strokeStyle = COLOR.omega; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(cx, cy, R * 0.3, thA, thB); ctx.stroke();
        var mid = (thA + thB) / 2;
        txt(ctx, "Δθ", cx + R * 0.36 * Math.cos(mid), cy + R * 0.36 * Math.sin(mid), COLOR.omega, 12);
      }
      txt(ctx, "Δs", cx + (R + 14) * Math.cos((thA + thB) / 2), cy + (R + 14) * Math.sin((thA + thB) / 2), COLOR.big, 12);

      var k = classroomK();
      var px = leftW + 16, py = 60, pw = w - px - 16;
      var ds = p.r * dth, chord = 2 * p.r * Math.sin(dth / 2);
      var lines = [
        ["Δt", fix(dt, 3) + " s", COLOR.big],
        ["Δθ = ωΔt", fix(dth, 3) + " rad", COLOR.omega],
        ["弧长 Δs", fix(ds, 2) + " m", COLOR.big],
        ["弦长 |AB|", fix(chord, 2) + " m", COLOR.small],
        ["Δs/Δt", fix(ds / dt, 2) + " m/s", COLOR.v],
        ["v = ωr", fix(v, 2) + " m/s", COLOR.v]
      ];
      var rowH = 30 * k, pad = 16 * k;
      var ph = 44 * k + lines.length * rowH + 34 * k;
      panel(ctx, px, py, pw, ph);
      txt(ctx, "读数与验证", px + pad, py + 22 * k, COLOR.text, 14);
      var ly = py + 54 * k;
      for (var i = 0; i < lines.length; i++) {
        txt(ctx, lines[i][0], px + pad, ly, COLOR.dim, 12);
        txt(ctx, lines[i][1], px + pw - pad, ly, lines[i][2], 13, "right");
        ly += rowH;
      }
      txt(ctx, "v = Δs/Δt（Δt→0）", px + pw / 2, py + ph - 18 * k, COLOR.v, 14, "center");

      var concl = limitLin
        ? "Δt→0：弦与弧重合，割线方向→切线方向 → 线速度沿切线"
        : "Δt 越小，弦越接近弧；线速度方向始终沿该点切线";
      txt(ctx, concl, 16, h - 46, COLOR.ok, 12, "left");
      txt(ctx, "蓝:弧Δs　灰虚线:弦AB　绿:线速度v(切线)　橙:半径　点:A当前位置", 16, h - 22, COLOR.dim, 11, "left");
    }
  };

  /* ---------- 动画②：角速度（图6.1-3） ---------- */
  var showChord = false;
  var demoAngular = {
    id: "ch6-angular-velocity",
    title: "第六章 第1节 · 角速度（半径扫角）",
    icon: "⟳",
    replica: true,
    desc: "图6.1-3：物体在 Δt 内由 A 运动到 B，半径 OA 转过角度 Δθ，角速度 ω = Δθ/Δt（单位 rad/s）。弧长 Δs = r·Δθ，故 v = ωr。调节 r、ω、Δt，观察扫角、弧长与二者的关系。",
    params: [
      { key: "r", label: "半径 r", min: 0.5, max: 5, step: 0.1, value: 3, unit: "m" },
      { key: "omega", label: "角速度 ω", min: 0.2, max: 6, step: 0.1, value: 1.5, unit: "rad/s" },
      { key: "dt", label: "计时 Δt", min: 0.1, max: 2, step: 0.1, value: 1, unit: "s" }
    ],
    formula: "ω = Δθ/Δt　Δθ = ωΔt　Δs = r·Δθ　v = ωr",
    metrics: function (p, t) {
      var dth = p.omega * p.dt;
      return [
        { label: "计时 Δt", value: p.dt, unit: "s" },
        { label: "扫角 Δθ = ωΔt", value: dth, unit: "rad" },
        { label: "角速度 ω = Δθ/Δt", value: p.omega, unit: "rad/s" },
        { label: "弧长 Δs = rΔθ", value: p.r * dth, unit: "m" },
        { label: "线速度 v = ωr", value: p.r * p.omega, unit: "m/s" },
        { label: "周期 T = 2π/ω", value: 2 * PI / p.omega, unit: "s" }
      ];
    },
    notes: function (p, t) {
      var dth = p.omega * p.dt;
      return {
        title: "第六章 第1节 · 角速度（半径扫角）",
        lines: [
          "① 物体在 Δt = " + fix(p.dt, 2) + " s 内由 A 运动到 B，半径 OA 转过 Δθ = " + fix(dth, 3) + " rad。",
          "② 角速度 ω = Δθ/Δt = " + fix(p.omega, 2) + " rad/s，用来描述半径转动的快慢；单位弧度每秒（rad/s）。",
          "③ 弧长与圆心角满足 Δs = r·Δθ = " + fix(p.r * dth, 2) + " m；两边同除以 Δt 得 v = ωr = " + fix(p.r * p.omega, 2) + " m/s。",
          "④ 匀速圆周运动的 ω 恒定，周期 T = 2π/ω = " + fix(2 * PI / p.omega, 2) + " s。点按钮可叠加弦 AB 与弧 AB 对比。"
        ]
      };
    },
    actions: [
      {
        label: function () { return showChord ? "隐藏弦 AB" : "显示弦 AB 对比"; },
        title: "叠加弦 AB，与弧长 Δs 对比（Δθ 越小时二者越接近）",
        onClick: function () { showChord = !showChord; }
      },
      photoAction()
    ],
    onReset: function () { showChord = false; },
    draw: function (ctx, w, h, p, t) {
      bg(ctx, w, h);
      var dth = p.omega * p.dt;
      var leftW = Math.max(360, w * 0.62);
      var cx = leftW * 0.5, cy = h * 0.54;
      photoBackdrop(ctx, cx, cy, leftW, h);
      // 固定像素/米比例：圆随半径真实变大，挤占其它空间也在所不惜。
      var scale = Math.min(leftW, h) * 0.085;
      var R = p.r * scale;
      var thA = (p.omega * t) % (2 * PI);
      var thB = thA + dth;
      var Ax = cx + R * Math.cos(thA), Ay = cy + R * Math.sin(thA);
      var Bx = cx + R * Math.cos(thB), By = cy + R * Math.sin(thB);

      txt(ctx, "角速度：半径在 Δt 内扫过 Δθ（图6.1-3）", leftW / 2, 30, COLOR.text, 14, "center");

      ctx.fillStyle = "rgba(201,166,255,0.13)";
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, thA, thB); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.2)"; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, PI * 2); ctx.stroke();
      ctx.strokeStyle = COLOR.big; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(Ax, Ay); ctx.stroke();
      ctx.strokeStyle = COLOR.small; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(Bx, By); ctx.stroke();
      ctx.strokeStyle = COLOR.v; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy, R, thA, thB); ctx.stroke();
      if (showChord) {
        ctx.strokeStyle = COLOR.omega; ctx.lineWidth = 1.6; ctx.setLineDash([5, 3]);
        ctx.beginPath(); ctx.moveTo(Ax, Ay); ctx.lineTo(Bx, By); ctx.stroke();
        ctx.setLineDash([]);
      }

      ball(ctx, cx, cy, 5, COLOR.point, false);
      txt(ctx, "O", cx - 14, cy + 14, COLOR.dim, 12);
      ball(ctx, Ax, Ay, 7, COLOR.big, false);
      txt(ctx, "A", Ax - 16, Ay - 8, COLOR.big, 12);
      ball(ctx, Bx, By, 7, COLOR.small, false);
      txt(ctx, "B", Bx + 8, By + 2, COLOR.small, 12);
      if (dth > 0.02) {
        ctx.strokeStyle = COLOR.omega; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx, cy, R * 0.34, thA, thB); ctx.stroke();
        var mid = (thA + thB) / 2;
        txt(ctx, "Δθ=" + fix(dth, 2) + "rad", cx + (R * 0.42) * Math.cos(mid), cy + (R * 0.42) * Math.sin(mid), COLOR.omega, 12);
      }
      txt(ctx, "Δs=" + fix(p.r * dth, 2) + "m", cx + (R + 16) * Math.cos((thA + thB) / 2), cy + (R + 16) * Math.sin((thA + thB) / 2), COLOR.v, 12);

      var k = classroomK();
      var px = leftW + 16, py = 60, pw = w - px - 16;
      var lines = [
        ["Δt", fix(p.dt, 2) + " s", COLOR.big],
        ["Δθ = ωΔt", fix(dth, 3) + " rad", COLOR.omega],
        ["ω = Δθ/Δt", fix(p.omega, 2) + " rad/s", COLOR.omega],
        ["弧长 Δs = rΔθ", fix(p.r * dth, 2) + " m", COLOR.big],
        ["v = ωr", fix(p.r * p.omega, 2) + " m/s", COLOR.v],
        ["周期 T = 2π/ω", fix(2 * PI / p.omega, 2) + " s", COLOR.dim]
      ];
      var rowH = 30 * k, pad = 16 * k;
      var ph = 44 * k + lines.length * rowH + 34 * k;
      panel(ctx, px, py, pw, ph);
      txt(ctx, "读数与验证", px + pad, py + 22 * k, COLOR.text, 14);
      var ly = py + 54 * k;
      for (var i = 0; i < lines.length; i++) {
        txt(ctx, lines[i][0], px + pad, ly, COLOR.dim, 12);
        txt(ctx, lines[i][1], px + pw - pad, ly, lines[i][2], 13, "right");
        ly += rowH;
      }
      txt(ctx, "v = ωr", px + pw / 2, py + ph - 18 * k, COLOR.v, 15, "center");

      txt(ctx, "ω 描述半径转动快慢：Δt 内扫过 Δθ=ωΔt，弧长 Δs=rΔθ，故 v=ωr", 16, h - 46, COLOR.ok, 12, "left");
      txt(ctx, "蓝:OA初　橙:OB末　绿:弧Δs　紫扇形:扫角Δθ　" + (showChord ? "紫虚线:弦AB" : "点按钮看弦长"), 16, h - 22, COLOR.dim, 11, "left");
    }
  };

  // 注册（覆盖同名，若已存在）
  function register(d) {
    var demos = window.DEMOS || [];
    var map = window.DEMO_MAP || {};
    var idx = -1;
    for (var i = 0; i < demos.length; i++) if (demos[i].id === d.id) idx = i;
    if (idx >= 0) demos[idx] = d; else demos.push(d);
    map[d.id] = d;
    window.DEMOS = demos;
    window.DEMO_MAP = map;
  }
  register(demo);
  register(demoLinear);
  register(demoAngular);
})();
