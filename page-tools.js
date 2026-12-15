(function () {
  "use strict";

  // 页面工具：整页缩放（100%–200%）+ 点击/板书双模式 + 板书三档笔迹。
  // 独立脚本，不依赖 app.js 的内部状态。

  var MIN_SCALE = 1;
  var MAX_SCALE = 2;
  var STEP = 0.1;

  var scale = 1;
  var mode = "click";
  var drawing = false;
  var last = null;
  var erasing = false;
  var pen = { color: "#1f2a33", width: 4 };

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

  // html 缩放整页；浮层与板书层用反向 zoom 抵消，保持视觉尺寸与指针坐标稳定。
  function applyZoom() {
    root.style.zoom = scale === 1 ? "" : String(scale);
    var inv = String(1 / scale);
    if (layer) layer.style.zoom = inv;
    if (tools) tools.style.zoom = inv;
    if (zoomLabel) zoomLabel.textContent = Math.round(scale * 100) + "%";
    requestAnimationFrame(function () { resizeBoard(true); });
  }

  function setScale(v) {
    var next = clampScale(v);
    if (next === scale) return;
    scale = next;
    applyZoom();
  }

  function resizeBoard(preserve) {
    if (!canvas || !ctx) return;
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    var targetW = Math.round(w * dpr);
    var targetH = Math.round(h * dpr);
    if (canvas.width === targetW && canvas.height === targetH) return;

    var backup = null;
    if (preserve && canvas.width && canvas.height) {
      backup = document.createElement("canvas");
      backup.width = canvas.width;
      backup.height = canvas.height;
      backup.getContext("2d").drawImage(canvas, 0, 0);
    }
    canvas.width = targetW;
    canvas.height = targetH;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (backup) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(backup, 0, 0);
      ctx.restore();
    }
  }

  function pos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  // 擦除时用 destination-out 真实抹掉像素，橡皮直径约为当前笔迹的 3 倍。
  function brushSize() {
    return erasing ? Math.max(16, pen.width * 3) : pen.width;
  }

  function applyBrush() {
    ctx.globalCompositeOperation = erasing ? "destination-out" : "source-over";
    ctx.strokeStyle = erasing ? "rgba(0,0,0,1)" : pen.color;
    ctx.fillStyle = erasing ? "rgba(0,0,0,1)" : pen.color;
    ctx.lineWidth = brushSize();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }

  function dot(p) {
    applyBrush();
    ctx.beginPath();
    ctx.arc(p.x, p.y, brushSize() / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }

  function onDown(e) {
    if (mode !== "board" || !ctx) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    drawing = true;
    last = pos(e);
    dot(last);
  }

  function onMove(e) {
    if (!drawing || !ctx) return;
    e.preventDefault();
    var p = pos(e);
    applyBrush();
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    last = p;
  }

  function onUp(e) {
    if (!drawing) return;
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
    if (layer) layer.hidden = !board;
    if (penTools) penTools.hidden = !board;
    if (board) {
      resizeBoard(false);
      if (tools && typeof tools.focus === "function") tools.focus();
    }
  }

  function clearBoard() {
    if (!canvas || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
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
    window.addEventListener("resize", function () { resizeBoard(true); });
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
