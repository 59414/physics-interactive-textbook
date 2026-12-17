(function () {
  "use strict";

  // 页面工具：整页缩放（100%–200%）+ 点击/板书双模式 + 板书三档笔迹。
  // 电子书与动画弹窗各有一份独立板书层与独立笔迹数据，共用同一套工具和模式。

  var MIN_SCALE = 1;
  var MAX_SCALE = 2;
  var STEP = 0.1;

  var scale = 1;
  var baseWidth = 0; // 放大前的内容宽度，放大后保持布局宽度以产生横向滚动区域
  var mode = "click";
  var erasing = false;
  var pen = { color: "#1f2a33", width: 4 };

  // 双指平移状态（全局，作用于窗口滚动）
  var pointers = new Map();
  var panMode = false;
  var panLast = null;

  // 两块完全独立的板书：笔迹、画布、图层互不共享。
  function makeBoard(layerId, canvasId) {
    var layer = document.getElementById(layerId);
    var canvas = document.getElementById(canvasId);
    return {
      layer: layer,
      canvas: canvas,
      ctx: canvas ? canvas.getContext("2d") : null,
      strokes: [],   // [{points:[{x,y}], color, width, erase}]
      active: null,
      drawing: false,
      last: null
    };
  }
  var ebook = makeBoard("boardLayer", "boardCanvas");
  var lab = makeBoard("labBoardLayer", "labBoardCanvas");

  var root = document.documentElement;
  var modal = document.getElementById("labModal");
  var tools = document.getElementById("pageTools");
  var zoomLabel = document.getElementById("zoomLabel");
  var penTools = document.getElementById("penTools");
  var btnClick = document.getElementById("modeClick");
  var btnBoard = document.getElementById("modeBoard");
  var btnErase = document.getElementById("boardErase");

  function labOpen() { return !!(modal && !modal.hidden); }
  function currentBoard() { return labOpen() ? lab : ebook; }

  function clampScale(v) {
    return Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.round(v * 10) / 10));
  }

  // html 缩放整页；工具栏用反向 zoom 抵消，保持视觉尺寸稳定。
  // 两块板书层都跟随页面缩放，笔迹按文档坐标重绘以与内容对齐。
  function applyZoom() {
    if (scale === 1 || !baseWidth) {
      baseWidth = document.documentElement.clientWidth || window.innerWidth;
    }
    root.style.zoom = scale === 1 ? "" : String(scale);
    var inv = String(1 / scale);
    if (tools) tools.style.zoom = inv;
    if (zoomLabel) zoomLabel.textContent = Math.round(scale * 100) + "%";
    if (document.body) {
      // 放大时弹窗内容超出视口：放开弹窗根容器滚动，用户可拖到任意位置。
      document.body.classList.toggle("zoomed", scale > 1);
      if (scale > 1) {
        var minW = Math.round(window.innerWidth / scale);
        document.body.style.width = Math.max(baseWidth, minW) + "px";
      } else {
        document.body.style.width = "";
      }
    }
    requestAnimationFrame(function () {
      [ebook, lab].forEach(function (b) { if (b.layer && !b.layer.hidden) { resizeBoard(b); redraw(b); } });
    });
  }

  function setScale(v) {
    var next = clampScale(v);
    if (next === scale) return;
    scale = next;
    applyZoom();
  }

  function resizeBoard(b) {
    if (!b || !b.canvas || !b.ctx) return;
    var rect = b.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    var targetW = Math.round(w * dpr);
    var targetH = Math.round(h * dpr);
    if (b.canvas.width === targetW && b.canvas.height === targetH) return;
    b.canvas.width = targetW;
    b.canvas.height = targetH;
  }

  // 文档坐标（未缩放）→ 画布内的视觉坐标（CSS 像素，ctx 已按 dpr 变换）。
  function docPoint(e, b) {
    var r = b.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }
  function vis(p) { return { x: p.x * scale, y: p.y * scale }; }

  function brushOf(erase, width) { return erase ? Math.max(16, width * 3) : width; }
  function applyBrush(b, erase, color, width) {
    var ctx = b.ctx;
    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    ctx.strokeStyle = erase ? "rgba(0,0,0,1)" : color;
    ctx.fillStyle = erase ? "rgba(0,0,0,1)" : color;
    ctx.lineWidth = brushOf(erase, width);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  function drawDot(b, v, erase, color, width) {
    applyBrush(b, erase, color, width);
    b.ctx.beginPath();
    b.ctx.arc(v.x, v.y, brushOf(erase, width) / 2, 0, Math.PI * 2);
    b.ctx.fill();
    b.ctx.globalCompositeOperation = "source-over";
  }

  // 按文档坐标重绘指定板书层的全部笔迹。
  function redraw(b) {
    if (!b || !b.canvas || !b.ctx) return;
    var ctx = b.ctx;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, b.canvas.width, b.canvas.height);
    ctx.restore();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.strokes.forEach(function (st) {
      if (!st.points.length) return;
      applyBrush(b, st.erase, st.color, st.width);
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

  function redrawAll() { [ebook, lab].forEach(redraw); }

  function panCenter() {
    var sx = 0, sy = 0, n = 0;
    pointers.forEach(function (p) { sx += p.x; sy += p.y; n++; });
    return n ? { x: sx / n, y: sy / n } : null;
  }

  // 当前放大状态下的滚动容器：动画弹窗打开且放大时是弹窗本身，否则是窗口。
  // 动画弹窗放大时根容器 .modal-root 才是 overflow:auto 的滚动盒，window 滚动对它无效。
  function panHost() {
    return scale > 1 && labOpen() && modal ? modal : null;
  }
  function panBy(dx, dy) {
    var host = panHost();
    if (host) {
      host.scrollLeft += dx;
      host.scrollTop += dy;
    } else {
      window.scrollBy({ left: dx, top: dy, behavior: "instant" });
    }
  }

  function onDown(e, b) {
    if (mode !== "board" || !b.ctx) return;
    e.preventDefault();
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size >= 2) {
      if (b.active) { b.strokes.push(b.active); b.active = null; }
      b.drawing = false;
      panMode = true;
      panLast = panCenter();
      try { b.canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      return;
    }
    try { b.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    b.drawing = true;
    var d = docPoint(e, b);
    b.active = { points: [d], erase: erasing, color: pen.color, width: pen.width };
    var v = vis(d);
    drawDot(b, v, erasing, pen.color, pen.width);
    b.last = v;
  }

  function onMove(e, b) {
    if (mode !== "board" || !b.ctx) return;
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (panMode) {
      e.preventDefault();
      if (pointers.size >= 2) {
        var c = panCenter();
        // 横纵双向都平移到当前滚动容器（弹窗放大时是 #labModal，否则是 window）。
        panBy((panLast.x - c.x) / scale, (panLast.y - c.y) / scale);
        panLast = c;
      }
      return;
    }
    if (!b.drawing || !b.active) return;
    e.preventDefault();
    var d = docPoint(e, b);
    b.active.points.push(d);
    var v = vis(d);
    applyBrush(b, b.active.erase, b.active.color, b.active.width);
    b.ctx.beginPath();
    b.ctx.moveTo(b.last.x, b.last.y);
    b.ctx.lineTo(v.x, v.y);
    b.ctx.stroke();
    b.ctx.globalCompositeOperation = "source-over";
    b.last = v;
  }

  function onUp(e, b) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) { panMode = false; panLast = null; }
    if (b.active) { b.strokes.push(b.active); b.active = null; }
    b.drawing = false;
    b.last = null;
    try { b.canvas.releasePointerCapture(e.pointerId); } catch (err) {}
  }

  // 放大后「点击模式」的鼠标拖动平移：按住空白处拖动即可上下左右任意移动。
  // 板书模式单指仍用于书写、双指平移，故此处只在点击模式启用鼠标拖动。
  var dragPan = null;
  function isInteractive(el) {
    return !!(el && el.closest && el.closest(
      "button, input, a, label, select, textarea, [data-close], .stage-actions, .stage-toolbar, .page-tools"
    ));
  }
  function onDragDown(e) {
    if (scale <= 1 || mode !== "click") return;
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (isInteractive(e.target)) return;
    dragPan = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  function onDragMove(e) {
    if (!dragPan || e.pointerId !== dragPan.id) return;
    var dx = e.clientX - dragPan.x, dy = e.clientY - dragPan.y;
    if (!dx && !dy) return;
    e.preventDefault();
    // 抓取式平移：内容跟随鼠标方向移动，反向滚动容器。
    panBy(-dx / scale, -dy / scale);
    dragPan.x = e.clientX; dragPan.y = e.clientY;
  }
  function onDragUp(e) {
    if (dragPan && e.pointerId === dragPan.id) dragPan = null;
  }

  function setMode(next) {
    mode = next;
    var board = mode === "board";
    document.body.classList.toggle("board-mode", board);
    if (btnClick) btnClick.classList.toggle("active", !board);
    if (btnBoard) btnBoard.classList.toggle("active", board);
    // 板书图层始终可见：切回点击模式只关闭指针事件，不清空也不隐藏笔迹。
    [ebook, lab].forEach(function (b) {
      if (b.layer) b.layer.classList.toggle("board-passive", !board);
    });
    if (penTools) penTools.hidden = !board;
    if (board) {
      var b = currentBoard();
      resizeBoard(b);
      redraw(b);
      if (tools && typeof tools.focus === "function") tools.focus();
    }
  }

  function clearBoard(b) {
    if (!b) return;
    b.strokes.length = 0;
    b.active = null;
    redraw(b);
  }

  function clearCurrent() { clearBoard(currentBoard()); }

  function bindCanvas(b) {
    if (!b.canvas) return;
    b.canvas.addEventListener("pointerdown", function (e) { onDown(e, b); });
    b.canvas.addEventListener("pointermove", function (e) { onMove(e, b); });
    b.canvas.addEventListener("pointerup", function (e) { onUp(e, b); });
    b.canvas.addEventListener("pointercancel", function (e) { onUp(e, b); });
    b.canvas.addEventListener("pointerleave", function (e) { onUp(e, b); });
  }

  // 弹窗打开/关闭时同步作用域：切换当前作用的板书层。
  // 动画笔迹在关闭弹窗后继续保留，切回动画时原样恢复；只有点“清空”或离开页面才真正清除。
  function syncScope(prevOpen) {
    var open = labOpen();
    document.body.classList.toggle("lab-open", open);
    if (ebook.layer) ebook.layer.hidden = false;
    if (lab.layer) lab.layer.hidden = !open;
    var b = currentBoard();
    resizeBoard(b);
    redraw(b);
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

    // 红→紫渐变色标：与 CSS 轨道一致，滑动位置按比例在相邻停靠点间插值。
    var RAMP = [
      { t: 0,    c: [229, 57, 53] },   // 红 #e53935
      { t: 32,   c: [240, 50, 139] },  // 品红 #f0328b
      { t: 65,   c: [142, 36, 170] },  // 紫 #8e24aa
      { t: 100,  c: [91, 44, 175] }    // 深紫 #5b2caf
    ];
    function rampColor(v) {
      var x = Math.max(0, Math.min(100, Number(v)));
      for (var i = 0; i < RAMP.length - 1; i++) {
        var a = RAMP[i], b = RAMP[i + 1];
        if (x <= b.t) {
          var f = (x - a.t) / (b.t - a.t);
          var r = Math.round(a.c[0] + (b.c[0] - a.c[0]) * f);
          var g = Math.round(a.c[1] + (b.c[1] - a.c[1]) * f);
          var bl = Math.round(a.c[2] + (b.c[2] - a.c[2]) * f);
          return "#" + [r, g, bl].map(function (n) { return ("0" + n.toString(16)).slice(-2); }).join("");
        }
      }
      return "#5b2caf";
    }
    var colorRange = document.getElementById("penColorRange");
    function syncThumb() {
      if (colorRange) colorRange.style.setProperty("--c", pen.color);
    }
    if (colorRange) {
      var applyRange = function () {
        pen.color = rampColor(colorRange.value);
        setErasing(false);
        syncThumb();
        // 滑动取色后取消白色按钮的选中态。
        document.querySelectorAll("[data-pen-color]").forEach(function (b) { b.classList.remove("active"); });
      };
      colorRange.addEventListener("input", applyRange);
      colorRange.addEventListener("change", applyRange);
    }
    // 白色按钮：单独点击选中，取消滑动条的取色态由拇指颜色同步体现。
    document.querySelectorAll("[data-pen-color]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        pen.color = btn.getAttribute("data-pen-color");
        setErasing(false);
        document.querySelectorAll("[data-pen-color]").forEach(function (b) {
          b.classList.toggle("active", b === btn);
        });
        syncThumb();
      });
    });
    syncThumb();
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
    if (clearBtn) clearBtn.addEventListener("click", clearCurrent);

    bindCanvas(ebook);
    bindCanvas(lab);

    // 点击模式放大后的鼠标拖动平移：捕获阶段监听，覆盖舞台与弹窗空白处。
    document.addEventListener("pointerdown", onDragDown, true);
    document.addEventListener("pointermove", onDragMove, true);
    document.addEventListener("pointerup", onDragUp, true);
    document.addEventListener("pointercancel", onDragUp, true);

    window.addEventListener("resize", function () {
      if (scale > 1) applyZoom(); // 放大状态下窗口变化，重新计算可滚动区域
      else { [ebook, lab].forEach(function (b) { if (b.layer && !b.layer.hidden) { resizeBoard(b); redraw(b); } }); }
    });
    // 笔迹仅存于内存，不写入 localStorage/sessionStorage；离开页面时显式清空，退出后不保存任何痕迹。
    window.addEventListener("pagehide", function () { [ebook, lab].forEach(clearBoard); });
    document.addEventListener("keydown", function (e) {
      if (mode !== "board") return;
      // 板书模式下屏蔽翻页/播放快捷键，避免误触。
      if ([" ", "Spacebar", "ArrowLeft", "ArrowRight", "r", "R"].indexOf(e.key) >= 0) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
  }

  if (modal) {
    var prev = labOpen();
    new MutationObserver(function () {
      var was = prev;
      prev = labOpen();
      syncScope(was);
    }).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
  }

  bind();
  applyZoom();
  setMode("click");
  syncScope(false);
})();
