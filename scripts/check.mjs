import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	exists,
	walk,
	findMissingReferences,
	resolveThemeSource,
	validateThemeConfig,
	validateColorList,
	validateColorContrast,
	validateLayouts,
	validateSkinList,
	validateRuntimeConfig,
} from './lib/validate.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const dist = resolve(root, 'dist');

// 构建产物必须包含的入口与核心资源
const REQUIRED_FILES = [
	'panel.html',
	'login.html',
	'website.html',
	'404.html',
	'iframe/home.html',
	'iframe/workbench.html',
	'iframe/request.html',
	'theme/iframe/css/iframe.bundle.css',
	'theme/iframe/css/light.css',
	'theme/iframe/css/dark.css',
	'theme/iframe/js/workbench.js',
	'component/layui/layui.js',
	'component/axios/axios.min.js',
	'component/mytsa/mytsa.js',
	'component/mytsa/module/theme.js',
	'component/mytsa/module/admin.js',
	'component/mytsa/module/menu.js',
	'component/mytsa/module/scope.js',
	'component/mytsa/module/storage.js',
	'component/mytsa/module/frame.js',
	'component/mytsa/module/themeColor.js',
	'component/mytsa/module/tabPage.js',
	'component/iframe/iframe.js',
	'component/iframe/theme-bootstrap.js',
	'component/iframe/module/watermark.js',
	'theme/iframe/js/component-demo.js',
	'component/request/request.js',
	'component/request/module/index.js',
	'theme/request/js/request.config.js',
	'theme/request/js/auth.js',
	'theme/request/js/mock-adapter.js',
	'component/mytsa/css/mytsa.css',
	'theme/login/css/login.css',
	'theme/website/css/website.css',
	'theme/admin/css/admin.bundle.css',
	'theme/admin/css/light.css',

	'api/mytsa.config.json',
	'api/menu.json',
	'api/colors.json',
	'api/layouts.json',
	'api/skins.json',
	'api/websites.json',
	'api/mock/api.json',
];

const CONFIG_PATH = 'api/mytsa.config.json';

// 图标字体只应保留 woff2 / woff；这里独立声明校验口径，不依赖构建脚本的实现
const KEPT_FONT_FORMATS = ['woff2', 'woff'];
const DROPPED_FONT_FORMATS = ['eot', 'svg', 'ttf'];
const FONT_DIR = 'component/layui/font';
const LAYUI_CSS = 'component/layui/css/layui.css';

// 已删除的死代码文件不得再出现在产物中
const REMOVED_FILES = [
	'theme/admin/js/about.js',
	'theme/extend/js/extend.js',
	'theme/iframe/js/table.js',
	'component/request/module/http.js',
	'component/request/module/config.js',
	'component/request/module/build-url.js',
	'component/request/module/interceptors.js',
	'component/request/module/error.js',
	'component/request/module/cancel.js',
	'component/request/module/adapter/ajax.js',
	'component/request/module/adapter/upload.js',
	'component/request/module/adapter/download.js',
	'component/request/module/plugins/auth.js',
];

const SIZE_LIMIT = 500 * 1024;

// 按类型设置体积预算，防止单页/单文件在后续改动中悄悄膨胀；
// component/layui/、component/axios/ 与 theme/plugin/ 是第三方原样拷贝目录，不参与预算（其体积由上游决定）
const BUDGETS = [
	{
		label: '文档 HTML',
		match: (path) => /^docs\/.*\.html$/.test(path),
		// 项目文档转为 HTML 后内容较长，单独放宽预算
		limit: 24 * 1024,
	},
	{ label: 'HTML', match: (path) => path.endsWith('.html'), limit: 9 * 1024 },
	{
		label: '项目脚本',
		match: (path) =>
			path.endsWith('.js') &&
			!path.startsWith('component/layui/') &&
			!path.startsWith('component/axios/') &&
			!path.startsWith('theme/plugin/'),
		// component-demo.js 含 axios 请求模块的演示、控制台与完整示例，放宽到 48KB
		limit: 48 * 1024,
	},
	{
		label: '项目 CSS',
		match: (path) =>
			path.endsWith('.css') &&
			!path.startsWith('component/layui/') &&
			!path.startsWith('theme/plugin/'),
		// 当前打包产物约 30KB（含基础主题色色板、皮肤透明度与顶栏/侧栏皮肤态底色规则），留出发布余量
		limit: 30 * 1024,
	},
	{
		label: '皮肤图片',
		match: (path) => /^theme\/skins\/.*\.(webp|png|jpe?g)$/i.test(path),
		// 背景图仅在 15%~25% 透明度下展示，1600px 宽已足够，单张控制在 80KB 内
		limit: 80 * 1024,
	},
	{
		label: '图片',
		match: (path) => /^theme\/admin\/images\/.*\.(webp|png|jpe?g|svg|gif)$/i.test(path),
		limit: 40 * 1024,
	},
	{
		label: '中国传统色数据',
		match: (path) => path === 'api/chinese-colors.json',
		// 完整色卡包含 CMYK/RGB 与十六进制值，按当前数据量放宽到 80KB
		limit: 80 * 1024,
	},
	{
		label: '配色配置',
		match: (path) => path === 'api/colors.json',
		// 逐项写死全部配色角色，放宽到 32KB
		limit: 32 * 1024,
	},
	{
		label: 'JSON',
		match: (path) => path.endsWith('.json'),
		// component-request.json 含 10 组演示数据与配套代码示例，放宽到 20KB
		limit: 20 * 1024,
	},
];

