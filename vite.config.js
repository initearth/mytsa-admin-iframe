import { defineConfig } from 'vite';

// 本项目为 Layui 经典静态模板（非 ESM 模块体系），
// 因此 Vite 仅作为开发服务器（提供实时刷新），构建交由 scripts/build.mjs 完成静态拷贝。

const useDebugBackend = process.env.VITE_DEBUG_BACKEND === '1';
const backendTarget = process.env.VITE_DEBUG_BACKEND_URL || 'http://127.0.0.1:8100';
const backendPaths = ['/admin/login', '/admin/me', '/api/dashboard', '/api/user.json'];
const backendProxy = useDebugBackend
	? Object.fromEntries(
			backendPaths.map((path) => [path, { target: backendTarget, changeOrigin: true }])
		)
	: {};

export default defineConfig({
	root: 'src',
	base: './',
	server: {
		port: 5173,
		strictPort: true,
		open: false,
		proxy: backendProxy,
	},
	preview: {
		port: 4173,
		strictPort: true,
	},
});
