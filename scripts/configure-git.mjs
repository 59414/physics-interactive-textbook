import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// .git 可能是文件（worktree / submodule），这里只处理标准仓库目录。
function hasGitRepo(dir) {
  return existsSync(join(dir, ".git"));
}

if (!hasGitRepo(root)) {
  console.error("未找到 .git 目录，请在 Git 仓库中运行此脚本。");
  process.exit(1);
}

function runGit(args) {
  const r = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  // git config --get 在键不存在时返回 1；--unset 在键不存在时返回 5。两者都属正常。
  const benignMissing =
    args[0] === "config" &&
    ((args.includes("--get") && r.status === 1) ||
      (args.includes("--unset") && r.status === 5));
  if (r.status !== 0 && !benignMissing) {
    const msg = (r.stderr || r.stdout || "").trim();
    throw new Error(`git ${args.join(" ")} 失败：${msg || `exit ${r.status}`}`);
  }
  // --get 遇到缺失键时返回 null，便于与"显式设置为空字符串"区分。
  if (args.includes("--get") && r.status === 1) return null;
  return (r.stdout || "").trim();
}

const restore = process.argv.includes("--restore") || process.argv.includes("-r");

try {
  if (restore) {
    // 撤销配置，恢复为使用系统代理环境变量（适用于代理服务修复后）。
    runGit(["config", "--local", "--unset", "http.proxy"]);
    runGit(["config", "--local", "--unset", "http.sslBackend"]);
    console.log("已恢复默认代理设置：后续 git 将使用环境变量 http_proxy / https_proxy。");
  } else {
    // 固化配置：空代理覆盖失效的环境变量，openssl 规避 schannel 传输错误。
    // 幂等：重复运行结果一致。
    runGit(["config", "--local", "http.proxy", ""]);
    runGit(["config", "--local", "http.sslBackend", "openssl"]);
    console.log("已固化仓库级 Git 配置（仅本工作区生效，不纳入版本控制）：");
    console.log("  http.proxy = \"\"       （禁用代理，覆盖失效的 http_proxy 环境变量）");
    console.log("  http.sslBackend = openssl （规避 schannel: server closed abruptly）");
    console.log("以后直接运行 git push 即可，无需手动清理代理变量。");
  }

  const proxy = runGit(["config", "--local", "--get", "http.proxy"]);
  const backend = runGit(["config", "--local", "--get", "http.sslBackend"]);
  const fmt = (v) => (v === null ? "(未设置，跟随环境变量)" : JSON.stringify(v));
  console.log(`\n当前生效值：http.proxy=${fmt(proxy)}  http.sslBackend=${fmt(backend)}`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