const errors = [];

if (!(await exists(dist))) {
	console.error('::error::未找到构建产物 dist/，请先执行 npm run build');
	process.exit(1);
}

for (const file of REQUIRED_FILES) {
	if (!(await exists(join(dist, file)))) {
		errors.push(`缺少必要文件：${file}`);
	}
}

// 已删除的死代码文件不应再出现在产物中
for (const file of REMOVED_FILES) {
	if (await exists(join(dist, file))) {
		errors.push(`产物包含已删除的死代码文件：${file}`);
	}
}

// 图标字体只保留 woff2 / woff，避免产物携带已无浏览器会命中的格式
const fontDir = join(dist, ...FONT_DIR.split('/'));
if (await exists(fontDir)) {
	const fontFiles = await readdir(fontDir);
	for (const file of fontFiles) {
		if (DROPPED_FONT_FORMATS.includes(extname(file).slice(1).toLowerCase())) {
			errors.push(`产物包含已裁剪的图标字体格式：${FONT_DIR}/${file}`);
		}
	}
	for (const format of KEPT_FONT_FORMATS) {
		if (!fontFiles.some((file) => extname(file).slice(1).toLowerCase() === format)) {
			errors.push(`产物缺少图标字体 ${format} 格式：${FONT_DIR}`);
		}
	}
}

// 样式不得再引用已裁剪的字体格式，否则页面会发起 404 字体请求
const layuiCssPath = join(dist, ...LAYUI_CSS.split('/'));
if (await exists(layuiCssPath)) {
	const css = await readFile(layuiCssPath, 'utf8');
	for (const match of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
		const url = match[1].split('?')[0].split('#')[0];
		if (DROPPED_FONT_FORMATS.includes(extname(url).slice(1).toLowerCase())) {
			errors.push(`${LAYUI_CSS} 仍引用已裁剪的字体格式：${match[1]}`);
		}
	}
}

const files = await walk(dist);
const htmlFiles = files.filter((file) => extname(file).toLowerCase() === '.html');
const cssFiles = files.filter((file) => extname(file).toLowerCase() === '.css');
const jsonFiles = files.filter((file) => extname(file).toLowerCase() === '.json');

errors.push(...(await findMissingReferences({ rootDir: dist, files: htmlFiles, kind: 'html' })));
errors.push(...(await findMissingReferences({ rootDir: dist, files: cssFiles, kind: 'css' })));

let config = null;
for (const jsonFile of jsonFiles) {
	const label = pathLabel(jsonFile);
	try {
		const parsed = JSON.parse(await readFile(jsonFile, 'utf8'));
		if (label === CONFIG_PATH) {
			config = parsed;
		}
	} catch (error) {
		errors.push(`${label} JSON 解析失败：${error.message}`);
	}
}

