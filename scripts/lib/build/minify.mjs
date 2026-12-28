import { readFile, writeFile } from 'node:fs/promises';
import { extname, relative } from 'node:path';
import { minify as terserMinify } from 'terser';
import { minify as htmlMinify } from 'html-minifier-terser';
import CleanCSS from 'clean-css';
import { walk } from '../fs-utils.mjs';

// 第三方目录：原样拷贝，不压缩
const SKIP_PREFIXES = ['component/layui/', 'theme/plugin/'];

const cleanCss = new CleanCSS({ level: 2 });

// HTML 只做空白与注释收缩，内联脚本/样式交给各自压缩器，避免语义被改
const HTML_OPTIONS = {
	collapseWhitespace: true,
	conservativeCollapse: false,
	removeComments: true,
	removeAttributeQuotes: false,
	removeEmptyAttributes: false,
	removeRedundantAttributes: false,
	sortAttributes: false,
	caseSensitive: true,
	keepClosingSlash: true,
	minifyCSS: false,
	minifyJS: false,
};

// 在内存中按构建口径压缩单份源码，供校验脚本对齐正则断言，不改写产物文件
export async function minifySource(content, ext) {
	if (ext === '.html') {
		return (await htmlMinify(content, HTML_OPTIONS)) || content;
	}
	if (ext === '.js') {
		const result = await terserMinify(content, { compress: true, mangle: true });
		return result.code || content;
	}
	if (ext === '.css') {
		const result = cleanCss.minify(content);
		return result.errors.length ? content : result.styles;
	}
	return content;
}

// 压缩 JS/CSS/HTML，跳过第三方目录
export async function minify(distDir) {
	const files = await walk(distDir);
	for (const file of files) {
		const rel = relative(distDir, file).replace(/\\/g, '/');
		if (SKIP_PREFIXES.some((prefix) => rel.startsWith(prefix))) continue;

		const ext = extname(file).toLowerCase();
		if (ext !== '.js' && ext !== '.css' && ext !== '.html') continue;

		const content = await readFile(file, 'utf8');
		const result = await minifySource(content, ext);
		if (result !== content) await writeFile(file, result);
	}
}
