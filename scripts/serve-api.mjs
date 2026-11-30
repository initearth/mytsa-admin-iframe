import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// 启动 TP8 后端开发服务器（php think run），供 npm run serve:api / dev:all 使用
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const serverDir = resolve(root, 'server');

if (!existsSync(resolve(serverDir, 'think'))) {
	console.error('[serve:api] 未找到 server/ 目录或 think 入口，请先完成 TP8 后端安装');
	process.exit(1);
}

const php = process.platform === 'win32' ? 'php.exe' : 'php';
const host = process.env.API_HOST || '127.0.0.1';
const port = Number(process.env.API_PORT || 8000);

console.log(`[serve:api] 启动 TP8 后端：http://${host}:${port}（php think run）`);

const child = spawn(php, ['think', 'run', '--host', host, '--port', String(port)], {
	cwd: serverDir,
	stdio: 'inherit',
});

child.on('error', (error) => {
	if (error.code === 'ENOENT') {
		console.error('[serve:api] 未找到 php 可执行文件，请安装 PHP >= 8.4 并加入 PATH');
	} else {
		console.error('[serve:api] 启动失败：', error.message);
	}
	process.exit(1);
});

child.on('exit', (code) => process.exit(code ?? 0));

for (const signal of ['SIGINT', 'SIGTERM']) {
	process.on(signal, () => child.kill(signal));
}
