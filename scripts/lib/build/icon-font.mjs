import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative } from 'node:path';
import { exists, walk } from '../fs-utils.mjs';

// 图标字体（layui-icon）只保留 woff2 / woff：
// eot 服务 IE9、svg 服务 iOS 4~6、ttf 服务老 Android，现代浏览器都不会命中，
// 但它们会在产物里背上约 430KB。构建期裁剪，源码目录保持与 layui 上游一致。
export const KEPT_FONT_FORMATS = ['woff2', 'woff'];
export const DROPPED_FONT_FORMATS = ['eot', 'svg', 'ttf'];

const FONT_DIR = ['component', 'layui', 'font'];
const LAYUI_CSS = ['component', 'layui', 'css', 'layui.css'];

const FONT_FACE_PATTERN = /@font-face\s*\{[^}]*\}/gi;
const URL_PATTERN = /url\(\s*(['"]?)([^'")]+)\1\s*\)(?:\s*format\(\s*(['"])([^'"]+)\3\s*\))?/gi;

// 取 url 中的扩展名，忽略查询串与片段
function extensionOf(url) {
	const clean = url.split('?')[0].split('#')[0];
	const name = clean.slice(clean.lastIndexOf('/') + 1);
	const dot = name.lastIndexOf('.');
	return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
}

function isKeptSource(url, format) {
	const ext = extensionOf(url);
	if (ext) {
		return KEPT_FONT_FORMATS.includes(ext);
	}
	return KEPT_FONT_FORMATS.includes(String(format || '').toLowerCase());
}

// 重建单个 @font-face：保留其余声明，只留下 woff2 / woff 两种字体源
export function rewriteFontFace(face) {
	const open = face.indexOf('{');
	const close = face.lastIndexOf('}');
	if (open === -1 || close === -1) {
		throw new Error(`构建失败：无法解析 @font-face 声明：${face.slice(0, 60)}`);
	}

	const declarations = [];
	const sources = [];
	let hasSrc = false;

	for (const chunk of face.slice(open + 1, close).split(';')) {
		const declaration = chunk.trim();
		if (!declaration) {
			continue;
		}
		if (/^src\s*:/i.test(declaration)) {
			hasSrc = true;
			for (const entry of declaration.matchAll(URL_PATTERN)) {
				if (isKeptSource(entry[2], entry[4])) {
					sources.push(entry[0].trim());
				}
			}
			continue;
		}
		declarations.push(declaration);
	}

	if (!hasSrc) {
		throw new Error(`构建失败：@font-face 缺少 src 声明：${face.slice(0, 60)}`);
	}
	if (!sources.length) {
		throw new Error(
			`构建失败：@font-face 中没有可保留的 ${KEPT_FONT_FORMATS.join(' / ')} 字体源`
		);
	}

	return `@font-face{${[...declarations, `src:${sources.join(',')}`].join(';')}}`;
}

// 裁剪产物中的图标字体：改写 @font-face 并删除不再需要的字体文件
export async function trimIconFont(distDir) {
	const fontDir = join(distDir, ...FONT_DIR);
	const cssPath = join(distDir, ...LAYUI_CSS);

	if (!(await exists(cssPath))) {
		throw new Error('构建失败：未找到 layui.css，无法裁剪图标字体');
	}

	const css = await readFile(cssPath, 'utf8');
	const faces = [...css.matchAll(FONT_FACE_PATTERN)];
	if (!faces.length) {
		throw new Error('构建失败：layui.css 中未找到 @font-face，无法裁剪图标字体');
	}

	let next = css;
	for (const face of faces) {
		next = next.replace(face[0], rewriteFontFace(face[0]));
	}
	await writeFile(cssPath, next);

	// 删除被裁掉的字体文件
	if (await exists(fontDir)) {
		for (const file of await readdir(fontDir)) {
			const ext = extname(file).slice(1).toLowerCase();
			if (DROPPED_FONT_FORMATS.includes(ext)) {
				await rm(join(fontDir, file), { force: true });
			}
		}
	}

	// 保留格式必须真实存在，否则产物会指向不存在的字体
	const remaining = (await exists(fontDir)) ? await readdir(fontDir) : [];
	for (const format of KEPT_FONT_FORMATS) {
		if (!remaining.some((file) => extensionOf(file) === format)) {
			throw new Error(`构建失败：图标字体缺少 ${format} 格式文件`);
		}
	}

	// 仍有样式引用已删除的字体文件时直接失败，避免产物出现 404 字体请求
	for (const file of await walk(distDir)) {
		if (extname(file).toLowerCase() !== '.css') {
			continue;
		}
		const content = await readFile(file, 'utf8');
		for (const entry of content.matchAll(URL_PATTERN)) {
			const url = entry[2].split('?')[0].split('#')[0];
			if (!url.includes('/font/')) {
				continue;
			}
			const target = join(dirname(file), url);
			if (!(await exists(target))) {
				throw new Error(
					`构建失败：${relative(distDir, file).replace(/\\/g, '/')} 仍引用不存在的字体文件 ${entry[2]}`
				);
			}
		}
	}
}
