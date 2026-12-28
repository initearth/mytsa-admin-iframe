import { createHash } from 'node:crypto';
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exists } from '../fs-utils.mjs';

// 合并 MyTSA 样式为单文件，减少首页样式请求
export async function bundleMytsaCss(distDir) {
	const cssDir = join(distDir, 'component', 'mytsa', 'css');
	const sources = ['module/menu.css', 'module/tabPage.css', 'mytsa.css'];
	let content = '';
	for (const source of sources) {
		content += `${await readFile(join(cssDir, source), 'utf8')}\n`;
	}
	await writeFile(join(cssDir, 'mytsa.bundle.css'), content);

	// 样式由 mytsa.js 通过 layui.link 注入；带内容戳，避免浏览器缓存旧样式
	const cssVersion = createHash('sha256').update(content).digest('hex').slice(0, 10);
	const jsPath = join(distDir, 'component', 'mytsa', 'mytsa.js');
	const js = await readFile(jsPath, 'utf8');
	const next = js.replace(
		/layui\.link\(\[\s*rootPath \+ 'css\/mytsa\.css',\s*rootPath \+ 'css\/module\/menu\.css',\s*rootPath \+ 'css\/module\/tabPage\.css',\s*\]\)/,
		`layui.link(rootPath + 'css/mytsa.bundle.css?v=${cssVersion}')`
	);
	if (next !== js) {
		await writeFile(jsPath, next);
	}

	// 这两份模块样式只服务入口注入，合并后删除避免产物冗余。
	// 首页通过 mytsa.bundle.css 引用；原文件保留供独立接入使用。
	await Promise.all([
		rm(join(cssDir, 'module', 'menu.css'), { force: true }),
		rm(join(cssDir, 'module', 'tabPage.css'), { force: true }),
	]);
}

// 项目自有样式：合并结构样式与浅色模式样式，减少首页样式请求
const ADMIN_SOURCES = ['admin.css', 'light.css', 'reset.css'];

export async function bundleAdminCss(distDir) {
	const cssDir = join(distDir, 'theme', 'admin', 'css');
	let content = '';
	for (const source of ADMIN_SOURCES) {
		content += `${await readFile(join(cssDir, source), 'utf8')}\n`;
	}
	await writeFile(join(cssDir, 'admin.bundle.css'), content);

	// 合并后结构/重置样式不再被引用，删除避免产物冗余；light.css 保留为浅色样式源
	await Promise.all([
		rm(join(cssDir, 'admin.css'), { force: true }),
		rm(join(cssDir, 'reset.css'), { force: true }),
	]);

	const htmlPath = join(distDir, 'panel.html');
	const html = await readFile(htmlPath, 'utf8');
	const next = html
		.replace(
			/[ \t]*<link\b[^>]*href="theme\/admin\/css\/(?:light|reset)\.css(?:\?[^"]*)?"[^>]*>\r?\n/g,
			''
		)
		.replace(
			/(<link\b[^>]*href=")theme\/admin\/css\/admin\.css(")/,
			'$1theme/admin/css/admin.bundle.css$2'
		);
	if (next !== html) {
		await writeFile(htmlPath, next);
	}
}

// iframe 页面样式：浅色样式并入结构 bundle，暗色样式继续按需动态加载
const IFRAME_CSS_SOURCES = [
	['theme', 'iframe', 'css', 'iframe.css'],
	['theme', 'iframe', 'css', 'light.css'],
	['theme', 'extend', 'css', 'extend.css'],
];
const EXTEND_LINK = /[ \t]*<link\b[^>]*href="\.\.\/theme\/extend\/css\/extend\.css"[^>]*>\r?\n/;
const LIGHT_LINK =
	/[ \t]*<link\b[^>]*href="\.\.\/theme\/iframe\/css\/light\.css(?:\?[^"]*)?"[^>]*>\r?\n/;
const IFRAME_LINK = /(<link\b[^>]*href=")\.\.\/theme\/iframe\/css\/iframe\.css(")/;

export async function bundleIframeCss(distDir) {
	const cssDir = join(distDir, 'theme', 'iframe', 'css');
	let content = '';
	for (const source of IFRAME_CSS_SOURCES) {
		content += `${await readFile(join(distDir, ...source), 'utf8')}\n`;
	}
	await writeFile(join(cssDir, 'iframe.bundle.css'), content);

	// 子页统一改为引用合并后的样式；extend.css 没有其他引用后从产物删除
	// light.css 留在产物中作为浅色模式样式源，暗色 dark.css 由 iframe.js 动态加载
	for (const dirName of ['iframe', 'docs']) {
		const htmlDir = join(distDir, dirName);
		if (!(await exists(htmlDir))) continue;
		const files = await readdir(htmlDir);
		for (const file of files) {
			if (!file.endsWith('.html')) {
				continue;
			}
			const htmlPath = join(htmlDir, file);
			const html = await readFile(htmlPath, 'utf8');
			const withoutExtend = html.replace(EXTEND_LINK, '');
			const withoutModeLinks = withoutExtend.replace(LIGHT_LINK, '');
			const next = withoutModeLinks.replace(
				IFRAME_LINK,
				'$1../theme/iframe/css/iframe.bundle.css$2'
			);
			if (EXTEND_LINK.test(html) && withoutExtend === html) {
				throw new Error(`构建失败：${file} 未能移除 extend.css 引用`);
			}
			if (LIGHT_LINK.test(withoutExtend) && withoutModeLinks === withoutExtend) {
				throw new Error(`构建失败：${file} 未能移除 light.css 引用`);
			}
			if (IFRAME_LINK.test(withoutModeLinks) && next === withoutModeLinks) {
				throw new Error(`构建失败：${file} 未能改写 iframe.css 引用`);
			}
			if (next !== html) {
				await writeFile(htmlPath, next);
			}
		}
	}

	await Promise.all([
		rm(join(cssDir, 'iframe.css'), { force: true }),
		rm(join(distDir, 'theme', 'extend', 'css', 'extend.css'), { force: true }),
	]);
}
