import { cpSync, existsSync, rmSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// 部署前端资源到 server/public/static/（TP8 后端静态目录）
// 默认部署 dist/ 构建产物；传 --src 时直接拷贝 src/ 原始资源（后台调试用，免构建）
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const useSrc = process.argv.includes('--src');
const sourceDir = useSrc ? resolve(root, 'src') : resolve(root, 'dist');
const targetDir = resolve(root, 'server', 'public', 'static');

if (!existsSync(sourceDir) || !statSync(sourceDir).isDirectory()) {
	console.error(
		useSrc ? '[deploy] 未找到 src/' : '[deploy] 未找到 dist/，请先执行 npm run build'
	);
	process.exit(1);
}

rmSync(targetDir, { recursive: true, force: true });
cpSync(sourceDir, targetDir, { recursive: true });

console.log(
	`[deploy${useSrc ? ':debug' : ':frontend'}] 已部署 ${useSrc ? 'src/' : 'dist/'} → server/public/static/`
);