if (config) {
	validateThemeConfig(config, CONFIG_PATH, errors);
	validateRuntimeConfig(config, CONFIG_PATH, errors);

	const colorSource = resolveThemeSource(config, 'colors');
	const colorData = colorSource && colorSource.data;
	let colorList = null;
	let colorLabel = '';
	if (typeof colorData === 'string' && !/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(colorData)) {
		const colorPath = colorData.split(/[?#]/)[0];
		const colorFile = resolve(dist, colorPath.replace(/^\/+/, ''));
		if (!(await exists(colorFile))) {
			errors.push(`theme.colors.data 指向的文件不存在：${colorPath}`);
		} else {
			try {
				const colors = JSON.parse(await readFile(colorFile, 'utf8'));
				colorList = colors;
				colorLabel = pathLabel(colorFile);
				validateColorList(colors, colorLabel, errors, config.theme.defaultColor);
			} catch (error) {
				errors.push(`${pathLabel(colorFile)} JSON 解析失败：${error.message}`);
			}
		}
	}

	let layouts = null;
	const layoutSource = resolveThemeSource(config, 'layouts');
	const layoutData = layoutSource && layoutSource.data;
	if (typeof layoutData === 'string' && !/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(layoutData)) {
		const layoutPath = layoutData.split(/[?#]/)[0];
		const layoutFile = resolve(dist, layoutPath.replace(/^\/+/, ''));
		if (!(await exists(layoutFile))) {
			errors.push(`theme.layouts.data 指向的文件不存在：${layoutPath}`);
		} else {
			try {
				layouts = JSON.parse(await readFile(layoutFile, 'utf8'));
				validateLayouts(layouts, pathLabel(layoutFile), errors, colorList);
			} catch (error) {
				errors.push(`${pathLabel(layoutFile)} JSON 解析失败：${error.message}`);
			}
		}
	}
	if (colorList) {
		validateColorContrast(colorList, colorLabel, errors, layouts);
	}

	const skinSource = resolveThemeSource(config, 'skins');
	const skinData = skinSource && skinSource.data;
	if (typeof skinData === 'string' && !/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(skinData)) {
		const skinPath = skinData.split(/[?#]/)[0];
		const skinFile = resolve(dist, skinPath.replace(/^\/+/, ''));
		if (!(await exists(skinFile))) {
			errors.push(`theme.skins.data 指向的文件不存在：${skinPath}`);
		} else {
			try {
				const skins = JSON.parse(await readFile(skinFile, 'utf8'));
				validateSkinList(skins, pathLabel(skinFile), errors);
			} catch (error) {
				errors.push(`${pathLabel(skinFile)} JSON 解析失败：${error.message}`);
			}
		}
	}
}

const MYTSA_ENTRY = 'component/mytsa/mytsa.js';
if (await exists(join(dist, MYTSA_ENTRY))) {
	const mytsaContent = await readFile(join(dist, MYTSA_ENTRY), 'utf8');
	const stampMatch = mytsaContent.match(/version\s*:\s*["']([^"']*)["']/);
	if (!stampMatch || !stampMatch[1]) {
		errors.push(`${MYTSA_ENTRY} 未注入构建标记（version 为空），layui 模块缓存不会刷新`);
	}
}

// 每个页面都应至少有一个带构建戳的本地资源引用，并声明不被搜索引擎收录
for (const htmlFile of htmlFiles) {
	const html = await readFile(htmlFile, 'utf8');
	if (!/\b(?:src|href)=["'][^"']+\?t=[\w-]+["']/.test(html)) {
		errors.push(`${pathLabel(htmlFile)} 未包含带构建戳（?t=）的本地资源引用`);
	}
	if (!/<meta\s+name=["']robots["'][^>]*\bnoindex/i.test(html)) {
		errors.push(`${pathLabel(htmlFile)} 未声明 robots noindex，后台页面可能被搜索引擎收录`);
	}
	if (!/<meta\s+name=["']referrer["'][^>]*no-referrer/i.test(html)) {
		errors.push(`${pathLabel(htmlFile)} 未声明 referrer no-referrer`);
	}
}

// 菜单数据中指向本地页面的地址应带构建戳，避免 iframe 子页命中旧缓存
if (config && config.menu && typeof config.menu.data === 'string') {
	const menuPath = config.menu.data.split(/[?#]/)[0];
	if (
		/\.json$/i.test(menuPath) &&
		!/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(menuPath) &&
		(await exists(join(dist, ...menuPath.split('/'))))
	) {
		const menuFile = join(dist, ...menuPath.split('/'));
		const menu = JSON.parse(await readFile(menuFile, 'utf8'));
		const unstamped = [];

		(function walkMenu(node) {
			if (!node || typeof node !== 'object') {
				return;
			}
			if (Array.isArray(node)) {
				for (const item of node) {
					walkMenu(item);
				}
				return;
			}
			if (
				typeof node.href === 'string' &&
				/\.html(?:$|[?#])/i.test(node.href) &&
				!/[?&]t=/.test(node.href)
			) {
				unstamped.push(node.href);
			}
			if (node.children) {
				walkMenu(node.children);
			}
		})(menu);

		if (unstamped.length) {
			errors.push(`${menuPath} 中有未加构建戳的页面地址：${unstamped.join('、')}`);
		}
	}
}

for (const file of files) {
	const info = await stat(file);
	const label = pathLabel(file);
	const budget = BUDGETS.find((item) => item.match(label));
	const limit = budget ? budget.limit : SIZE_LIMIT;
	if (info.size > limit) {
		const scope = budget ? budget.label : '单文件';
		errors.push(
			`${label} 体积 ${(info.size / 1024).toFixed(1)}KB，超过${scope}预算 ${(limit / 1024).toFixed(0)}KB`
		);
	}
}

function pathLabel(file) {
	return file.slice(dist.length + 1).replace(/\\/g, '/');
}

if (errors.length) {
	for (const message of errors) {
		console.error(`::error::${message}`);
	}
	process.exit(1);
}

console.log(
	`检查通过：${htmlFiles.length} 个 HTML、${cssFiles.length} 个 CSS、${jsonFiles.length} 个 JSON，${REQUIRED_FILES.length} 个必要文件`
);
console.log(
	'尺寸预算：文档 HTML≤24KB、HTML≤9KB、项目脚本≤48KB、项目 CSS≤30KB、图片≤40KB、皮肤图片≤80KB、JSON≤20KB（api/colors.json≤32KB、chinese-colors≤80KB；component/layui/、component/axios/、theme/plugin/ 不参与）'
);
