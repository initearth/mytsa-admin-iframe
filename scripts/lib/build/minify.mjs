import { minify as terserMinify } from 'terser';
import { minify as htmlMinify } from 'html-minifier-terser';
import CleanCSS from 'clean-css';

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
