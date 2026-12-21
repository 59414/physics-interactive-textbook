import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const assert = (cond, msg) => {
  if (!cond) throw new Error("FAIL: " + msg);
  console.log("ok  - " + msg);
};

const ebook = read("ebook.js");
const html = read("index.html");
const app = read("app.js");
const css = read("styles.css");

// 1) 视频热点已挂载到第 30 页（图6.1-4 旋转木马页）
assert(/video:\s*"carousel-intro"/.test(ebook), "ebook: 第30页含 carousel-intro 真人视频热点");
assert(/page:\s*30[^\n]*video:\s*"carousel-intro"[^\n]*demo:\s*"ch6-angular-velocity"/.test(ebook),
  "ebook: 视频热点带 demo 回跳（先看现象→进动画验证）");

// 2) 视频文件真实存在且非空
const videoPath = path.join(root, "media", "carousel-intro.mp4");
assert(fs.existsSync(videoPath), "media/carousel-intro.mp4 视频文件存在");
assert(fs.statSync(videoPath).size > 100000, "视频文件非空（>100KB）");

// 3) 弹窗结构完整
assert(/id="videoModal"/.test(html), "index.html: 视频弹窗 #videoModal 存在");
assert(/id="introVideo"[\s\S]*?media\/carousel-intro\.mp4/.test(html), "index.html: video 元素引用正确视频源");
assert(/id="videoToDemo"/.test(html) && /id="videoReplay"/.test(html), "index.html: 进入动画 / 重看按钮存在");
assert(/id="videoFullscreen"/.test(html), "index.html: 视频全屏按钮存在");
assert(/id="videoGuide"[\s\S]*?内圈和外圈/.test(html), "index.html: 带问题引导文案存在");

// 4) 热点点击分流：video 走 openVideo，否则走 openLab
assert(/if \(s\.video\) openVideo\(s,[^)]+\);\s*else openLab\(s\.demo/.test(app),
  "app.js: 热点点击按 video 字段分流到视频弹窗");
assert(/function openVideo\(spot, label\)/.test(app), "app.js: openVideo 函数存在");
assert(/function closeVideo\(\)/.test(app), "app.js: closeVideo 函数存在");
assert(/videoToDemo[\s\S]{0,120}openLab\(demo/.test(app), "app.js: 视频弹窗可一键进入交互动画");

// 5) Esc 关闭视频弹窗（视频优先于动画）
assert(/if \(!document\.getElementById\("videoModal"\)\.hidden\) \{ closeVideo\(\); return; \}/.test(app),
  "app.js: Esc 优先关闭视频弹窗");

// 6) 样式存在（含视频弹窗打开时隐藏页面工具）
assert(/\.video-dialog\s*\{/.test(css) && /\.video-stage\s*\{/.test(css), "styles.css: 视频弹窗样式存在");
assert(/body\.video-open \.page-tools/.test(css), "styles.css: 视频弹窗打开时隐藏页面工具");
assert(/classList\.add\("video-open"\)/.test(app) && /classList\.remove\("video-open"\)/.test(app),
  "app.js: 视频弹窗开关同步 video-open 类");

// 7) 版本升级（用通用模式，避免每次升级都需改断言）
assert(/v=2026122[0-9][a-z]/.test(html), "index.html: 资源版本已升级（2026122x 系列）");

console.log("\nALL VIDEOINTRO CHECKS PASSED");
