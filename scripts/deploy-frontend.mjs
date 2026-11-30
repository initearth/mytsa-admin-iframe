import { cpSync, existsSync, rmSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// 部署前端构建产物：dist/ → server/public/static/（TP8 后端静态资源目录）
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = resolve(root, 'dist');
const targetDir = resolve(root, 'server', 'public', 'static');

if (!existsSync(distDir) || !statSync(distDir).isDirectory()) {
	console.error('[deploy:frontend] 未找到 dist/，请先执行 npm run build');
	process.exit(1);
}

rmSync(targetDir, { recursive: true, force: true });
cpSync(distDir, targetDir, { recursive: true });

console.log(`[deploy:frontend] 已部署 dist/ → server/public/static/`);
