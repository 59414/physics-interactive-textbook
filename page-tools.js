(function () {
  "use strict";

  // 页面工具：整页缩放（100%–200%）+ 点击/板书双模式 + 板书三档笔迹。
  // 独立脚本，不依赖 app.js 的内部状态。

  var MIN_SCALE = 1;
  var MAX_SCALE = 2;
  var STEP = 0.1;

  var scale = 1;
  var baseWidth = 0; // 放大前的内容宽度，放大后保持布局宽度以产生横向滚动区域
  var mode = "click";
  var drawing = false;
  var last = null;
  var erasing = false;
  var pen = { color: "#1f2a33", width: 4 };

  // 笔迹以「文档坐标」保存（未缩放的 CSS 像素）。板书层用 absolute 覆盖整个文档，
  // 随页面一起滚动，因此笔迹与背景内容保持相对静止；缩放时按 scale 重绘即可对齐。
  var strokes = [];         // [{points:[{x,y}], color, width, erase}]
  var active = null;        // 当前正在书写的笔画
  var pointers = new Map(); // pointerId -> {x,y}，用于识别双指平移
  var panMode = false;
  var panLast = null;

  var root = document.documentElement;
  var layer = document.getElementById("boardLayer");
  var canvas = document.getElementById("boardCanvas");
  var ctx = canvas ? canvas.getContext("2d") : null;
  var tools = document.getElementById("pageTools");
  var zoomLabel = document.getElementById("zoomLabel");
  var penTools = document.getElementById("penTools");
  var btnClick = document.getElementById("modeClick");
  var btnBoard = document.getElementById("modeBoard");
  var btnErase = document.getElementById("boardErase");

  function clampScale(v) {
    return Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.round(v * 10) / 10));
  }

  // html 缩放整页；工具栏用反向 zoom 抵消，保持视觉尺寸稳定。
  // 板书层也跟随页面缩放（不再反向抵消），笔迹按文档坐标重绘以与内容对齐。
  function applyZoom() {
    // 放大时锁定 body 的内容宽度：否则根元素 zoom 会把布局压缩回视口宽度，
    // 放大后没有横向滚动区域，右侧内容无法查看。锁宽后横纵两个方向都可滑动到任意位置。
    if (scale === 1 || !baseWidth) {
      baseWidth = document.documentElement.clientWidth || window.innerWidth;
    }
    root.style.zoom = scale === 1 ? "" : String(scale);
    var inv = String(1 / scale);
    if (tools) tools.style.zoom = inv;
    if (zoomLabel) zoomLabel.textContent = Math.round(scale * 100) + "%";
    if (document.body) {
      if (scale > 1) {
        var minW = Math.round(window.innerWidth / scale);
        document.body.style.width = Math.max(baseWidth, minW) + "px";
      } else {
        document.body.style.width = "";
      }
    }
    requestAnimationFrame(function () { resizeBoard(); redraw(); });
  }

  function setScale(v) {
    var next = clampScale(v);
    if (next === scale) return;
    scale = next;
    applyZoom();
  }

  function resizeBoard() {
    if (!canvas || !ctx) return;
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    var targetW = Math.round(w * dpr);
    var targetH = Math.round(h * dpr);
    if (canvas.width === targetW && canvas.height === targetH) return;
    canvas.width = targetW;
    canvas.height = targetH;
  }

  // 文档坐标（未缩放）→ 画布内的视觉坐标（CSS 像素，ctx 已按 dpr 变换）。
  function docPoint(e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }
  function vis(p) { return { x: p.x * scale, y: p.y * scale }; }

  function brushOf(erase, width) { return erase ? Math.max(16, width * 3) : width; }
  function applyBrush(erase, color, width) {
    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    ctx.strokeStyle = erase ? "rgba(0,0,0,1)" : color;
    ctx.fillStyle = erase ? "rgba(0,0,0,1)" : color;
    ctx.lineWidth = brushOf(erase, width);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  function drawDot(v, erase, color, width) {
    applyBrush(erase, color, width);
    ctx.beginPath();
    ctx.arc(v.x, v.y, brushOf(erase, width) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }

  // 按文档坐标重绘全部笔迹：缩放后与页面内容保持一致。
  function redraw() {
    if (!canvas || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    strokes.forEach(function (st) {
      if (!st.points.length) return;
      applyBrush(st.erase, st.color, st.width);
      var p0 = vis(st.points[0]);
      ctx.beginPath();
      if (st.points.length === 1) {
        ctx.arc(p0.x, p0.y, brushOf(st.erase, st.width) / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(p0.x, p0.y);
        for (var i = 1; i < st.points.length; i++) {
          var p = vis(st.points[i]);
          ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
    });
  }

  function panCenter() {
    var sx = 0, sy = 0, n = 0;
    pointers.forEach(function (p) { sx += p.x; sy += p.y; n++; });
    return n ? { x: sx / n, y: sy / n } : null;
  }

  function onDown(e) {
    if (mode !== "board" || !ctx) return;
    e.preventDefault();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      // 双指：进入平移模式，不在画面上留下笔迹。
      if (active) { strokes.push(active); active = null; }
      drawing = false;
      panMode = true;
      panLast = panCenter();
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      return;
    }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    drawing = true;
    var d = docPoint(e);
    active = { points: [d], erase: erasing, color: pen.color, width: pen.width };
    var v = vis(d);
    drawDot(v, erasing, pen.color, pen.width);
    last = v;
  }

  function onMove(e) {
    if (mode !== "board" || !ctx) return;
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (panMode) {
      e.preventDefault();
      if (pointers.size >= 2) {
        var c = panCenter();
        // 用 instant 覆盖全局 scroll-behavior: smooth，保证双指平移跟手、无延迟。
        if (panLast) window.scrollBy({ left: (panLast.x - c.x) / scale, top: (panLast.y - c.y) / scale, behavior: "instant" });
        panLast = c;
      }
      return;
    }
    if (!drawing || !active) return;
    e.preventDefault();
    var d = docPoint(e);
    active.points.push(d);
    var v = vis(d);
    applyBrush(active.erase, active.color, active.width);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(v.x, v.y);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    last = v;
  }

  function onUp(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) { panMode = false; panLast = null; }
    if (active) { strokes.push(active); active = null; }
    drawing = false;
    last = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  }

  function setMode(next) {
    mode = next;
    var board = mode === "board";
    document.body.classList.toggle("board-mode", board);
    if (btnClick) btnClick.classList.toggle("active", !board);
    if (btnBoard) btnBoard.classList.toggle("active", board);
    // 板书图层始终可见：切回点击模式只关闭指针事件，不清空也不隐藏笔迹。
    if (layer) {
      layer.hidden = false;
      layer.classList.toggle("board-passive", !board);
    }
    if (penTools) penTools.hidden = !board;
    if (board) {
      resizeBoard();
      redraw();
      if (tools && typeof tools.focus === "function") tools.focus();
    }
  }

  function clearBoard() {
    strokes.length = 0;
    active = null;
    redraw();
  }

  function bind() {
    var zin = document.getElementById("zoomIn");
    var zout = document.getElementById("zoomOut");
    if (zin) zin.addEventListener("click", function () { setScale(scale + STEP); });
    if (zout) zout.addEventListener("click", function () { setScale(scale - STEP); });

    if (btnClick) btnClick.addEventListener("click", function () { setMode("click"); });
    if (btnBoard) btnBoard.addEventListener("click", function () { setMode("board"); });

    function setErasing(on) {
      erasing = on;
      if (btnErase) btnErase.classList.toggle("active", on);
    }

    document.querySelectorAll("[data-pen-color]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        pen.color = btn.getAttribute("data-pen-color");
        setErasing(false);
        document.querySelectorAll("[data-pen-color]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
      });
    });
    document.querySelectorAll("[data-pen-width]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        pen.width = Number(btn.getAttribute("data-pen-width"));
        document.querySelectorAll("[data-pen-width]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
      });
    });
    if (btnErase) btnErase.addEventListener("click", function () { setErasing(!erasing); });
    var clearBtn = document.getElementById("boardClear");
    if (clearBtn) clearBtn.addEventListener("click", clearBoard);

    if (canvas) {
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onUp);
      canvas.addEventListener("pointerleave", onUp);
    }
    window.addEventListener("resize", function () {
      if (scale > 1) applyZoom(); // 放大状态下窗口变化，重新计算可滚动区域
      else { resizeBoard(); redraw(); }
    });
    // 笔迹仅存于内存，不写入 localStorage/sessionStorage；离开页面时显式清空，退出后不保存任何痕迹。
    window.addEventListener("pagehide", clearBoard);
    document.addEventListener("keydown", function (e) {
      if (mode !== "board") return;
      // 板书模式下屏蔽翻页/播放快捷键，避免误触。
      if ([" ", "Spacebar", "ArrowLeft", "ArrowRight", "r", "R"].indexOf(e.key) >= 0) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
  }

  bind();
  applyZoom();
  setMode("click");
})();
