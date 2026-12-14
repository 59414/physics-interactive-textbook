import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const project = resolve(here, "..");
const selftest = join(project, "selftest.html");

const candidates = [
  process.env.EDGE_PATH,
  process.env.CHROME_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "/usr/bin/microsoft-edge",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
].filter(Boolean);

const browser = candidates.find((p) => existsSync(p));
if (!browser) {
  console.error("未找到 Edge 或 Chrome。请设置 EDGE_PATH / CHROME_PATH 后重试。");
  process.exit(2);
}

const userDataDir = mkdtempSync(join(tmpdir(), "physics-pagination-check-"));
const args = [
  "--headless=new",
  "--disable-gpu",
  "--no-first-run",
  "--allow-file-access-from-files",
  "--virtual-time-budget=10000",
  `--user-data-dir=${userDataDir}`,
  "--dump-dom",
  pathToFileURL(selftest).href
];

try {
  const run = spawnSync(browser, args, { encoding: "utf8", timeout: 60000 });
  const dom = run.stdout || "";
  const titleMatch = dom.match(/<title>([^<]*)<\/title>/i);
  const title = titleMatch ? titleMatch[1] : "";
  const preMatch = dom.match(/<pre id="result"[^>]*>([\s\S]*?)<\/pre>/i);

  const details = preMatch
    ? preMatch[1]
        .replace(/<[^>]+>/g, "")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .trim()
    : "未读取到检查结果";

  console.log(details);

  if (run.status !== 0 || !/^PASS/.test(title)) {
    console.error(`翻页自检失败：${title || "无结果"}`);
    process.exit(1);
  }

  console.log(`翻页自检通过：${title}`);
} finally {
  rmSync(userDataDir, { recursive: true, force: true });
}
