(function () {
  "use strict";

  var BOOKS = window.TEXTBOOKS;
  var STATS = window.TEXTBOOK_STATS;
  var DEMO_MAP = window.DEMO_MAP;

  var app = document.getElementById("app");
  var headerNav = document.getElementById("headerNav");
  var footerStat = document.getElementById("footerStat");
  var modal = document.getElementById("labModal");
  var canvas = document.getElementById("labCanvas");
  var ctx = canvas.getContext("2d");
  var stage = document.getElementById("labStage");
  var paramList = document.getElementById("paramList");
  var extraTools = document.getElementById("extraTools");
  var metricList = document.getElementById("metricList");
  var labNotes = document.getElementById("labNotes");
  var toastEl = document.getElementById("toast");

  /* ---------- 通用锚点捕获层 ----------
     不改动任何一个 demo：用 Proxy 包裹 ctx，在 demo.draw 执行期间拦截
     arc() 调用，把"小球/质点圆心"记录为候选锚点（半径 3~14px 的小圆，
     自动排除大圆轨迹与光晕）。帧末按半径升序去重，换算成客户端坐标写入
     window.__BOARD_ANCHORS__，供板书层落笔磁吸。全站动画一次覆盖。 */
  var anchorCapture = null;
  var anchorDrawW = 1, anchorDrawH = 1;
  var boundFns = Object.create(null);
  /* 课堂模式：后排观看时放大画布内标注与矢量线宽。
     同样通过通用代理拦截 font / lineWidth 的赋值，零改任何一个 demo；
     arc 半径保持原值，故锚点磁吸判定不受影响。 */
  var CLASSROOM_FONT_SCALE = 1.8;
  var CLASSROOM_LINE_SCALE = 1.5;
  window.__CLASSROOM_SPECS__ = { font: CLASSROOM_FONT_SCALE, line: CLASSROOM_LINE_SCALE };
  var ctxProxy = new Proxy(ctx, {
    get: function (target, prop) {
      if (prop === "arc") {
        return function (x, y, r) {
          if (anchorCapture && typeof r === "number" && r >= 3 && r <= 14) {
            anchorCapture.push({ x: x, y: y, r: r });
          }
          return target.arc.apply(target, arguments);
        };
      }
      var v = target[prop];
      if (typeof v === "function") {
        if (!boundFns[prop]) boundFns[prop] = v.bind(target);
        return boundFns[prop];
      }
      return v;
    },
    set: function (target, prop, val) {
      if (state.classroomMode && prop === "font" && typeof val === "string") {
        // 只放大 px 数值，保留 weight / family；避免重复放大（用正则一次替换每个 px 数字）。
        val = val.replace(/(\d+(?:\.\d+)?)px/g, function (m, n) {
          return (parseFloat(n) * CLASSROOM_FONT_SCALE).toFixed(1) + "px";
        });
      } else if (state.classroomMode && prop === "lineWidth" && typeof val === "number") {
        val = val * CLASSROOM_LINE_SCALE;
      }
      target[prop] = val;
      return true;
    }
  });

  function publishAnchors() {
    if (!anchorCapture) { window.__BOARD_ANCHORS__ = []; return; }
    var cand = anchorCapture.slice().sort(function (a, b) { return a.r - b.r; });
    var keep = [];
    for (var i = 0; i < cand.length; i++) {
      var near = false;
      for (var j = 0; j < keep.length; j++) {
        if (Math.hypot(cand[i].x - keep[j].x, cand[i].y - keep[j].y) < 14) { near = true; break; }
      }
      if (!near) keep.push(cand[i]);
    }
    var r = canvas.getBoundingClientRect();
    var sx = r.width / anchorDrawW, sy = r.height / anchorDrawH;
    window.__BOARD_ANCHORS__ = keep.map(function (a) {
      return { x: r.left + a.x * sx, y: r.top + a.y * sy, r: a.r };
    });
    anchorCapture = null;
  }

  var state = {
    bookId: null,
    chapterIndex: null,
    demoId: null,
    params: {},
    t: 0,
    playing: true,
    speed: 1,
    lastTs: 0,
    lastMetricUpdate: 0,
    raf: 0,
    toastTimer: 0,
    classroomMode: false
  };
  try { state.classroomMode = localStorage.getItem("pt_classroom") === "1"; } catch (e) {}
  document.body.classList.toggle("classroom-mode", state.classroomMode);

  function findBook(id) {
    for (var i = 0; i < BOOKS.length; i++) if (BOOKS[i].id === id) return BOOKS[i];
    return null;
  }

  function fmt(v) {
    if (typeof v !== "number" || !isFinite(v)) return String(v);
    if (Math.abs(v) >= 100000 || (Math.abs(v) < 0.001 && v !== 0)) return v.toExponential(2);
    return String(Number(v.toPrecision(4)));
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { toastEl.hidden = true; }, 2200);
  }

  /* ---------- 路由 ---------- */
  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, "");
    var parts = raw.split("/").filter(Boolean);
    if (parts[0] === "help") return { view: "help" };
    if (parts[0] === "book" && parts[1]) return { view: "book", bookId: parts[1] };
    if (parts[0] === "chapter" && parts[1] && parts[2] !== undefined) {
      return { view: "chapter", bookId: parts[1], chapterIndex: Number(parts[2]) };
    }
    if (parts[0] === "ebook" && parts[1] && parts[2] !== undefined && parts[3] !== undefined) {
      return {
        view: "ebook",
        bookId: parts[1],
        chapterIndex: Number(parts[2]),
        sectionIndex: Number(parts[3]),
        page: parts[4] !== undefined ? Number(parts[4]) : null
      };
    }
    return { view: "home" };
  }

  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  /* ---------- 页面渲染 ---------- */
  function renderHeaderNav() {
    headerNav.innerHTML = BOOKS.map(function (b) {
      return '<button class="nav-pill" data-book="' + b.id + '" type="button">' + b.name.replace(" 第", "第") + "</button>";
    }).join("") + '<button class="nav-pill" data-help="1" type="button">使用说明</button>';

    headerNav.querySelectorAll("[data-book]").forEach(function (btn) {
      btn.addEventListener("click", function () { go("#/book/" + btn.dataset.book); });
    });
    headerNav.querySelector("[data-help]").addEventListener("click", function () { go("#/help"); });
  }

  function syncNav(route) {
    headerNav.querySelectorAll("[data-book]").forEach(function (btn) {
      btn.classList.toggle("active", route.bookId === btn.dataset.book);
    });
    headerNav.querySelector("[data-help]").classList.toggle("active", route.view === "help");
  }

  function renderHome() {
    app.innerHTML =
      '<div class="page-head">' +
        '<span class="eyebrow">Interactive Physics Textbook</span>' +
        '<h1>把物理课本，翻成可以动手的实验</h1>' +
        '<p>六本人教版高中物理教材，按章节定位到书面知识内容。点击内容中的图示或实验卡片，即可打开占页面 80% 的交互动画，并在下方调节参数与读取实时物理量。</p>' +
      '</div>' +
      '<div class="book-grid">' +
        BOOKS.map(function (b) {
          var demoCount = b.chapters.reduce(function (s, c) {
            return s + c.topics.reduce(function (t, tp) { return t + (tp.demo ? 1 : 0); }, 0);
          }, 0);
          return '<button class="book-card" style="--book-accent:' + b.accent + '" data-book="' + b.id + '" type="button">' +
            '<div class="book-cover-symbol">' + b.symbol + "</div>" +
            "<h2>" + b.name + "</h2>" +
            '<p class="sub">' + b.sub + "</p>" +
            '<div class="book-meta"><span>' + b.chapters.length + " 章 · " + demoCount + " 个交互实验</span><span class=\"go\">翻开 →</span></div>" +
            "</button>";
        }).join("") +
      "</div>";
    app.querySelectorAll("[data-book]").forEach(function (btn) {
      btn.addEventListener("click", function () { go("#/book/" + btn.dataset.book); });
    });
  }

  function renderBook(book) {
    app.innerHTML =
      '<div class="breadcrumb"><button data-home="1" type="button">书架</button><span>/</span><span>' + book.name + "</span></div>" +
      '<div class="chapter-head"><div><span class="eyebrow">' + book.sub + '</span><h1>' + book.name + " · 章节目录</h1>" +
      "<p>点击任一章节，进入对应的书面内容页；内容中的图示与实验均可打开交互动画。</p></div>" +
      '<div class="chapter-count">' + book.chapters.length + "</div></div>" +
      '<div class="chapter-grid">' +
        book.chapters.map(function (c, i) {
          var demos = [];
          c.topics.forEach(function (tp) {
            var d = DEMO_MAP[tp.demo];
            if (d && demos.indexOf(d.title) < 0) demos.push(d.title);
          });
          return '<button class="chapter-card" style="--chapter-accent:' + book.accent + '" data-chapter="' + i + '" type="button">' +
            '<span class="no">' + c.no + "　第 " + (i + 1) + " 章</span>" +
            "<h3>" + c.title + "</h3>" +
            '<p class="lead">' + c.lead + "</p>" +
            '<div class="tags">' + demos.slice(0, 3).map(function (d) { return '<span class="tag">' + d + "</span>"; }).join("") + "</div>" +
            "</button>";
        }).join("") +
      "</div>";
    app.querySelector("[data-home]").addEventListener("click", function () { go("#/"); });
    app.querySelectorAll("[data-chapter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        go("#/chapter/" + book.id + "/" + btn.dataset.chapter);
      });
    });
  }

  function renderChapter(book, idx) {
    var chapter = book.chapters[idx];
    if (!chapter) { renderHome(); return; }
    var toc = chapter.topics.map(function (tp, i) {
      return '<button class="toc-link" data-topic="' + i + '" type="button">' + (i + 1) + "　" + tp.title + "</button>";
    }).join("");

    var topics = chapter.topics.map(function (tp, i) {
      var ebookBtn = tp.pdf ?
        '<div class="demo-strip"><button class="demo-card ebook-card" data-ebook="' + i + '" type="button">' +
          '<span class="demo-thumb">页</span>' +
          '<span class="demo-info"><strong>查看教材原书页面</strong><small>PDF 第 ' + tp.pdf.start + "—" + tp.pdf.end + " 页 · 点图中标记打开动画</small></span>" +
          '<span class="play-mark">↗</span>' +
        "</button></div>" : "";
      return '<section class="topic-block" id="topic-' + i + '">' +
        "<h3>" + tp.title + "</h3>" +
        "<p>" + tp.text + "</p>" +
        (tp.formula ? '<div class="formula-line">' + tp.formula + "</div>" : "") +
        ebookBtn +
        "</section>";
    }).join("");

    var prev = idx > 0 ?
      '<button data-nav="' + (idx - 1) + '" type="button"><small>上一章</small>' + book.chapters[idx - 1].title + "</button>" : "<span></span>";
    var next = idx < book.chapters.length - 1 ?
      '<button data-nav="' + (idx + 1) + '" type="button"><small>下一章</small>' + book.chapters[idx + 1].title + "</button>" : "<span></span>";

    app.innerHTML =
      '<div class="breadcrumb"><button data-home="1" type="button">书架</button><span>/</span>' +
        '<button data-book-link="1" type="button">' + book.name + "</button><span>/</span><span>" + chapter.title + "</span></div>" +
      '<div class="lesson-layout">' +
        '<aside class="lesson-toc"><h4>本节目录</h4>' + toc +
          '<h4 style="margin-top:20px">教材信息</h4><p style="font-size:12px;color:var(--ink-soft);margin:0">' +
          book.name + "<br>" + chapter.no + "<br>共 " + chapter.topics.length + " 个知识模块</p></aside>" +
        '<article class="textbook-sheet">' +
          '<div class="sheet-kicker">' + book.name + "　" + chapter.no + "</div>" +
          '<h1 class="sheet-title">' + chapter.title + "</h1>" +
          '<p class="sheet-lead">' + chapter.lead + "</p>" +
          topics +
          '<div class="sheet-note">说明：以上为依据教材知识体系整理的知识梳理页（非教材原页扫描），用于快速定位章节内容；图示与实验为原创可交互教学动画。</div>' +
          '<div class="sheet-nav">' + prev + next + "</div>" +
        "</article>" +
      "</div>";

    app.querySelector("[data-home]").addEventListener("click", function () { go("#/"); });
    app.querySelector("[data-book-link]").addEventListener("click", function () { go("#/book/" + book.id); });
    app.querySelectorAll("[data-topic]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = document.getElementById("topic-" + btn.dataset.topic);
        if (!target) return;
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    app.querySelectorAll("[data-nav]").forEach(function (btn) {
      btn.addEventListener("click", function () { go("#/chapter/" + book.id + "/" + btn.dataset.nav); });
    });
    app.querySelectorAll("[data-ebook]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        go("#/ebook/" + book.id + "/" + idx + "/" + btn.dataset.ebook);
      });
    });
  }

  function renderEbook(book, ci, si, requestedPage) {
    var data = window.EBOOK_CHAPTERS;
    var chapterData = data[ci];
    var section = chapterData && chapterData.sections[si];
    if (!section) { go("#/book/" + book.id); return; }

    var spots = section.spots || [];
    var pages = [];
    for (var p = section.start; p <= section.end; p++) pages.push(p);
    var current = requestedPage >= section.start && requestedPage <= section.end ? requestedPage : section.start;

    var sectionTabs = chapterData.sections.map(function (s, i) {
      return '<button class="section-tab' + (i === si ? " active" : "") + '" data-section="' + i + '" type="button">' + s.title + "</button>";
    }).join("");

    app.innerHTML =
      '<div class="breadcrumb"><button data-home="1" type="button">书架</button><span>/</span>' +
        '<button data-book-link="1" type="button">' + book.name + "</button><span>/</span>" +
        '<button data-chapter-link="1" type="button">' + chapterData.title + "</button><span>/</span><span>" + section.title + "</span></div>" +
      '<div class="ebook-head"><div><span class="eyebrow">教材原页 · PDF 第 ' + section.start + "—" + section.end + ' 页</span><h1>' + section.title + "</h1>" +
      '<p>' + section.text + "</p></div></div>" +
      '<div class="section-tabs">' + sectionTabs + "</div>" +
      '<div class="ebook-toolbar">' +
        '<button class="tool-btn dark" id="prevSection" type="button">← 上一节</button>' +
        '<button class="tool-btn dark" id="prevPage" type="button">← 上一页</button>' +
        '<span class="page-indicator" id="pageIndicator"></span>' +
        '<button class="tool-btn dark" id="nextPage" type="button">下一页 →</button>' +
        '<button class="tool-btn dark" id="nextSection" type="button">下一节 →</button>' +
      "</div>" +
      '<div class="ebook-viewer"><div class="ebook-page" id="ebookPage"><img id="ebookImg" alt="教材原书页面" />' +
        '<div class="hotspot-layer" id="hotspotLayer"></div></div></div>' +
      '<div class="ebook-hints"><h3>本页可点击的图片与实验</h3><div class="hint-list" id="hintList"></div>' +
        '<p class="ebook-note">原页图像取自你提供的 PDF 文件，仅在本机展示；点击页面上的蓝色标记即可打开对应 HTML 动画。</p></div>';

    function paint() {
      var img = document.getElementById("ebookImg");
      img.src = "book-pages/page-" + String(current).padStart(3, "0") + ".png";
      document.getElementById("pageIndicator").textContent = "PDF 第 " + current + " 页 / 共 " + pages.length + " 页";
      var layer = document.getElementById("hotspotLayer");
      var here = spots.filter(function (s) { return s.page === current; });
      layer.innerHTML = here.map(function (s, i) {
        return '<button class="hotspot" style="left:' + s.x + "%;top:" + s.y + "%;width:" + s.w + "%;height:" + s.h + '%" ' +
          'data-spot="' + i + '" title="' + s.label + '" type="button"><span class="hotspot-dot">▶</span><span class="hotspot-label">' + s.label + "</span></button>";
      }).join("");
      layer.querySelectorAll("[data-spot]").forEach(function (btn) {
        btn.addEventListener("click", function (e) {
          e.stopPropagation();
          var s = here[Number(btn.dataset.spot)];
          if (s.video) openVideo(s, chapterData.title + " · " + s.label);
          else openLab(s.demo, chapterData.title + " · " + s.label);
        });
      });
      document.getElementById("hintList").innerHTML = here.length ?
        here.map(function (s, i) {
          var isVideo = !!s.video;
          var sub = isVideo ? "真人视频引子：先看现象，再进动画验证" :
            "打开可调参数动画：" + (window.DEMO_MAP[s.demo] ? window.DEMO_MAP[s.demo].title : s.demo);
          return '<button class="hint-item" data-hint="' + (s.demo || "") + '" data-hintidx="' + i + '" type="button"><span>' + (isVideo ? "▣" : "▶") + "</span>" +
            '<span><strong>' + s.label + "</strong><small>" + sub + "</small></span></button>";
        }).join("") : '<p class="empty-hint">本页没有标记的图片或实验，可翻到其他页查看。</p>';
      document.getElementById("hintList").querySelectorAll("[data-hintidx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var s = here[Number(btn.dataset.hintidx)];
          if (s.video) openVideo(s, chapterData.title + " · " + s.label);
          else openLab(s.demo, chapterData.title + " · " + section.title);
        });
      });
      var hasPrev = current > section.start || si > 0 || ci > 0;
      var hasNext = current < section.end || si < chapterData.sections.length - 1 || ci < data.length - 1;
      document.getElementById("prevPage").disabled = !hasPrev;
      document.getElementById("nextPage").disabled = !hasNext;
      // 通知板书模块切换当前页：电子书每页独立笔迹。
      var pageKey = book.id + "/" + ci + "/" + current;
      window.__EBOOK_PAGE__ = { key: pageKey, page: current };
      try { window.dispatchEvent(new CustomEvent("pt-page-change", { detail: window.__EBOOK_PAGE__ })); } catch (err) {}
    }

    function syncPageHash() {
      if (history.replaceState) history.replaceState(null, "", "#/ebook/" + book.id + "/" + ci + "/" + si + "/" + current);
    }

    function stepPage(delta) {
      var next = current + delta;
      if (next >= section.start && next <= section.end) {
        current = next;
        syncPageHash();
        paint();
        return;
      }
      if (delta > 0) {
        if (si < chapterData.sections.length - 1) {
          go("#/ebook/" + book.id + "/" + ci + "/" + (si + 1));
        } else if (ci < data.length - 1) {
          go("#/ebook/" + book.id + "/" + (ci + 1) + "/0");
        } else {
          toast("已经是本书最后一页");
        }
      } else {
        if (si > 0) {
          var prevSection = chapterData.sections[si - 1];
          go("#/ebook/" + book.id + "/" + ci + "/" + (si - 1) + "/" + prevSection.end);
        } else if (ci > 0) {
          var prevChapter = data[ci - 1];
          var lastSection = prevChapter.sections[prevChapter.sections.length - 1];
          go("#/ebook/" + book.id + "/" + (ci - 1) + "/" + (prevChapter.sections.length - 1) + "/" + lastSection.end);
        } else {
          toast("已经是本书第一页");
        }
      }
    }

    document.getElementById("prevPage").addEventListener("click", function () { stepPage(-1); });
    document.getElementById("nextPage").addEventListener("click", function () { stepPage(1); });
    document.getElementById("prevSection").addEventListener("click", function () { if (si > 0) go("#/ebook/" + book.id + "/" + ci + "/" + (si - 1)); });
    document.getElementById("nextSection").addEventListener("click", function () { if (si < chapterData.sections.length - 1) go("#/ebook/" + book.id + "/" + ci + "/" + (si + 1)); });
    app.querySelectorAll("[data-section]").forEach(function (btn) {
      btn.addEventListener("click", function () { go("#/ebook/" + book.id + "/" + ci + "/" + btn.dataset.section); });
    });
    app.querySelector("[data-home]").addEventListener("click", function () { go("#/"); });
    app.querySelector("[data-book-link]").addEventListener("click", function () { go("#/book/" + book.id); });
    app.querySelector("[data-chapter-link]").addEventListener("click", function () { go("#/chapter/" + book.id + "/" + ci); });
    paint();
  }

  function renderHelp() {
    app.innerHTML =
      '<div class="help-panel">' +
        '<span class="eyebrow">How to use</span><h1>使用说明</h1>' +
        "<ol>" +
          "<li>从书架选择一本教材，进入该书的章节目录。</li>" +
          "<li>点击章节，进入按教材章节体系整理的书面内容页。</li>" +
          "<li>点击内容中的图示或实验卡片，打开交互动画；动画区域占页面约 80%。</li>" +
          "<li>在动画下方的“物理量在线调节台”中拖动滑块或直接输入数值，动画与读数实时联动。</li>" +
          "<li>动画支持播放 / 暂停、重置、调速与全屏；全屏后右下角工具栏（板书 / 点击 / 放大 / 取色）仍然保留可用。</li>" +
          "<li>图5.4-4 平抛：沿用课本坐标系（x 向右、y 向下），观察轨迹、分速度/分位移、合速度/合位移，以及夹角 α、β，满足 tanα = 2tanβ。</li>" +
          "<li>图5.4-5 斜抛：运动中可实时改变抛射角 θ、地面倾角 φ 与抛出高度 h，观察合速度、分速度、轨迹与分位移。</li>" +
          "<li>斜抛中当地面倾斜（φ≠0）时，底部工具栏会弹出「改用斜面分解」按钮，点击后速度、加速度、位移改按沿斜面 s∥ 与垂直斜面 n⊥ 两个方向分解。</li>" +
          "<li>右下角工具栏可将整页缩放至 100%—200%，点击 − / ＋ 调节；放大后按住空白处拖动即可上下左右任意移动，横向、纵向都能查看（也可用双指滑动或滚动条）。</li>" +
          "<li>工具栏的“点击 / 板书”可切换模式：板书模式把页面当草稿纸，可任意书写，并支持细 / 中 / 粗三档笔迹、七色光（红橙黄绿蓝靛紫）滑动取色与独立白色按钮、局部擦除与一键清空；切回点击模式后笔迹仍保留。</li>" +
          "<li>批注磁吸：在动画板书里落笔时，笔尖靠近运动小球或矢量端点会自动吸附到该点，让箭头、标注精确落在物理对象上（电子书板书不做磁吸）。</li>" +
          "<li>草稿保存：默认不自动保存，退出页面后未保存的笔迹会清空。点“保存草稿”可把当前板书存到本机，下次进入同一演示（或电子书）自动恢复；“删本机草稿”只删存档、不动当前笔迹。电子书与每个动画各有独立存档，互不覆盖。</li>" +
          "<li>电子书页面与演示动画各有一份独立板书：在动画里写的笔迹不会出现在电子书上，反之亦然；两份板书都可书写、擦除、清空，切回电子书再进入动画时笔迹原样保留。</li>" +
          "<li>电子书板书按页独立：每一页有各自的笔迹与撤销历史，翻页后当前页笔迹才会显示，翻回来原样恢复，不同页之间互不串显；草稿也按页分别存到本机。</li>" +
          "<li>动画板书按演示独立：每个演示动画有各自的笔迹与撤销历史，切换动画时当前动画笔迹归档、新动画显示为干净板书，切回时原样恢复，不同动画之间互不串显；草稿也按演示分别存到本机。</li>" +
          "<li>板书时仍可滑动查看页面：鼠标滚轮、双指滑动或拖动滚动条均可滚动，笔迹会与页面内容一起移动，保持相对位置不变。</li>" +
          "<li>课堂模式：演示动画工具栏的“课堂模式”按钮可一键放大画布内文字、矢量标注、右侧读数与讲解（约 1.5—1.8 倍），方便教室后排观看；再点一次恢复标准字号。偏好会被记住，仅影响演示动画，不影响电子书页面。</li>" +
        "</ol>" +
        "<h3>快捷键</h3><ul>" +
          "<li><kbd>Space</kbd> 播放 / 暂停（动画打开时）</li>" +
          "<li><kbd>R</kbd> 重置动画时间</li>" +
          "<li><kbd>Esc</kbd> 关闭动画窗口</li>" +
        "</ul>" +
        "<p style=\"color:var(--ink-soft);font-size:13px\">内容说明：章节文本为原创知识梳理，不复制教材原页；涉及公式与实验结论均对应人教版高中物理教材的知识体系。</p>" +
        '<button class="tool-btn" id="helpBack" type="button" style="background:var(--accent);border-color:var(--accent)">返回书架</button>' +
      "</div>";
    document.getElementById("helpBack").addEventListener("click", function () { go("#/"); });
  }

  function render() {
    var r = parseHash();
    state.bookId = r.bookId || null;
    state.chapterIndex = r.chapterIndex === undefined ? null : r.chapterIndex;
    syncNav(r);
    if (r.view === "help") renderHelp();
    else if (r.view === "book" && findBook(r.bookId)) renderBook(findBook(r.bookId));
    else if (r.view === "chapter" && findBook(r.bookId)) renderChapter(findBook(r.bookId), r.chapterIndex);
    else if (r.view === "ebook" && findBook(r.bookId)) renderEbook(findBook(r.bookId), r.chapterIndex, r.sectionIndex, r.page);
    else renderHome();
    window.scrollTo({ top: 0, behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
  }

  /* ---------- 动画实验窗口 ---------- */
  function resizeCanvas() {
    var rect = stage.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // 部分实验（如描迹实验、斜面分解）需要在工具栏放置自定义按钮。
  // label / primary / title 支持函数形式；visible 谓词可按参数动态显隐（如地面倾斜才出现）。
  var actionRefs = [];
  function evalOr(v, fallback) { return typeof v === "function" ? v(state.params, state.t) : v; }
  function renderDemoActions(demo) {
    extraTools.innerHTML = "";
    actionRefs = [];
    if (!demo.actions || !demo.actions.length) return;
    demo.actions.forEach(function (a) {
      var btn = document.createElement("button");
      btn.className = "tool-btn" + (evalOr(a.primary, false) ? " primary" : "") + (a.pop ? " pop-in" : "");
      btn.type = "button";
      btn.textContent = evalOr(a.label, "");
      var title = evalOr(a.title, "");
      if (title) btn.title = title;
      btn.addEventListener("click", function () {
        // 给自定义按钮提供播放控制 API：记录/定格类按钮可暂停动画，
        // 暂停会统一触发 demo.onPause（在该时刻留下分速度等痕迹）。
        var api = {
          pause: function () { setPlaying(false); },
          resume: function () { setPlaying(true); },
          toggle: function () { setPlaying(!state.playing); },
          isPlaying: function () { return state.playing; },
          getTime: function () { return state.t; }
        };
        if (typeof a.onClick === "function") a.onClick(state.params, state.t, api);
        updateMetrics(demo);
        syncDemoActions();
      });
      extraTools.appendChild(btn);
      actionRefs.push({ btn: btn, action: a });
    });
    syncDemoActions();
  }

  // 参数变化时刷新工具栏按钮的显隐 / 文案 / 高亮，不重建按钮（避免打断点击）。
  function syncDemoActions() {
    actionRefs.forEach(function (ref) {
      var a = ref.action;
      if (typeof a.visible === "function") ref.btn.hidden = !a.visible(state.params, state.t);
      if (typeof a.label === "function") ref.btn.textContent = a.label(state.params, state.t);
      if (typeof a.primary === "function") ref.btn.classList.toggle("primary", !!a.primary(state.params, state.t));
      if (typeof a.title === "function") {
        var title = a.title(state.params, state.t);
        if (title) ref.btn.title = title;
      }
    });
  }

  function renderParams(demo) {
    paramList.innerHTML = demo.params.map(function (p) {
      var val = state.params[p.key];
      return '<div class="param-row" data-param="' + p.key + '">' +
        "<label>" + p.label + "</label>" +
        '<input type="range" min="' + p.min + '" max="' + p.max + '" step="' + p.step + '" value="' + val + '" data-role="range" />' +
        '<span><input class="param-input" type="number" min="' + p.min + '" max="' + p.max + '" step="' + p.step + '" value="' + val + '" data-role="number" /> ' +
        '<span class="unit">' + p.unit + "</span></span>" +
        "</div>";
    }).join("");

    paramList.querySelectorAll("[data-param]").forEach(function (row) {
      var key = row.dataset.param;
      var range = row.querySelector('[data-role="range"]');
      var number = row.querySelector('[data-role="number"]');
      function set(v) {
        var spec = null;
        DEMO_MAP[state.demoId].params.forEach(function (p) { if (p.key === key) spec = p; });
        v = Number(v);
        if (!isFinite(v)) v = spec.value;
        v = Math.max(spec.min, Math.min(spec.max, v));
        state.params[key] = v;
        range.value = v;
        number.value = v;
        // 参数变更立即刷新读数与工具栏按钮，不依赖动画帧（暂停或无头环境下同样生效）。
        if (state.demoId && DEMO_MAP[state.demoId]) updateMetrics(DEMO_MAP[state.demoId]);
        syncDemoActions();
      }
      range.addEventListener("input", function () { set(range.value); });
      number.addEventListener("change", function () { set(number.value); });
    });
  }

  function updateMetrics(demo) {
    var list = demo.metrics(state.params, state.t);
    metricList.innerHTML = list.map(function (m) {
      return '<div class="metric"><div class="m-label">' + m.label + '</div><div class="m-value">' +
        fmt(m.value) + (m.unit ? "<small>" + m.unit + "</small>" : "") + "</div></div>";
    }).join("");
    updateNotes(demo);
  }

  // 把动画画布内的说明框内容移到参数栏下方显示（由 demo.notes 提供，随参数/时间刷新）。
  function updateNotes(demo) {
    if (typeof demo.notes !== "function") { labNotes.hidden = true; labNotes.innerHTML = ""; return; }
    var note = demo.notes(state.params, state.t);
    if (!note || !note.lines || !note.lines.length) { labNotes.hidden = true; labNotes.innerHTML = ""; return; }
    labNotes.hidden = false;
    var html = "";
    if (note.title) html += '<div class="note-title">' + note.title + "</div>";
    html += note.lines.map(function (line) {
      if (line && typeof line === "object") {
        return '<div class="note-line" style="color:' + (line.color || "#52606d") + '">' + line.text + "</div>";
      }
      return '<div class="note-line">' + line + "</div>";
    }).join("");
    labNotes.innerHTML = html;
  }

  function loop(ts) {
    if (!state.demoId) return;
    if (!state.lastTs) state.lastTs = ts;
    var dt = Math.min(0.05, (ts - state.lastTs) / 1000);
    state.lastTs = ts;
    if (state.playing) state.t += dt * state.speed;
    var demo = DEMO_MAP[state.demoId];
    var rect = stage.getBoundingClientRect();
    anchorDrawW = rect.width || 1;
    anchorDrawH = rect.height || 1;
    anchorCapture = [];
    try {
      demo.draw(ctxProxy, rect.width, rect.height, state.params, state.t);
    } catch (err) {
      anchorCapture = null;
      if (window.console && console.error) console.error("demo.draw:", err);
    }
    publishAnchors();
    if (ts - state.lastMetricUpdate > 90) {
      updateMetrics(demo);
      state.lastMetricUpdate = ts;
    }
    state.raf = requestAnimationFrame(loop);
  }

  // 真人视频引子：独立于动画弹窗，避免干扰板书隔离与动画状态。
  function openVideo(spot, label) {
    var vmodal = document.getElementById("videoModal");
    var video = document.getElementById("introVideo");
    document.getElementById("videoTitle").textContent = spot.label || "生活中的圆周运动";
    document.getElementById("videoChapter").textContent = label || "真人情境 · 引子";
    if (spot.guide) document.getElementById("videoGuide").innerHTML = spot.guide;
    var toBtn = document.getElementById("videoToDemo");
    toBtn.dataset.demo = spot.demo || "";
    toBtn.hidden = !spot.demo;
    if (video) {
      try { video.pause(); video.currentTime = 0; } catch (err) {}
    }
    vmodal.hidden = false;
    document.body.classList.add("video-open");
    document.body.style.overflow = "hidden";
    if (video) {
      var pr = video.play();
      if (pr && typeof pr.catch === "function") pr.catch(function () {});
    }
  }

  function closeVideo() {
    var vmodal = document.getElementById("videoModal");
    var video = document.getElementById("introVideo");
    if (video) { try { video.pause(); } catch (err) {} }
    vmodal.hidden = true;
    document.body.classList.remove("video-open");
    if (document.getElementById("labModal").hidden) document.body.style.overflow = "";
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
  }

  function openLab(demoId, label) {
    var demo = DEMO_MAP[demoId];
    if (!demo) { toast("该实验动画尚未接入"); return; }
    state.demoId = demoId;
    modal.dataset.demoId = demoId; // 供板书草稿按演示区分存档 key
    state.params = {};
    demo.params.forEach(function (p) { state.params[p.key] = p.value; });
    state.t = 0;
    if (typeof demo.onReset === "function") demo.onReset();
    state.playing = true;
    state.lastTs = 0;
    document.getElementById("labTitle").textContent = demo.title;
    document.getElementById("labDesc").textContent = demo.desc;
    document.getElementById("labChapter").textContent = label || "交互实验";
    document.getElementById("stageOverlay").innerHTML = "<b>" + demo.title + "</b>拖动右侧滑块，观察物理量如何改变运动过程";
    document.getElementById("playBtn").textContent = "⏸ 暂停";
    renderDemoActions(demo);
    renderParams(demo);
    updateMetrics(demo);
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    // 通知板书模块切换当前动画：每个 demo 一份独立笔迹（含弹窗已开时直接切换的路径）。
    try { window.dispatchEvent(new CustomEvent("pt-demo-change", { detail: { key: demoId } })); } catch (err) {}
    requestAnimationFrame(function () {
      resizeCanvas();
      cancelAnimationFrame(state.raf);
      state.raf = requestAnimationFrame(loop);
    });
  }

  function closeLab() {
    state.demoId = null;
    cancelAnimationFrame(state.raf);
    extraTools.innerHTML = "";
    actionRefs = [];
    modal.hidden = true;
    document.body.style.overflow = "";
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
  }

  // 统一的播放状态切换：暂停时通知动画在当前位置留痕（分速度 / 残影等），
  // 恢复播放时清痕与否由动画自行决定。自定义按钮的 api.pause()/resume() 也走这里。
  function setPlaying(want) {
    var wasPlaying = state.playing;
    state.playing = !!want;
    if (wasPlaying && !state.playing && state.demoId) {
      var demo = DEMO_MAP[state.demoId];
      if (demo && typeof demo.onPause === "function") demo.onPause(state.params, state.t);
    }
    document.getElementById("playBtn").textContent = state.playing ? "⏸ 暂停" : "▶ 继续";
  }

  function togglePlay() { setPlaying(!state.playing); }

  function toggleClassroom() {
    state.classroomMode = !state.classroomMode;
    document.body.classList.toggle("classroom-mode", state.classroomMode);
    try { localStorage.setItem("pt_classroom", state.classroomMode ? "1" : "0"); } catch (e) {}
    var btn = document.getElementById("classroomBtn");
    if (btn) {
      btn.classList.toggle("active", state.classroomMode);
      btn.setAttribute("aria-pressed", state.classroomMode ? "true" : "false");
      btn.textContent = state.classroomMode ? "● 课堂模式" : "○ 课堂模式";
    }
    // 通知板书层同步重绘：笔迹宽度随课堂模式放大/复原。
    try { window.dispatchEvent(new CustomEvent("pt-classroom-change")); } catch (e) {}
    toast(state.classroomMode ? "课堂模式：文字与标注已放大，方便后排观看" : "已恢复标准字号");
  }

  /* ---------- 事件绑定 ---------- */
  window.addEventListener("hashchange", render);

  document.getElementById("brandBtn").addEventListener("click", function () { go("#/"); });
  document.getElementById("helpBtn").addEventListener("click", function () { go("#/help"); });

  modal.addEventListener("click", function (e) {
    if (e.target.getAttribute("data-close")) closeLab();
  });
  var vmodalEl = document.getElementById("videoModal");
  vmodalEl.addEventListener("click", function (e) {
    if (e.target.getAttribute("data-vclose")) closeVideo();
  });
  document.getElementById("videoReplay").addEventListener("click", function () {
    var video = document.getElementById("introVideo");
    try { video.currentTime = 0; var pr = video.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (err) {}
  });
  document.getElementById("videoToDemo").addEventListener("click", function () {
    var demo = this.dataset.demo;
    closeVideo();
    if (demo) openLab(demo, "真人引子 · 交互动画验证");
  });
  document.getElementById("videoFullscreen").addEventListener("click", function () {
    var stage = document.getElementById("videoStage");
    if (document.fullscreenElement) document.exitFullscreen();
    else if (stage.requestFullscreen) stage.requestFullscreen().catch(function () { toast("当前浏览器不支持全屏"); });
    else toast("当前浏览器不支持全屏");
  });
  document.getElementById("playBtn").addEventListener("click", togglePlay);
  var classroomBtn = document.getElementById("classroomBtn");
  if (classroomBtn) {
    classroomBtn.addEventListener("click", toggleClassroom);
    classroomBtn.classList.toggle("active", state.classroomMode);
    classroomBtn.setAttribute("aria-pressed", state.classroomMode ? "true" : "false");
    classroomBtn.textContent = state.classroomMode ? "● 课堂模式" : "○ 课堂模式";
  }
  document.getElementById("resetBtn").addEventListener("click", function () {
    state.t = 0;
    if (state.demoId) {
      var demo = DEMO_MAP[state.demoId];
      if (demo && typeof demo.onReset === "function") demo.onReset();
    }
  });
  document.getElementById("speedRange").addEventListener("input", function (e) {
    state.speed = Number(e.target.value);
    document.getElementById("speedValue").textContent = numSpeed(state.speed);
  });
  document.getElementById("labFullscreen").addEventListener("click", function () {
    // 全屏整个文档而非仅舞台：这样右下角工具栏（板书 / 点击 / 放大 / 取色）也留在全屏界面内。
    var fsTarget = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (fsTarget.requestFullscreen) fsTarget.requestFullscreen().catch(function () { toast("当前浏览器不支持全屏"); });
    else toast("当前浏览器不支持全屏");
  });
  // 进入 / 退出全屏后视口尺寸变化，重新计算动画画布尺寸。
  document.addEventListener("fullscreenchange", function () { if (state.demoId) resizeCanvas(); });

  function numSpeed(s) { return s.toFixed(1) + "×"; }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (!document.getElementById("videoModal").hidden) { closeVideo(); return; }
      if (state.demoId) { closeLab(); return; }
      return;
    }
    if (!state.demoId) return;
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === "Space") { e.preventDefault(); togglePlay(); }
    if (e.key === "r" || e.key === "R") state.t = 0;
  });

  window.addEventListener("resize", function () { if (state.demoId) resizeCanvas(); });

  footerStat.textContent = STATS.books + " 本书 · " + STATS.chapters + " 章 · " + STATS.topics + " 个知识模块";
  renderHeaderNav();
  render();
})();
