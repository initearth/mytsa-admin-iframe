import { defineConfig } from 'vite';

// 本项目为 Layui 经典静态模板（非 ESM 模块体系），
// 因此 Vite 仅作为开发服务器（提供实时刷新），构建交由 scripts/build.mjs 完成静态拷贝。

export default defineConfig({
	root: 'src',
	base: './',
	server: {
		port: 5173,
		strictPort: true,
		open: false,
	},
	preview: {
		port: 4173,
		strictPort: true,
	},
});
