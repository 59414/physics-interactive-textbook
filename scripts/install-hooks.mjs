import { chmodSync, copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "hooks", "pre-push");
const gitDir = join(root, ".git");

if (!existsSync(gitDir)) {
  console.error("未找到 .git 目录，请在 Git 仓库中运行此脚本。");
  process.exit(1);
}

const hooksDir = join(gitDir, "hooks");
mkdirSync(hooksDir, { recursive: true });

const destination = join(hooksDir, "pre-push");
copyFileSync(source, destination);
chmodSync(destination, 0o755);

console.log(`已安装 pre-push 钩子：${destination}`);
