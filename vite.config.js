import { defineConfig } from 'vite';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

// 本项目为 Layui 经典静态模板（非 ESM 模块体系），
// 因此 Vite 仅作为开发服务器（提供实时刷新），构建交由 scripts/build.mjs 完成静态拷贝。

// 将 /static/* 映射到 src/* 实时读取（后台调试入口 /admin 302 → /static/login.html 用的就是这套资源），
// 改 src 即时生效，无需 npm run deploy:debug
function serveSrcAsStatic(srcDir) {
	const mime = {
		'.html': 'text/html; charset=utf-8',
		'.css': 'text/css; charset=utf-8',
		'.js': 'text/javascript; charset=utf-8',
		'.mjs': 'text/javascript; charset=utf-8',
		'.json': 'application/json; charset=utf-8',
		'.svg': 'image/svg+xml',
		'.png': 'image/png',
		'.jpg': 'image/jpeg',
		'.jpeg': 'image/jpeg',
		'.gif': 'image/gif',
		'.webp': 'image/webp',
		'.ico': 'image/x-icon',
		'.woff': 'font/woff',
		'.woff2': 'font/woff2',
		'.ttf': 'font/ttf',
		'.eot': 'application/vnd.ms-fontobject',
	};

	return {
		name: 'serve-src-as-static',
		configureServer(server) {
			server.middlewares.use('/static', (req, res, next) => {
				try {
					const url = decodeURIComponent((req.url || '').split('?')[0]);
					const file = normalize(join(srcDir, url));
					// 防目录穿越：解析后必须仍在 src 内
					if (
						!file.startsWith(resolve(srcDir) + sep) ||
						!existsSync(file) ||
						!statSync(file).isFile()
					) {
						res.statusCode = 404;
						res.end('Not Found');
						return;
					}
					const stream = createReadStream(file);
					res.setHeader(
						'Content-Type',
						mime[extname(file).toLowerCase()] || 'application/octet-stream'
					);
					stream.on('error', () => {
						res.statusCode = 404;
						res.end('Not Found');
					});
					stream.pipe(res);
				} catch {
					next();
				}
			});
		},
	};
}

export default defineConfig({
	root: 'src',
	base: './',
	plugins: [serveSrcAsStatic(resolve(process.cwd(), 'src'))],
	server: {
		port: 5173,
		strictPort: true,
		open: false,
		// API 代理：多应用后端转发到 TP8（npm run serve:api / php think run）。
		// ^/(admin|index)(/|$) 兼容无尾斜杠入口（/admin、/index），且不误伤 /index.html；
		// /uploads 转发后端上传目录
		proxy: {
			'^/(admin|index)(/|$)': {
				target: 'http://127.0.0.1:8000',
				changeOrigin: true,
			},
			'^/uploads(/|$)': {
				target: 'http://127.0.0.1:8000',
				changeOrigin: true,
			},
		},
	},
	preview: {
		port: 4173,
		strictPort: true,
	},
	build: {
		// build.outDir 供 `vite preview` 使用，与构建脚本输出的 dist 保持一致
		outDir: resolve(process.cwd(), 'dist'),
		emptyOutDir: false,
	},
});
