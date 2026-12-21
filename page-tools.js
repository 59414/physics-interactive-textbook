(function () {
  "use strict";

  // 页面工具：整页缩放（100%–200%）+ 点击/板书双模式 + 板书三档笔迹。
  // 电子书与动画弹窗各有一份独立板书层与独立笔迹数据，共用同一套工具和模式。

  var MIN_SCALE = 1;
  var MAX_SCALE = 2;
  var STEP = 0.1;
  var HISTORY_LIMIT = 50; // 撤销/重做栈上限，防止长时间书写内存膨胀

  var scale = 1;
  var baseWidth = 0; // 放大前的内容宽度，放大后保持布局宽度以产生横向滚动区域
  var mode = "click";
  var erasing = false;
  var pen = { color: "#1f2a33", width: 4 };

  // 两块板书各自记忆笔色：电子书白底默认墨色，动画弹窗深色底默认亮色（白）。
  // touched 标记用户是否主动选过色——选过后切换作用域不再用默认值覆盖。
  var penByBoard = {
    ebook: { color: "#1f2a33", touched: false },
    lab: { color: "#ffffff", touched: false }
  };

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
      last: null,
      undo: [],      // 撤销栈：每项是 strokes 的深拷贝快照
      redo: [],      // 重做栈
      pageKey: null, // 当前页 key（仅 ebook 使用）
      pages: null    // pageKey -> {strokes, undo, redo}（仅 ebook 使用）
    };
  }
  var ebook = makeBoard("boardLayer", "boardCanvas");
  ebook.pages = Object.create(null); // 电子书每页一份独立笔迹/历史
  var lab = makeBoard("labBoardLayer", "labBoardCanvas");
  lab.demos = Object.create(null);   // 动画板书按 demoId 归档：demoId -> {strokes, undo, redo}
  lab.demoKey = null;                // 当前动画 demoId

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

  // 落笔磁吸：动画板书落笔时，若指针靠近动画中的质点圆心（由 app.js 通用
  // 锚点捕获层发布到 window.__BOARD_ANCHORS__，客户端坐标），则把起点吸附
  // 到该圆心，使批注精确落在运动物体/矢量端点上。电子书板书不参与磁吸。
  // 磁吸只影响落笔起点，后续笔迹仍自由跟随指针，不锁死。
  function magnetize(e, b) {
    if (b !== lab || !labOpen()) return { x: e.clientX, y: e.clientY };
    var anchors = window.__BOARD_ANCHORS__ || [];
    if (!anchors.length) return { x: e.clientX, y: e.clientY };
    var threshold = 18 * scale; // 视觉 18px（缩放后按比例）
    var best = null, bestD = Infinity;
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i];
      var d = Math.hypot(a.x - e.clientX, a.y - e.clientY);
      if (d < bestD) { bestD = d; best = a; }
    }
    if (best && bestD <= threshold) return { x: best.x, y: best.y };
    return { x: e.clientX, y: e.clientY };
  }

  // 课堂模式：笔迹在渲染层放大（与画布文字同步），存储 width 保持原值，
  // 因此关闭课堂模式后可无损复原，草稿跨模式通用。缩放系数复用 app.js 暴露的规格。
  function penScale() {
    if (typeof document === "undefined" || !document.body || !document.body.classList.contains("classroom-mode")) return 1;
    var specs = window.__CLASSROOM_SPECS__;
    return (specs && specs.line) ? specs.line : 1.5;
  }
  function brushOf(erase, width) {
    var base = erase ? Math.max(16, width * 3) : width;
    return base * penScale();
  }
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
        // 二次贝塞尔中点法：用相邻点中点作端点、原点作控制点，消除快速书写的折线棱角。
        // 数据结构不变（仍是 points 数组），已保存草稿完全兼容。
        ctx.moveTo(p0.x, p0.y);
        for (var i = 1; i < st.points.length - 1; i++) {
          var cur = vis(st.points[i]);
          var next = vis(st.points[i + 1]);
          ctx.quadraticCurveTo(cur.x, cur.y, (cur.x + next.x) / 2, (cur.y + next.y) / 2);
        }
        var plast = vis(st.points[st.points.length - 1]);
        ctx.lineTo(plast.x, plast.y);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
    });
  }

  function redrawAll() { [ebook, lab].forEach(redraw); }

  /* ---------- 电子书按页切换板书 ----------
     电子书每页一份独立笔迹与撤销历史。翻页时把当前页状态存入 pages，
     再载入目标页状态；若该页从未写过，尝试从本机草稿恢复。lab 不参与。 */
  function archiveEbookPage() {
    if (ebook.pageKey == null) return;
    ebook.pages[ebook.pageKey] = {
      strokes: ebook.strokes,
      undo: ebook.undo,
      redo: ebook.redo
    };
  }
  function switchEbookPage(key) {
    if (!key || key === ebook.pageKey) return;
    archiveEbookPage();
    ebook.pageKey = key;
    var rec = ebook.pages[key];
    if (rec) {
      ebook.strokes = rec.strokes;
      ebook.undo = rec.undo;
      ebook.redo = rec.redo;
    } else {
      // 新页：从该页草稿恢复（若存在），restore 会把恢复动作记入 undo。
      ebook.strokes = [];
      ebook.undo = [];
      ebook.redo = [];
      loadBoard(ebook);
    }
    ebook.active = null;
    ebook.drawing = false;
    ebook.last = null;
    if (ebook.layer && !ebook.layer.hidden) { resizeBoard(ebook); redraw(ebook); }
  }

  /* ---------- 动画板书按 demo 切换 ----------
     每个演示动画一份独立笔迹与撤销历史，切换动画时归档当前 demo，
     再载入目标 demo；若该 demo 从未写过，尝试从本机草稿恢复。 */
  function archiveLabDemo() {
    if (lab.demoKey == null) return;
    lab.demos[lab.demoKey] = {
      strokes: lab.strokes,
      undo: lab.undo,
      redo: lab.redo
    };
  }
  function switchLabDemo(key) {
    if (!key || key === lab.demoKey) return;
    archiveLabDemo();
    lab.demoKey = key;
    var rec = lab.demos[key];
    if (rec) {
      lab.strokes = rec.strokes;
      lab.undo = rec.undo;
      lab.redo = rec.redo;
    } else {
      // 新动画：清空上一动画残留笔迹，再从该 demo 草稿恢复（若存在）。
      lab.strokes = [];
      lab.undo = [];
      lab.redo = [];
      loadBoard(lab);
    }
    lab.active = null;
    lab.drawing = false;
    lab.last = null;
    if (lab.layer && !lab.layer.hidden) { resizeBoard(lab); redraw(lab); }
  }

  /* ---------- 撤销 / 重做 ----------
     快照存 strokes 的深拷贝；在每次"改变笔迹的动作之前"入栈，
     因此撤销能回到上一状态。Ctrl+Z / Ctrl+Y（含 Ctrl+Shift+Z）。 */
  function snapshot(b) {
    return b.strokes.map(function (st) {
      return {
        points: st.points.map(function (p) { return { x: p.x, y: p.y }; }),
        color: st.color, width: st.width, erase: st.erase
      };
    });
  }
  function pushUndo(b) {
    if (!b) return;
    b.undo.push(snapshot(b));
    if (b.undo.length > HISTORY_LIMIT) b.undo.shift();
    b.redo.length = 0;
  }
  function restore(b, strokes) {
    b.strokes = strokes;
    b.active = null;
    b.drawing = false;
    b.last = null;
    redraw(b);
  }
  function undoBoard(b) {
    if (!b || !b.undo.length) return false;
    b.redo.push(snapshot(b));
    restore(b, b.undo.pop());
    return true;
  }
  function redoBoard(b) {
    if (!b || !b.redo.length) return false;
    b.undo.push(snapshot(b));
    restore(b, b.redo.pop());
    return true;
  }
  function undoCurrent() { undoBoard(currentBoard()); }
  function redoCurrent() { redoBoard(currentBoard()); }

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
    // 一笔开始前记录当前状态到撤销栈（清空 redo），使本次书写可撤销。
    pushUndo(b);
    var magnet = magnetize(e, b);
    var d = docPoint({ clientX: magnet.x, clientY: magnet.y }, b);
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
    // 抬笔后用中点法贝塞尔平滑重绘整板，消除书写过程中的折线棱角。
    redraw(b);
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
  // 退出页面时清空所有页的内存笔迹（每页独立存储后，不能只清当前页）。
  function clearAllPages(b) {
    if (!b) return;
    clearBoard(b);
    if (b.pages) { b.pageKey = null; b.pages = Object.create(null); }
  }
  // 退出页面时清空所有动画的内存笔迹（每个 demo 独立存储后，不能只清当前 demo）。
  function clearAllDemos(b) {
    if (!b) return;
    clearBoard(b);
    if (b.demos) { b.demoKey = null; b.demos = Object.create(null); }
  }

  function clearCurrent() {
    var b = currentBoard();
    if (b && b.strokes.length) { pushUndo(b); clearBoard(b); }
    else clearBoard(b);
  }

  /* ---------- 手动保存草稿 ----------
     默认不自动保存：只有用户点"保存草稿"才写入 localStorage。
     电子书一份存档；动画按 demoId 各存一份，互不覆盖。
     退出/刷新后未保存的内存笔迹照旧清空，已保存的草稿下次进入可恢复。 */
  function boardKey(b) {
    if (b === lab) {
      var id = modal && modal.dataset ? modal.dataset.demoId : "";
      return "physbook.board.lab." + (id || "default");
    }
    // 电子书按页区分草稿：bookId/章/页 组成唯一 key。
    return "physbook.board.ebook." + (ebook.pageKey || "default");
  }
  function saveBoard(b) {
    try {
      localStorage.setItem(boardKey(b), JSON.stringify({ strokes: b.strokes, ts: Date.now() }));
      return true;
    } catch (err) { return false; }
  }
  function loadBoard(b) {
    try {
      var raw = localStorage.getItem(boardKey(b));
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.strokes)) return false;
      // 恢复草稿也纳入可撤销：记录恢复前的状态。
      pushUndo(b);
      b.strokes = data.strokes;
      b.active = null;
      redraw(b);
      return data.strokes.length > 0;
    } catch (err) { return false; }
  }
  function clearSaved(b) {
    try { localStorage.removeItem(boardKey(b)); return true; } catch (err) { return false; }
  }
  function toastMsg(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastMsg._t);
    toastMsg._t = setTimeout(function () { el.hidden = true; }, 2200);
  }
  function saveCurrent() {
    var has = currentBoard().strokes.length > 0;
    if (!has) { toastMsg("当前板书为空，无需保存"); return; }
    toastMsg(saveBoard(currentBoard()) ? "草稿已保存到本机" : "保存失败：浏览器不允许本地存储");
  }
  function clearSavedCurrent() {
    var ok = clearSaved(currentBoard());
    toastMsg(ok ? "已删除本机草稿（当前笔迹保留）" : "删除失败");
  }

  function bindCanvas(b) {
    if (!b.canvas) return;
    b.canvas.addEventListener("pointerdown", function (e) { onDown(e, b); });
    b.canvas.addEventListener("pointermove", function (e) { onMove(e, b); });
    b.canvas.addEventListener("pointerup", function (e) { onUp(e, b); });
    b.canvas.addEventListener("pointercancel", function (e) { onUp(e, b); });
    b.canvas.addEventListener("pointerleave", function (e) { onUp(e, b); });
  }

  // 切换作用域时恢复该板记忆的笔色：电子书默认墨色、动画默认亮色（白）。
  // 用户主动选过色（touched）则沿用选色，不被默认值覆盖。同步 UI 拇指与白色按钮选中态。
  function syncPenColor() {
    var isLab = labOpen();
    var rec = isLab ? penByBoard.lab : penByBoard.ebook;
    pen.color = rec.color;
    var range = document.getElementById("penColorRange");
    if (range) range.style.setProperty("--c", pen.color);
    document.querySelectorAll("[data-pen-color]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-pen-color") === pen.color);
    });
  }

  // 弹窗打开/关闭时同步作用域：切换当前作用的板书层。
  // 动画笔迹在关闭弹窗后继续保留，切回动画时原样恢复；只有点“清空”或离开页面才真正清除。
  function syncScope(prevOpen) {
    var open = labOpen();
    document.body.classList.toggle("lab-open", open);
    if (ebook.layer) ebook.layer.hidden = false;
    if (lab.layer) lab.layer.hidden = !open;
    syncPenColor();
    var b = currentBoard();
    resizeBoard(b);
    if (open) {
      // 进入某个演示时切到它自己的板书（归档上一个、载入这个）；
      // 同一演示切出再切回 key 未变，switchLabDemo 内部跳过，保留内存笔迹。
      var key = modal && modal.dataset ? modal.dataset.demoId : "";
      if (key) switchLabDemo(key);
    }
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

    // 七色光色标：红→橙→黄→绿→蓝→靛→紫，与 CSS 轨道一致，滑动位置按比例在相邻停靠点间插值。
    var RAMP = [
      { t: 0,   c: [229, 57, 53] },   // 红 #e53935
      { t: 17,  c: [251, 140, 0] },   // 橙 #fb8c00
      { t: 33,  c: [253, 216, 53] },  // 黄 #fdd835
      { t: 50,  c: [67, 160, 71] },   // 绿 #43a047
      { t: 67,  c: [30, 136, 229] },  // 蓝 #1e88e5
      { t: 83,  c: [57, 73, 171] },   // 靛 #3949ab
      { t: 100, c: [142, 36, 170] }   // 紫 #8e24aa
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
      return "#8e24aa";
    }
    var colorRange = document.getElementById("penColorRange");
    function syncThumb() {
      if (colorRange) colorRange.style.setProperty("--c", pen.color);
    }
    // 记录当前作用域的选色，避免切回时被默认值覆盖。
    function rememberColor() {
      var rec = labOpen() ? penByBoard.lab : penByBoard.ebook;
      rec.color = pen.color;
      rec.touched = true;
    }
    if (colorRange) {
      var applyRange = function () {
        pen.color = rampColor(colorRange.value);
        rememberColor();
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
        rememberColor();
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
    var undoBtn = document.getElementById("boardUndo");
    var redoBtn = document.getElementById("boardRedo");
    if (undoBtn) undoBtn.addEventListener("click", undoCurrent);
    if (redoBtn) redoBtn.addEventListener("click", redoCurrent);
    var clearBtn = document.getElementById("boardClear");
    if (clearBtn) clearBtn.addEventListener("click", clearCurrent);
    var saveBtn = document.getElementById("boardSave");
    if (saveBtn) saveBtn.addEventListener("click", saveCurrent);
    var delBtn = document.getElementById("boardDelete");
    if (delBtn) delBtn.addEventListener("click", clearSavedCurrent);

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
    // 课堂模式切换后笔宽缩放系数变化，重绘板书使笔迹同步放大/复原。
    window.addEventListener("pt-classroom-change", redrawAll);
    // 电子书翻页：切换当前页的独立笔迹（动画弹窗打开时不切换，避免串页）。
    window.addEventListener("pt-page-change", function (e) {
      if (labOpen()) return;
      var key = e && e.detail && e.detail.key;
      if (key) switchEbookPage(key);
    });
    // 切换演示动画：归档当前 demo 笔迹、载入目标 demo（含弹窗已开时直接切换的路径）。
    window.addEventListener("pt-demo-change", function (e) {
      var key = e && e.detail && e.detail.key;
      if (key) switchLabDemo(key);
    });
    // 笔迹仅存于内存，不写入 localStorage/sessionStorage；离开页面时显式清空，退出后不保存任何痕迹。
    window.addEventListener("pagehide", function () { clearAllPages(ebook); clearAllDemos(lab); });
    document.addEventListener("keydown", function (e) {
      if (mode !== "board") return;
      // 撤销 / 重做：Ctrl/Cmd+Z，Ctrl+Y 或 Ctrl/Cmd+Shift+Z。
      var mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key === "z" || e.key === "Z" || e.key === "y" || e.key === "Y")) {
        e.stopImmediatePropagation();
        e.preventDefault();
        if ((e.key === "z" || e.key === "Z") && !e.shiftKey) undoCurrent();
        else redoCurrent();
        return;
      }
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
  // 首次加载时 app.js 已渲染并派发过页面事件，但当时本模块尚未监听，补一次同步。
  if (window.__EBOOK_PAGE__ && window.__EBOOK_PAGE__.key) switchEbookPage(window.__EBOOK_PAGE__.key);
})();
