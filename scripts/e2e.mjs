import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	expandColor,
	resolveThemeSource,
	SKIN_OPACITY_KEYS,
	TSA_SHADE_FIELDS,
} from './lib/validate.mjs';
import { runThemeModule } from './lib/theme-runtime.mjs';
import { minifySource } from './lib/build/minify.mjs';
import { computedStyle, parseStylesheet, resolveRootVariables } from './lib/css-style.mjs';
import { contrastOn, parseColor, relativeLuminance } from './lib/color.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const dirArg = process.argv.find((arg) => arg.startsWith('--dir='));
const dirName = dirArg ? dirArg.slice('--dir='.length) : 'dist';
const dist = resolve(root, dirName);

const MIME = {
	'.html': 'text/html; charset=utf-8',
	'.htm': 'text/html; charset=utf-8',
	'.js': 'text/javascript; charset=utf-8',
	'.mjs': 'text/javascript; charset=utf-8',
	'.css': 'text/css; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.png': 'image/png',
	'.jpg': 'image/jpeg',
	'.jpeg': 'image/jpeg',
	'.gif': 'image/gif',
	'.ico': 'image/x-icon',
	'.woff': 'font/woff',
	'.woff2': 'font/woff2',
	'.ttf': 'font/ttf',
	'.eot': 'application/vnd.ms-fontobject',
	'.txt': 'text/plain; charset=utf-8',
};

const errors = [];
let passed = 0;

function ok(name, condition, detail) {
	if (condition) {
		passed += 1;
		console.log(`  ok    ${name}`);
		return;
	}
	errors.push(`${name}${detail ? `（${detail}）` : ''}`);
	console.log(`  FAIL  ${name}${detail ? `（${detail}）` : ''}`);
}

async function exists(path) {
	try {
		await stat(path);
		return true;
	} catch (error) {
		return false;
	}
}

function startServer() {
	const server = createServer(async (req, res) => {
		let pathname;
		try {
			pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
		} catch (error) {
			res.writeHead(400).end('bad request');
			return;
		}
		if (pathname === '/') {
			pathname = '/panel.html';
		}

		const filePath = resolve(dist, `.${pathname}`);
		if (!filePath.startsWith(dist)) {
			res.writeHead(403).end('forbidden');
			return;
		}

		try {
			const body = await readFile(filePath);
			res.writeHead(200, {
				'content-type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream',
				'cache-control': 'no-store',
			});
			res.end(body);
		} catch (error) {
			res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found');
		}
	});

	return new Promise((done) => {
		server.listen(0, '127.0.0.1', () => done(server));
	});
}

// 产物不压缩，但静态结构断言沿用构建期压缩口径；raw 保留原始内容供模块运行
async function request(base, path) {
	const response = await fetch(`${base}${path}`, { headers: { accept: '*/*' } });
	const contentType = response.headers.get('content-type') || '';
	const raw = await response.text();
	const ext = extname(path.split(/[?#]/)[0]).toLowerCase();
	const text = ['.html', '.css', '.js'].includes(ext) ? await minifySource(raw, ext) : raw;
	return {
		status: response.status,
		text,
		raw,
		contentType,
	};
}

function collectAssets(html, page = '/panel.html') {
	const pageDir = page.slice(0, page.lastIndexOf('/') + 1) || '/';
	const resolveUrl = (url) => new URL(url, `http://e2e.local${pageDir}`).pathname;
	const references = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
	const inlineUrls = [...html.matchAll(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)/g)].map(
		(match) => match[1]
	);

	return [
		...new Set(
			[...references, ...inlineUrls]
				.filter((url) => url && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url))
				.map((url) => resolveUrl(url.split('?')[0].split('#')[0]))
				.filter(Boolean)
		),
	];
}

function parseJson(label, text) {
	try {
		return JSON.parse(text);
	} catch (error) {
		errors.push(`${label} 不是合法 JSON`);
		return null;
	}
}

console.log(`E2E 目标：${dist}`);

if (!(await exists(resolve(dist, 'panel.html')))) {
	console.error('::error::未找到构建产物，请先执行 npm run build');
	process.exit(1);
}

const server = await startServer();
const base = `http://127.0.0.1:${server.address().port}`;

try {
	const index = await request(base, '/panel.html');
	ok('panel.html 可访问', index.status === 200, `HTTP ${index.status}`);
	ok(
		'panel.html 不依赖前端会话守卫',
		!index.text.includes('theme/admin/js/auth.js') && !/data-guard\b/.test(index.text)
	);
	ok('panel.html 声明 noindex', /<meta\s+name="robots"[^>]*noindex/i.test(index.text));
	ok(
		'panel.html 侧边栏底部仅含一个 GitHub 链接',
		/mytsa-side-links/.test(index.text) &&
			/github\.com\/initearth\/mytsa-admin-iframe/.test(index.text) &&
			!/initearth\.github\.io/.test(index.text) &&
			/id="side"[\s\S]*mytsa-side-links/.test(index.text)
	);
	ok(
		'panel.html 用户导航项为头像加用户名与用户组',
		/class="layui-nav-item user"/.test(index.text) &&
			/class="user-entry"/.test(index.text) &&
			/class="user-avatar"/.test(index.text) &&
			/theme\/admin\/images\/avatar\.svg/.test(index.text) &&
			/>管理员<\/span>/.test(index.text) &&
			/>超级管理员组<\/span>/.test(index.text)
	);
	ok(
		'panel.html 内联后台引导逻辑',
		/<script(?![^>]*\bsrc=)[^>]*>/i.test(index.text) &&
			index.text.includes('admin.setConfigurationPath') &&
			index.text.includes('admin.render()') &&
			!index.text.includes('theme/admin/js/bootstrap.js')
	);
	ok(
		'panel.html 进入时校验登录状态',
		/http\.get\(['"]\/admin\/me['"]/.test(index.text) &&
			/location\.href\s*=\s*loginUrl\(\)/.test(index.text) &&
			/auth\.onUnauthorized/.test(index.text)
	);
	ok(
		'panel.html 保留站点标识跳转登录',
		/MYTSA_SITE_SCOPE/.test(index.text) && /login\.html\?mytsa_scope=/.test(index.text)
	);
	ok(
		'panel.html 声明 referrer no-referrer',
		/<meta\s+name="referrer"[^>]*no-referrer/i.test(index.text)
	);
	ok('panel.html 引入 mytsa 组件入口', /component\/mytsa\/mytsa\.js/.test(index.text));
	ok(
		'panel.html 不引入 iframe 水印组件（水印仅在 iframe 子页内生效）',
		!/component\/iframe\/iframe\.js/.test(index.text)
	);
	ok(
		'panel.html 通过 axios 加载后台配置',
		/component\/axios\/axios\.min\.js/.test(index.text) &&
			/component\/request\/request\.js/.test(index.text) &&
			/layui\.use\(\[['"]admin['"],\s*['"]request['"]\]/.test(index.text) &&
			/var http = layui\.request;/.test(index.text) &&
			/http\.get\(/.test(index.text)
	);
	ok('panel.html 与登录资源隔离', !/(?:theme\/login|component\/login)\//.test(index.text));

	const watermark = await request(base, '/component/iframe/module/watermark.js');
	ok(
		'watermark 模块导出 render 并在当前文档内绘制',
		watermark.status === 200 && /render\s*:/.test(watermark.text),
		`HTTP ${watermark.status}`
	);
	const watermarkParams = [
		'text',
		'fontSize',
		'fontFamily',
		'color',
		'opacity',
		'tileWidth',
		'tileHeight',
		'offsetX',
		'offsetY',
		'rotate',
		'zIndex',
		'target',
	];
	ok(
		'watermark 模块提供完整默认参数',
		watermarkParams.every((key) => new RegExp(`\\b${key}\\s*:`).test(watermark.text)),
		'水印默认参数缺失'
	);
	const printCss = await request(base, '/component/mytsa/css/mytsa.css');
	ok(
		'mytsa.css 含打印样式',
		printCss.status === 200 && /@media print/.test(printCss.text),
		`HTTP ${printCss.status}`
	);

	// 图标字体：产物只保留 woff2 / woff，且能被静态服务正确返回
	const layuiCss = await request(base, '/component/layui/css/layui.css');
	ok('layui.css 可访问', layuiCss.status === 200, `HTTP ${layuiCss.status}`);
	ok(
		'layui.css 的 @font-face 只引用 woff2 / woff',
		/@font-face\{[^}]*iconfont\.woff2[^}]*iconfont\.woff[^}]*\}/.test(layuiCss.text) &&
			!/iconfont\.(?:eot|svg|ttf)/.test(layuiCss.text),
		'@font-face 仍引用已裁剪的字体格式'
	);
	const iconWoff2 = await request(base, '/component/layui/font/iconfont.woff2');
	ok(
		'iconfont.woff2 可访问且 MIME 正确',
		iconWoff2.status === 200 && iconWoff2.contentType === 'font/woff2',
		`HTTP ${iconWoff2.status} ${iconWoff2.contentType}`
	);
	const iconWoff = await request(base, '/component/layui/font/iconfont.woff');
	ok(
		'iconfont.woff 可访问且 MIME 正确',
		iconWoff.status === 200 && iconWoff.contentType === 'font/woff',
		`HTTP ${iconWoff.status} ${iconWoff.contentType}`
	);
	for (const format of ['eot', 'svg', 'ttf']) {
		const legacyFont = await request(base, `/component/layui/font/iconfont.${format}`);
		ok(
			`产物不再提供 iconfont.${format}`,
			legacyFont.status === 404,
			`HTTP ${legacyFont.status}`
		);
	}

	const login = await request(base, '/login.html');
	const website = await request(base, '/website.html');
	const websiteCssResponse = await request(base, '/theme/website/css/website.css');
	const websitesResponse = await request(base, '/api/websites.json');
	const websitesData = parseJson('api/websites.json', websitesResponse.text);
	ok('login.html 可访问', login.status === 200, `HTTP ${login.status}`);
	ok('website.html 可访问', website.status === 200, `HTTP ${website.status}`);
	ok(
		'login.html 内联登录跳转',
		/<script>[\s\S]*submit\(login\)[\s\S]*<\/script>/.test(login.text)
	);
	ok(
		'login.html 通过统一策略保存凭据后跳转',
		/MYTSA_AUTH\.acceptLogin/.test(login.text) &&
			/window\.location\.href = panelUrl\(\)/.test(login.text) &&
			!/requireToken/.test(login.text)
	);
	ok(
		'login.html 按站点跳转到后台',
		/MYTSA_SITE_SCOPE/.test(login.text) && /panel\.html\?mytsa_scope=/.test(login.text)
	);
	ok(
		'页面未覆盖认证模式',
		[login.text, index.text, website.text].every(
			(html) => !/window\.MYTSA_AUTH_MODE\s*=/.test(html)
		)
	);
	ok(
		'login.html 引入请求与主题模块入口',
		/component\/request\/request\.js/.test(login.text) &&
			/component\/mytsa\/mytsa\.js/.test(login.text) &&
			/layui\.use\(\[['"]form['"],\s*['"]request['"],\s*['"]theme['"]\]/.test(login.text)
	);
	ok(
		'login.html 通过 axios 提交登录请求',
		/component\/axios\/axios\.min\.js/.test(login.text) &&
			/var http = layui\.request;/.test(login.text) &&
			/http\s*\.\s*post\(/.test(login.text) &&
			/meta:\s*\{\s*auth:\s*false\s*\}/.test(login.text)
	);
	ok(
		'login.html 展示可点击的调试账号提示',
		/调试账号（点击填写）/.test(login.text) &&
			/admin\s*\/\s*admin123/.test(login.text) &&
			/demo\s*\/\s*demo123/.test(login.text) &&
			/data-login-username=/.test(login.text) &&
			/data-login-password=/.test(login.text)
	);
	ok(
		'login.html 支持点击快速填写账号',
		/class="login-account-hint"/.test(login.text) &&
			/addEventListener\(['"]click['"]/.test(login.text) &&
			/usernameInput\.value\s*=/.test(login.text) &&
			/passwordInput\.value\s*=/.test(login.text)
	);
	ok(
		'login.html 声明 referrer no-referrer',
		/<meta\s+name="referrer"[^>]*no-referrer/i.test(login.text)
	);
	ok('login.html 与后台页面资源隔离', !/(?:theme\/admin|component\/login)\//.test(login.text));
	ok(
		'website.html 提供多站点中转入口',
		/<meta\s+name="robots"[^>]*noindex/i.test(website.text) &&
			/<meta\s+name="referrer"[^>]*no-referrer/i.test(website.text) &&
			/theme\/website\/css\/website\.css/.test(website.text) &&
			/id="website-list"/.test(website.text) &&
			/api\/websites\.json/.test(website.text) &&
			/panel\.html\?mytsa_scope=/.test(website.text),
		'站点列表页缺少中转所需结构或资源'
	);
	ok(
		'website.html 使用正常流式排版',
		websiteCssResponse.status === 200 &&
			/\.website-page\{[^}]*min-height:100vh/.test(websiteCssResponse.text) &&
			!/\.website-page\{[^}]*align-items:center/.test(websiteCssResponse.text) &&
			!/\.website-page\{[^}]*justify-content:center/.test(websiteCssResponse.text) &&
			/\.website-shell\{[^}]*margin:0 auto/.test(websiteCssResponse.text),
		'站点列表页仍垂直居中或内容未水平居中'
	);
	ok(
		'website.css 背景跟随主题主色',
		websiteCssResponse.status === 200 &&
			/transparent 1\.5px/.test(websiteCssResponse.text) &&
			/website-aurora/.test(websiteCssResponse.text) &&
			/data:image\/svg\+xml/.test(websiteCssResponse.text) &&
			/website-wave/.test(websiteCssResponse.text) &&
			/mask-image/.test(websiteCssResponse.text) &&
			/var\(--site-primary\)/.test(websiteCssResponse.text) &&
			/transition:background-color/.test(websiteCssResponse.text) &&
			!/#3b648f|%23bfe3fb|%234f93d0|%237fb2e0/.test(websiteCssResponse.text),
		'站点列表页背景仍写死颜色或未跟随主题主色'
	);
	ok(
		'website.css 底部最细波浪固定浅色',
		/--site-bg-wave-line:rgba\(255,\s*255,\s*255,\s*0?\.75\)/.test(websiteCssResponse.text),
		'底部高光波浪仍跟随主题文字色变化'
	);
	ok(
		'website.html 保留多层滚动波浪',
		(website.text.match(/class="website-wave website-wave--/g) || []).length >= 4 &&
			/website-wave-back/.test(websiteCssResponse.text) &&
			/website-wave-middle/.test(websiteCssResponse.text) &&
			/website-wave-front/.test(websiteCssResponse.text) &&
			/website-wave-line/.test(websiteCssResponse.text),
		'站点列表页缺少独立滚动的多层波浪'
	);
	ok(
		'website.html 添加持续上飘的方块',
		(website.text.match(/class="website-float"/g) || []).length >= 9 &&
			/website-float:(?:first-of-type|nth-of-type\(1\))/.test(websiteCssResponse.text) &&
			/animation-duration:\s*\d+s/.test(websiteCssResponse.text) &&
			/website-float-up/.test(websiteCssResponse.text),
		'站点列表页缺少漂浮方块或上飘动画'
	);
	ok(
		'website.html 按分组渲染二级站点卡片',
		/class="website-groups"/.test(website.text) &&
			/function\s+createSiteCard\s*\(site\)/.test(website.text) &&
			/function\s+renderSites\s*\(groups\)/.test(website.text) &&
			/group\.children/.test(website.text) &&
			/className\s*=\s*['"]website-group['"]/.test(website.text) &&
			/className\s*=\s*['"]website-grid['"]/.test(website.text),
		'站点列表页未实现一级分组与二级站点卡片渲染'
	);
	ok(
		'website.css 支持分组卡片样式',
		websiteCssResponse.status === 200 &&
			/\.website-group-head\{/.test(websiteCssResponse.text) &&
			/\.website-group-meta\{/.test(websiteCssResponse.text) &&
			/\.website-group-badge\{/.test(websiteCssResponse.text),
		'分组卡片样式缺失'
	);
	ok(
		'websites.json 提供分组站点数据',
		websitesResponse.status === 200 &&
			Array.isArray(websitesData) &&
			websitesData.length >= 1 &&
			websitesData.every(
				(group) =>
					group &&
					group.id &&
					/^[a-z0-9_-]+$/i.test(group.id) &&
					group.name &&
					Array.isArray(group.children) &&
					group.children.length >= 1 &&
					group.children.every(
						(site) =>
							site && site.name && site.scope && /^[a-z0-9_-]+$/i.test(site.scope)
					)
			) &&
			websitesData.reduce((total, group) => total + group.children.length, 0) >= 2,
		'站点数据不是有效分组结构或站点 scope 非法'
	);
	ok(
		'login.html 复用后台主题开关与状态',
		/id="ID-header-theme-mode-nav"/.test(login.text) &&
			/lay-filter="header-theme-mode"/.test(login.text) &&
			/theme\.render\(/.test(login.text) &&
			!/styleTarget/.test(login.text)
	);
	ok(
		'login.html 声明 theme-color',
		/<meta\s+name="theme-color"\s+content="#16b8aa"/i.test(login.text)
	);
	const loginCss = await request(base, '/theme/login/css/login.css');
	ok(
		'login.css 跟随后台主题方案',
		loginCss.status === 200 &&
			/--login-primary:var\(--tsa-indicator,\s*var\(--global-selected-color/.test(
				loginCss.text
			) &&
			/--login-body-bg:var\(--tsa-body-bg/.test(loginCss.text) &&
			/--login-panel-bg:var\(--tsa-tab/.test(loginCss.text) &&
			/--login-muted:color-mix\(\s*in srgb,\s*var\(--tsa-text/.test(loginCss.text)
	);
	ok(
		'登录中取消登录页 hover 效果',
		/classList\.toggle\(['"]is-logging-in['"],\s*loading\)/.test(login.text) &&
			/\.login-page\.is-logging-in \.login-account-hint:hover\{[^}]*color:var\(--login-muted\)/.test(
				loginCss.text
			) &&
			/\.login-page\.is-logging-in \.login-submit:hover\{[^}]*background-color:var\(--login-primary\)!important/.test(
				loginCss.text
			),
		'登录中仍保留提交按钮或调试账号的 hover 效果'
	);
	ok(
		'login.html 使用双栏登录卡片',
		/class="login-shell layui-row"/.test(login.text) &&
			/class="login-intro layui-col-sm6 layui-hide-xs"/.test(login.text) &&
			/class="login-panel layui-col-sm6 layui-col-xs12"/.test(login.text)
	);
	ok(
		// 登录页不做前端会话守卫：禁止 sessionStorage 与读取 localStorage；
		// token/both 模式写入令牌（localStorage.setItem）不受限，session 模式由 Cookie 承载
		'login.html 无前端会话代码',
		!/sessionStorage|data-guard-login/.test(login.text) &&
			!/localStorage\s*\.\s*(?:get|remove|key|clear)/i.test(login.text)
	);
	const mockDataResponse = await request(base, '/api/mock/api.json');
	ok(
		'构建产物包含 Mock 账号数据',
		mockDataResponse.status === 200,
		`HTTP ${mockDataResponse.status}`
	);
	const mockData = parseJson('api/mock/api.json', mockDataResponse.text);
	ok(
		'Mock 数据包含可用账号',
		Boolean(mockData.accounts && mockData.accounts.admin && mockData.accounts.demo)
	);
	const authAsset = await request(base, '/theme/request/js/auth.js');
	const mockAsset = await request(base, '/theme/request/js/mock-adapter.js');
	ok(
		'mock-adapter.js 内置静态 Mock 适配器',
		/api\/mock\/api\.json/.test(mockAsset.text) &&
			/\/admin\/me/.test(mockAsset.text) &&
			/\/admin\/login/.test(mockAsset.text) &&
			/AbortController/.test(mockAsset.text) &&
			/\.signal/.test(mockAsset.text) &&
			/\.timeout/.test(mockAsset.text)
	);
	ok(
		'auth.js 分开配置 token/session 且 both 默认任一有效',
		/['"]token['"]/.test(authAsset.text) &&
			/['"]session['"]/.test(authAsset.text) &&
			/['"]both['"]/.test(authAsset.text) &&
			/\/admin\/logout/.test(mockAsset.text) &&
			/resolveSubject/.test(authAsset.text) &&
			/revokeCredential/.test(authAsset.text)
	);
	ok(
		'mock-adapter.js 显式拒绝 Mock 失败响应',
		/AxiosError/.test(mockAsset.text) &&
			/Promise\.reject\(/.test(mockAsset.text) &&
			/(?:isAxiosError\s*=\s*!0|isAxiosError\s*=\s*true)/.test(mockAsset.text) &&
			/ERR_BAD_REQUEST/.test(mockAsset.text)
	);

	const menu = await request(base, '/api/menu.json');
	ok('api/menu.json 可访问', menu.status === 200, `HTTP ${menu.status}`);
	const menuData = parseJson('api/menu.json', menu.text);
	ok('api/menu.json 是非空数组', Boolean(Array.isArray(menuData) && menuData.length > 0));
	ok(
		'菜单含配色参考 → 中国传统色',
		Array.isArray(menuData) &&
			menuData.some(
				(group) =>
					group &&
					group.title === '配色参考' &&
					Array.isArray(group.children) &&
					group.children.some(
						(child) =>
							child &&
							child.title === '中国传统色' &&
							/^iframe\/color\.html(?:[?#]|$)/.test(child.href || '')
					)
			),
		'配色参考分组或中国传统色菜单缺失'
	);
	ok(
		'菜单含组件演示 → 暗黑模式/默认模式',
		Array.isArray(menuData) &&
			menuData.some(
				(group) =>
					group &&
					group.title === '组件演示' &&
					Array.isArray(group.children) &&
					group.children.some(
						(child) =>
							child &&
							child.title === '暗黑模式' &&
							/^iframe\/dark\.html(?:[?#]|$)/.test(child.href || '')
					) &&
					group.children.some(
						(child) =>
							child &&
							child.title === '默认模式' &&
							/^iframe\/light\.html(?:[?#]|$)/.test(child.href || '')
					)
			),
		'组件演示分组或明暗模式菜单缺失'
	);

	const unstampedPages = [];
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
			unstampedPages.push(node.href);
		}
		if (node.children) {
			walkMenu(node.children);
		}
	})(menuData);
	ok('api/menu.json 的页面地址带构建戳', unstampedPages.length === 0, unstampedPages.join('、'));

	const config = await request(base, '/api/mytsa.config.json');
	ok('mytsa.config.json 可访问', config.status === 200, `HTTP ${config.status}`);
	const configData = parseJson('mytsa.config.json', config.text);
	const themeResponse = await request(base, '/api/colors.json');
	ok('api/colors.json 可访问', themeResponse.status === 200, `HTTP ${themeResponse.status}`);
	const skinsResponse = await request(base, '/api/skins.json');
	ok('api/skins.json 可访问', skinsResponse.status === 200, `HTTP ${skinsResponse.status}`);
	const skinData = parseJson('api/skins.json', skinsResponse.text);
	const layoutsResponse = await request(base, '/api/layouts.json');
	ok('api/layouts.json 可访问', layoutsResponse.status === 200, `HTTP ${layoutsResponse.status}`);
	const layoutData = parseJson('api/layouts.json', layoutsResponse.text);
	const hasOpacity = (skin) =>
		skin &&
		skin.opacity &&
		typeof skin.opacity === 'object' &&
		SKIN_OPACITY_KEYS.every(
			(key) =>
				typeof skin.opacity[key] === 'number' &&
				skin.opacity[key] >= 0 &&
				skin.opacity[key] <= 100
		);
	ok(
		'api/skins.json 是非空数组',
		Boolean(Array.isArray(skinData) && skinData.length > 0),
		'皮肤数据不是非空数组'
	);
	ok(
		'api/skins.json 每项配置完整',
		Array.isArray(skinData) &&
			skinData.every(
				(skin) =>
					skin &&
					typeof skin.id === 'string' &&
					typeof skin.label === 'string' &&
					typeof skin.src === 'string' &&
					hasOpacity(skin) &&
					/^rgba\(/.test(skin.mask || '')
			),
		'皮肤数据缺少 id/label/src、四区 opacity 或 rgba 蒙层'
	);
	const rawThemeData = parseJson('api/colors.json', themeResponse.text);
	const themeData = Array.isArray(rawThemeData) ? rawThemeData.map(expandColor) : rawThemeData;
	ok(
		'api/colors.json 是非空数组',
		Boolean(Array.isArray(themeData) && themeData.length > 0),
		'配色数据不是非空数组'
	);
	ok(
		'api/colors.json 使用分组结构',
		Array.isArray(rawThemeData) &&
			rawThemeData.length > 0 &&
			rawThemeData.every(
				(color) =>
					color.global &&
					typeof color.header === 'object' &&
					typeof color.logo === 'object' &&
					typeof color.tabs === 'object' &&
					typeof color.side === 'object' &&
					typeof color.body === 'object' &&
					!('headerText' in color) &&
					!('tab' in color) &&
					!('darkConfig' in color)
			),
		'配色方案应按 global/header/logo/tabs/side/body 分组'
	);
	const isColorValue = (value) =>
		typeof value === 'string' && (/^#[0-9a-f]{6}$/i.test(value) || /^rgba?\(/i.test(value));
	ok(
		'header/logo/tabs/side 均写 light/dark 文字色，header/side 另写 hrefText，tabs 另写 checked',
		Array.isArray(rawThemeData) &&
			rawThemeData.length > 0 &&
			rawThemeData.every(
				(color) =>
					isColorValue(color.primary) &&
					!('primary' in color.global) &&
					isColorValue(color.global?.bg) &&
					isColorValue(color.global?.text) &&
					['header'].every(
						(group) =>
							color[group] &&
							!('primary' in color[group]) &&
							['bg', 'text', 'hrefText'].every((field) =>
								isColorValue(color[group][field])
							) &&
							['fg', 'border', 'thumb', 'onBg'].every((field) =>
								isColorValue(color[group].switch?.[field])
							)
					) &&
					['logo'].every(
						(group) =>
							color[group] &&
							!('primary' in color[group]) &&
							['bg', 'text'].every((field) => isColorValue(color[group][field]))
					) &&
					color.side &&
					!('primary' in color.side) &&
					['bg', 'text', 'menuText', 'hrefText'].every((field) =>
						isColorValue(color.side[field])
					) &&
					color.tabs &&
					!('primary' in color.tabs) &&
					['bg', 'text', 'checked'].every((field) => isColorValue(color.tabs[field])) &&
					['light', 'dark'].every(
						(variant) =>
							['text', 'hrefText'].every((field) =>
								isColorValue(color.header?.[variant]?.[field])
							) &&
							isColorValue(color.logo?.[variant]?.text) &&
							['text', 'checked'].every((field) =>
								isColorValue(color.tabs?.[variant]?.[field])
							) &&
							['text', 'menuText', 'hrefText'].every((field) =>
								isColorValue(color.side?.[variant]?.[field])
							)
					)
			),
		'配色主色应只在顶层 primary，四区均须写 light/dark 文字色，header 还须写 switch 配色，header/side 还须写 hrefText，tabs 还须写 checked'
	);
	ok(
		'四区已移除 skinBg 配置',
		Array.isArray(rawThemeData) &&
			rawThemeData.length > 0 &&
			rawThemeData.every((color) =>
				['header', 'logo', 'tabs', 'side'].every(
					(group) => !('skinBg' in (color[group] || {}))
				)
			),
		'四区仍有 skinBg 残留'
	);
	const themeColorSource = resolveThemeSource(configData, 'colors');
	const themeSkinSource = resolveThemeSource(configData, 'skins');
	ok(
		'菜单、配色与皮肤配置均指向数据文件',
		Boolean(configData && configData.menu && typeof configData.menu.data === 'string') &&
			Boolean(
				themeColorSource &&
				typeof themeColorSource.data === 'string' &&
				themeColorSource.data.split(/[?#]/)[0].replace(/^\/+/, '') === 'api/colors.json'
			) &&
			Boolean(
				themeSkinSource &&
				typeof themeSkinSource.data === 'string' &&
				themeSkinSource.data.split(/[?#]/)[0].replace(/^\/+/, '') === 'api/skins.json'
			) &&
			!configData.theme?.dark,
		'menu.data、theme.colors.data 或 theme.skins.data 缺失，或 theme.dark 未移除'
	);
	ok(
		'主题数据地址带构建戳',
		Boolean(themeColorSource && /\?t=[\w-]+/.test(themeColorSource.data)) &&
			Boolean(
				configData.theme?.layouts?.data && /\?t=[\w-]+/.test(configData.theme.layouts.data)
			) &&
			Boolean(themeSkinSource && /\?t=[\w-]+/.test(themeSkinSource.data)),
		'theme.colors.data、theme.layouts.data 或 theme.skins.data 未注入构建戳'
	);
	const sourceConfig = parseJson(
		'src/api/mytsa.config.json',
		await readFile(resolve(root, 'src', 'api', 'mytsa.config.json'), 'utf8')
	);
	const tabMax = configData && configData.tab && configData.tab.max;
	ok(
		'标签页上限与源码配置一致且在合理范围',
		Boolean(
			sourceConfig &&
			Number.isInteger(tabMax) &&
			tabMax > 0 &&
			tabMax <= 30 &&
			tabMax === sourceConfig.tab?.max
		),
		`tab.max=${tabMax}`
	);
	ok(
		'主题模式仅 light/dark，配色方案含完整六色',
		Boolean(
			configData &&
			Array.isArray(configData.theme?.modes) &&
			configData.theme.modes.length > 0 &&
			configData.theme.modes.every(
				(mode) =>
					(mode.mode === 'light' || mode.mode === 'dark') &&
					Boolean(mode.id) &&
					Boolean(mode.label)
			) &&
			Array.isArray(themeData) &&
			themeData.every(
				(color) =>
					isColorValue(color.side) &&
					isColorValue(color.primary) &&
					isColorValue(color.logo) &&
					isColorValue(color.logoBg) &&
					isColorValue(color.logoText) &&
					isColorValue(color.header) &&
					isColorValue(color.headerText) &&
					isColorValue(color.tab)
			)
		),
		'theme.modes 或 colors 六色配置缺失'
	);
	ok(
		'LOGO 配置独立为顶层分组',
		Array.isArray(rawThemeData) &&
			rawThemeData.length > 0 &&
			rawThemeData.every(
				(color) =>
					color &&
					color.logo &&
					isColorValue(color.logo.bg) &&
					isColorValue(color.logo.text) &&
					!color.side?.logo &&
					!color.side?.logoBg
			),
		'LOGO 仍嵌在 side 分组或缺少独立背景/文字配置'
	);
	ok(
		'主题色提供 header 与扩展色阶',
		Boolean(
			configData &&
			Array.isArray(themeData) &&
			themeData.length > 0 &&
			themeData.every(
				(color) =>
					/^#[0-9a-f]{6}$/i.test(color.header || '') &&
					Array.isArray(color.shadeVars) &&
					color.shadeVars.length === 10 &&
					color.shadeVars.every((value) => /^#[0-9a-f]{6}$/i.test(value))
			)
		),
		'colors[].header / shadeVars 缺失'
	);
	const shadeNames = [
		'first',
		'second',
		'third',
		'fourth',
		'fifth',
		'sixth',
		'seventh',
		'eighth',
		'ninth',
		'tenth',
	];
	ok(
		'每套配色提供 first~tenth 十色',
		Array.isArray(themeData) &&
			themeData.length > 0 &&
			themeData.every((color) =>
				shadeNames.every((name) => /^#[0-9a-f]{6}$/i.test(color[name] || ''))
			),
		'colors[] 缺少具名十色'
	);
	ok(
		'每套配色 accent 为 primary 的 RGB 反色',
		Array.isArray(themeData) &&
			themeData.length > 0 &&
			themeData.every((color) => {
				const inverted =
					'#' +
					[0, 2, 4]
						.map((i) =>
							(255 - parseInt(color.primary.slice(i + 1, i + 3), 16))
								.toString(16)
								.padStart(2, '0')
						)
						.join('');
				return (
					/^#[0-9a-f]{6}$/i.test(color.accent || '') &&
					color.accent.toLowerCase() === inverted
				);
			}),
		'colors[] 的 accent 不是 primary 的 RGB 反色'
	);
	const collectMenuHrefs = (items) =>
		items.flatMap((item) => {
			if (Array.isArray(item.children)) {
				return collectMenuHrefs(item.children);
			}
			return item.href ? [item.href.replace(/^\/+/, '')] : [];
		});
	const menuPages = [...new Set(collectMenuHrefs(menuData))].map(
		(href) => `/${href.replace(/^\/+/, '')}`
	);
	const pages = ['/panel.html', '/login.html', ...menuPages];
	const pageSources = [
		{ page: '/panel.html', html: index.text },
		{ page: '/login.html', html: login.text },
		{ page: '/website.html', html: website.text },
	];

	for (const page of pages.slice(2)) {
		const response = await request(base, page);
		ok(`${page} 可访问`, response.status === 200, `HTTP ${response.status}`);
		ok(`${page} 声明 noindex`, /<meta\s+name="robots"[^>]*noindex/i.test(response.text));
		ok(`${page} 不使用 data- 属性配置水印`, !/data-watermark-/i.test(response.text));
		ok(
			`${page} 声明 referrer no-referrer`,
			/<meta\s+name="referrer"[^>]*no-referrer/i.test(response.text)
		);
		ok(
			`${page} 与后台/登录资源隔离`,
			!/(?:theme\/admin|component\/login|theme\/login)\//.test(response.text)
		);
		ok(`${page} 引入 iframe 水印组件入口`, /component\/iframe\/iframe\.js/.test(response.text));
		ok(
			`${page} 不加载主题预置脚本`,
			!/theme-bootstrap\.js/.test(response.text),
			'子页仍加载首屏主题预置脚本'
		);
		ok(
			`${page} 由统一水印默认配置渲染且不内联重复配置`,
			!/watermark\.render\(\{/.test(response.text)
		);
		pageSources.push({ page, html: response.text });
	}

	const colorPage = pageSources.find((item) => /iframe\/color\.html/.test(item.page));
	const colorData = await request(base, '/api/chinese-colors.json');
	const colorScript = await request(base, '/theme/iframe/js/color.js');
	const colorSource = parseJson('api/chinese-colors.json', colorData.text);
	const colorItems = Array.isArray(colorSource)
		? colorSource
		: typeof colorSource === 'string'
			? colorSource
					.split(';')
					.filter(Boolean)
					.map((row) => {
						const [name, pinyin, hex] = row.split(',');
						return { name, pinyin, hex: hex ? '#' + hex : '' };
					})
			: [];
	const colorItemsValid = colorItems.every(
		(item) =>
			typeof item.name === 'string' &&
			item.name.trim().length > 0 &&
			typeof item.pinyin === 'string' &&
			/^[0-9A-F]{6}$/i.test(String(item.hex || '').replace(/^#/, ''))
	);
	const colorFieldsValid =
		!Array.isArray(colorSource) ||
		colorItems.every(
			(item) =>
				Array.isArray(item.RGB) &&
				item.RGB.length === 3 &&
				Array.isArray(item.CMYK) &&
				item.CMYK.length === 4
		);
	ok(
		'中国传统色页接入色卡数据与渲染脚本',
		Boolean(colorPage) &&
			/data-component="chinese-color"/.test(colorPage.html) &&
			/id="color-grid"/.test(colorPage.html) &&
			/id="color-search"/.test(colorPage.html) &&
			/theme\/iframe\/js\/color\.js/.test(colorPage.html) &&
			colorData.status === 200 &&
			colorItems.length >= 500 &&
			colorItemsValid &&
			colorFieldsValid &&
			colorScript.status === 200 &&
			/chinese-colors\.json/.test(colorScript.text) &&
			/Array\.isArray\(/.test(colorScript.text) &&
			/\.RGB/.test(colorScript.text) &&
			/\.CMYK/.test(colorScript.text) &&
			/color-grid/.test(colorScript.text),
		`色卡数量 ${colorItems.length}，页面、字段或脚本缺失`
	);

	const notFound = await request(base, '/404.html');
	ok('404.html 可访问', notFound.status === 200, `HTTP ${notFound.status}`);
	ok(
		'404.html 声明 referrer no-referrer',
		/<meta\s+name="referrer"[^>]*no-referrer/i.test(notFound.text)
	);
	pageSources.push({ page: '/404.html', html: notFound.text });

	const mytsaEntry = await request(base, '/component/mytsa/mytsa.js');
	ok(
		'mytsa.js 通过带版本戳的 layui.link 模块化加载样式',
		mytsaEntry.status === 200 &&
			/layui\.link\(/.test(mytsaEntry.text) &&
			/mytsa\.bundle\.css\?v=[0-9a-f]{10}/.test(mytsaEntry.text)
	);
	ok(
		'mytsa.js 使用完整路径注册模块且不覆盖全局 base',
		mytsaEntry.status === 200 &&
			!/\bbase\s*:/.test(mytsaEntry.text) &&
			/\{\/\}/.test(mytsaEntry.text) &&
			/module\/admin/.test(mytsaEntry.text) &&
			/module\/theme/.test(mytsaEntry.text),
		'mytsa.js 仍在设置全局 base 或模块路径不完整'
	);
	const axiosAsset = await request(base, '/component/axios/axios.min.js');
	ok(
		'axios 浏览器构建可访问且为 v1',
		axiosAsset.status === 200 &&
			/Axios v1\./.test(axiosAsset.text) &&
			/isAxiosError/.test(axiosAsset.text),
		`HTTP ${axiosAsset.status}`
	);
	const requestEntry = await request(base, '/component/request/request.js');
	ok(
		'request.js 仅注册 axios 模块入口',
		requestEntry.status === 200 &&
			/layui\.extend\(/.test(requestEntry.text) &&
			/\{\/\}/.test(requestEntry.text) &&
			/module\/index/.test(requestEntry.text) &&
			!/module\/adapter/.test(requestEntry.text) &&
			!/module\/plugins/.test(requestEntry.text),
		`HTTP ${requestEntry.status}`
	);
	const requestIndex = await request(base, '/component/request/module/index.js');
	ok(
		'request 模块导出项目自有实例，不污染全局 axios',
		requestIndex.status === 200 &&
			/window\.axios/.test(requestIndex.text) &&
			/window\.MYTSA_HTTP/.test(requestIndex.text) &&
			/\(['"]request['"],\s*window\.MYTSA_HTTP\|\|/.test(requestIndex.text) &&
			!/createHttp/.test(requestIndex.text),
		`HTTP ${requestIndex.status}`
	);
	const requestConfig = await request(base, '/theme/request/js/request.config.js');
	ok(
		'request.config.js 在独立实例上注册原生拦截器与 401 处理',
		requestConfig.status === 200 &&
			/\.create\(\{/.test(requestConfig.text) &&
			/interceptors\.request\.use/.test(requestConfig.text) &&
			/interceptors\.response\.use/.test(requestConfig.text) &&
			/notifyUnauthorized/.test(requestConfig.text) &&
			!/axios\.defaults/.test(requestConfig.text),
		`HTTP ${requestConfig.status}`
	);
	const authConfig = await request(base, '/theme/request/js/auth.js');
	ok(
		'auth.js 按站点隔离令牌键并统一双凭据判定',
		/MYTSA_SITE_SCOPE/.test(authConfig.text) &&
			/mytsa_scope/.test(authConfig.text) &&
			/MYTSA_AUTH_STORAGE_KEY/.test(authConfig.text) &&
			/resolveSubject/.test(authConfig.text) &&
			/attach/.test(authConfig.text)
	);
	const mytsaBundle = await request(base, '/component/mytsa/css/mytsa.bundle.css');
	ok('mytsa 合并样式可访问', mytsaBundle.status === 200, `HTTP ${mytsaBundle.status}`);
	const adminBundle = await request(base, '/theme/admin/css/admin.bundle.css');
	const themeModule = await request(base, '/component/mytsa/module/theme.js');
	const themeColorModule = await request(base, '/component/mytsa/module/themeColor.js');

	// 主题行为断言的底座：解析产物样式，并真实执行主题模块取得引擎写出的 CSS 变量。
	// 这样断言的是"页面最终呈现什么"，而不是"源码里写了哪一行"。
	const adminRules = parseStylesheet(adminBundle.text);
	const mytsaRules = parseStylesheet(mytsaBundle.text);
	const rootVars = resolveRootVariables(adminRules);

	async function runTheme({ scheme, presets = {}, mode = 'light', extra = {} } = {}) {
		const scope = `mytsa:${configData?.site?.scope || ''}:`;
		const fields = {};
		if (scheme !== undefined && scheme !== null) {
			fields['theme-color'] = String(scheme);
		}
		if (mode) {
			fields['theme-mode'] = mode;
		}
		for (const [target, value] of Object.entries(presets)) {
			fields[`theme-layout-${target}`] = value;
		}
		Object.assign(fields, extra);
		const storage = { [`${scope}mytsa-theme`]: JSON.stringify(fields) };
		const result = await runThemeModule({
			themeSource: themeModule.raw,
			themeColorSource: themeColorModule.raw,
			config: configData,
			data: {
				'api/colors.json': rawThemeData,
				'api/layouts.json': layoutData,
				'api/skins.json': skinData,
			},
			storage,
		});
		return {
			vars: { ...rootVars, ...result.vars },
			liveVars: result.vars,
			raw: result.vars,
			fire: result.fire,
			pickers: result.pickers,
			storage: result.storage,
		};
	}

	function styleOf(rules, selector, property, vars) {
		return computedStyle(rules, selector, property, vars);
	}

	function sameColor(left, right) {
		const first = parseColor(left);
		const second = parseColor(right);
		return Boolean(first && second) && first.rgb.join() === second.rgb.join();
	}

	const themeScope = `mytsa:${configData?.site?.scope || ''}:`;

	// 预置若干主题状态，行为断言直接取用，避免重复搭建环境
	const themes = {
		default: await runTheme(),
		red: await runTheme({ scheme: '2' }),
		amber: await runTheme({ scheme: '3' }),
		lightPreset: await runTheme({
			presets: { side: 'light', header: 'light', logo: 'light', tabs: 'light' },
		}),
		brandLight: await runTheme({
			scheme: '3',
			presets: { side: 'light', header: 'light', logo: 'light', tabs: 'light' },
		}),
		darkPreset: await runTheme({
			presets: { side: 'dark', header: 'dark', logo: 'dark', tabs: 'dark' },
		}),
		darkMode: await runTheme({ mode: 'dark' }),
	};
	const defaultScheme = rawThemeData.find((color) => String(color.id) === '1');
	const redScheme = rawThemeData.find((color) => String(color.id) === '2');
	const amberScheme = rawThemeData.find((color) => String(color.id) === '3');
	ok(
		'登录页主按钮取指示色作底、文字取 roles.selectedText',
		/\.login-submit\{[^}]*color:var\(--tsa-selected-text/.test(loginCss.text) &&
			contrastOn(
				themes.default.vars['--tsa-selected-text'],
				themes.default.vars['--tsa-indicator']
			) >= 4.5 &&
			contrastOn(
				themes.amber.vars['--tsa-selected-text'],
				themes.amber.vars['--tsa-indicator']
			) >= 4.5,
		'登录页主按钮仍写死白色文字，近白主色下会出现白底白字'
	);
	const tabPageModule = await request(base, '/component/mytsa/module/tabPage.js');
	ok(
		'标签页右键菜单包含关闭当前/其他/全部',
		tabPageModule.status === 200 &&
			/trigger:\s*['"]contextmenu['"]/.test(tabPageModule.text) &&
			/关闭当前/.test(tabPageModule.text) &&
			/关闭其他/.test(tabPageModule.text) &&
			/关闭全部/.test(tabPageModule.text),
		'标签页右键菜单缺失'
	);
	ok(
		'标签栏无工具栏入口，仅保留右键菜单',
		tabPageModule.status === 200 &&
			!/mytsa-tabs-control/.test(tabPageModule.text) &&
			!/mytsa-tabs-select/.test(tabPageModule.text) &&
			!/mytsa-event/.test(tabPageModule.text),
		'标签栏仍保留工具栏入口'
	);
	const tabPageSource = await readFile(
		resolve(root, 'src', 'component', 'mytsa', 'module', 'tabPage.js'),
		'utf8'
	);
	ok(
		'标签页由 layui.tabs 官方 API 驱动',
		/tabs\.render\(/.test(tabPageSource) &&
			/tabs\.add\(/.test(tabPageSource) &&
			/tabs\.change\(/.test(tabPageSource) &&
			/tabs\.close\(/.test(tabPageSource) &&
			/tabs\.closeMult\(/.test(tabPageSource) &&
			/tabs\.on\(['"]afterChange/.test(tabPageSource) &&
			/tabs\.on\(['"]afterClose/.test(tabPageSource) &&
			!/element\.tabAdd/.test(tabPageSource) &&
			!/layui-tab-title|layui-tab-content-staging/.test(tabPageSource),
		'tabPage 仍在用旧 element.tab API 或残留临时容器'
	);
	ok(
		'顶层指示色取配色方案配置且已移除浅色方案',
		themes.default.vars['--tsa-indicator'] === defaultScheme.indicator &&
			themes.default.vars['--tsa-surface'] === defaultScheme.primary &&
			!themeData.some((color) => String(color.label) === '浅') &&
			contrastOn(themes.default.vars['--tsa-indicator'], '#FAFAFA') >= 3,
		'指示色未取配置或浅色方案未移除'
	);
	ok(
		'导航条与侧栏色条跟随指示色',
		styleOf(
			adminRules,
			'.mytsa-admin .layui-header .layui-nav .layui-nav-bar',
			'background-color',
			themes.default.vars
		) === themes.default.vars['--tsa-indicator-header'] &&
			styleOf(
				mytsaRules,
				'.mytsa-nav-tree .layui-nav-bar',
				'background-color',
				themes.default.vars
			) === themes.default.vars['--tsa-indicator-side'],
		'顶栏导航条或侧栏色条未使用指示色'
	);
	ok(
		'暗色布局预设的文字取方案 dark 文字色而不是主色',
		themes.darkPreset.vars['--tsa-side-text'] === defaultScheme.side.dark.text &&
			themes.darkPreset.vars['--tsa-side-menu-text'] === defaultScheme.side.dark.menuText &&
			themes.darkPreset.vars['--tsa-header-text'] === defaultScheme.header.dark.text &&
			themes.darkPreset.vars['--tsa-tab-text'] === defaultScheme.tabs.dark.text &&
			themes.darkPreset.vars['--tsa-tab-checked'] === defaultScheme.tabs.dark.checked &&
			themes.darkPreset.vars['--tsa-side-text'] !== defaultScheme.primary,
		'暗色预设的文字仍被主色覆盖，深色底上不可见'
	);
	ok(
		'暗色布局预设的指示色取方案 dark 分组配置',
		themes.darkPreset.vars['--tsa-indicator-side'] === defaultScheme.side.dark.indicator &&
			themes.darkPreset.vars['--tsa-indicator-header'] ===
				defaultScheme.header.dark.indicator,
		'深色表面上的指示色没有取 dark 分组配置'
	);
	ok(
		'标签栏样式与配色方案独立联动',
		styleOf(mytsaRules, '.mytsa-tabs .layui-tabs-header li', 'color', themes.default.vars) ===
			themes.default.vars['--tsa-tab-text'] &&
			styleOf(
				mytsaRules,
				'.mytsa-tabs .layui-tabs-header .layui-this .title',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-tab-checked'] &&
			styleOf(
				mytsaRules,
				'.mytsa-tabs .layui-tabs-header .layui-this',
				'background-color',
				themes.default.vars
			) === 'transparent',
		'标签栏文字或选中态未跟随配色方案'
	);
	ok(
		'标签栏 hover 使用顶栏式上方滑动色条',
		styleOf(
			mytsaRules,
			'.mytsa-tabs .mytsa-tab-hover-bar',
			'background-color',
			themes.default.vars
		) === themes.default.vars['--tsa-indicator-tabs'] &&
			/mytsa-tab-hover-bar/.test(tabPageModule.text) &&
			/mouseover\.mytsaTabBar/.test(tabPageSource) &&
			/offsetLeft/.test(tabPageSource) &&
			/offsetWidth/.test(tabPageSource) &&
			/hasClass\(['"]layui-this['"]\)/.test(tabPageSource) &&
			/opacity:\s*isActive\s*\?\s*0\s*:\s*1/.test(tabPageSource),
		'标签栏 hover 滑动色条缺失、未跟随标签位置或激活态未隐藏'
	);
	ok(
		'菜单 hover/选中按明暗分流且选中加粗',
		styleOf(
			mytsaRules,
			'.mytsa-nav-tree .layui-nav-item a:hover',
			'background-color',
			themes.default.vars
		) === themes.default.vars['--tsa-menu-hover-bg'] &&
			styleOf(
				mytsaRules,
				'.mytsa-nav-tree .layui-this>a',
				'background-color',
				themes.default.vars
			) === themes.default.vars['--tsa-menu-active-bg'] &&
			styleOf(
				mytsaRules,
				'html:not(.dark) .mytsa-admin .layui-side .mytsa-nav-tree .layui-this>a',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-menu-active-fg'] &&
			styleOf(
				mytsaRules,
				'.mytsa-nav-tree .layui-this>a',
				'font-weight',
				themes.default.vars
			) === '600',
		'菜单/顶栏交互态未接入明暗分流 token 或选中未加粗'
	);
	ok(
		'关闭标签图标默认色与标签文字一致且激活态使用主色',
		styleOf(
			mytsaRules,
			'.mytsa-tabs .layui-tabs-header .layui-tabs-close',
			'color',
			themes.default.vars
		) === themes.default.vars['--tsa-tab-text'] &&
			styleOf(
				mytsaRules,
				'.mytsa-tabs .layui-tabs-header .layui-this .layui-tabs-close',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-tab-checked'],
		'关闭标签图标默认色或激活态文字 token 不符合预期'
	);
	ok(
		'关闭标签图标 hover 使用激活态文字淡底与同色图标',
		styleOf(
			mytsaRules,
			'.mytsa-tabs .layui-tabs-header .layui-tabs-close:hover',
			'color',
			themes.default.vars
		) === themes.default.vars['--tsa-tab-checked'] &&
			String(
				styleOf(
					mytsaRules,
					'.mytsa-tabs .layui-tabs-header .layui-tabs-close:hover',
					'background-color',
					themes.default.vars
				)
			).includes(themes.default.vars['--tsa-tab-checked']),
		'关闭标签图标 hover 背景或图标色不符合预期'
	);
	ok(
		'标签页激活圆点使用主色并与标题保持间距',
		styleOf(
			mytsaRules,
			'.mytsa-tabs .layui-tabs-header .mytsa-tab-page-active',
			'margin-right',
			themes.default.vars
		) === '6px' &&
			styleOf(
				mytsaRules,
				'.mytsa-tabs .layui-tabs-header .layui-this .mytsa-tab-page-active',
				'background-color',
				themes.default.vars
			) === themes.default.vars['--tsa-tab-checked'],
		'标签页激活圆点间距或激活态文字 token 缺失'
	);
	ok(
		'标签右键菜单参考左侧菜单配色与交互态 token',
		/mytsa-tab-tool-dropdown/.test(tabPageModule.text) &&
			styleOf(
				mytsaRules,
				'.mytsa-tab-tool-dropdown .layui-menu-body-title',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-side-text'] &&
			styleOf(
				mytsaRules,
				'.mytsa-tab-tool-dropdown .layui-menu li:hover',
				'background-color',
				themes.default.vars
			) === themes.default.vars['--tsa-menu-hover-bg'] &&
			styleOf(
				mytsaRules,
				'.mytsa-tab-tool-dropdown .layui-menu .layui-menu-item-checked',
				'background-color',
				themes.default.vars
			) === themes.default.vars['--tsa-menu-active-bg'] &&
			styleOf(
				mytsaRules,
				'.mytsa-tab-tool-dropdown .layui-menu-item-checked .layui-menu-body-title',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-menu-active-fg'],
		'标签右键菜单未复用左侧菜单配色或交互态 token'
	);
	ok(
		'滚动箭头固定在标签栏最右侧、预留空间正确且无底部边框',
		/\.mytsa-tabs \.layui-tabs-bar \.layui-icon-next\{[^}]*right:0/.test(mytsaBundle.text) &&
			/\.mytsa-tabs>\.layui-tabs-scroll\{[^}]*padding-right:40px/.test(mytsaBundle.text) &&
			/\.mytsa-tabs \.layui-tabs-bar \.layui-icon\{[^}]*border-bottom:0/.test(
				mytsaBundle.text
			) &&
			!/\.mytsa-tabs \.layui-tabs-bar \.layui-icon-(?:prev|next)\{[^}]*border-bottom/.test(
				mytsaBundle.text
			),
		'滚动箭头位置、预留空间或底部边框不符合预期'
	);
	ok(
		'侧栏菜单文字使用独立 menuText 且顶栏 hover 接入明暗 token',
		styleOf(
			adminRules,
			'.mytsa-admin .layui-side .layui-nav-tree .layui-nav-item a',
			'color',
			themes.default.vars
		) === themes.default.vars['--tsa-side-menu-text'] &&
			styleOf(
				adminRules,
				'.mytsa-admin .layui-header .layui-layout-left .layui-nav-item>a:hover',
				'background-color',
				themes.default.vars
			) === themes.default.vars['--tsa-header-hover-bg'],
		'菜单文字未取 side.menuText 或顶栏 hover 未接入明暗 token'
	);
	ok(
		'左侧二级与三级菜单颜色、缩进与背景分层',
		/--tsa-menu-level2-text:\s*color-mix\(\s*in srgb\s*,\s*var\(--tsa-side-menu-text,\s*var\(--tsa-side-text\)\)\s*85%,\s*transparent\s*\)/.test(
			adminBundle.text
		) &&
			/--tsa-menu-level3-text:\s*color-mix\(\s*in srgb\s*,\s*var\(--tsa-side-menu-text,\s*var\(--tsa-side-text\)\)\s*68%,\s*transparent\s*\)/.test(
				adminBundle.text
			) &&
			/\.mytsa-admin \.layui-side \.layui-nav-tree>\.layui-nav-item>\.layui-nav-child>dd:not\(\.layui-this\)>a:not\(:hover\)\{color:var\(--tsa-menu-level2-text\)!important\}/.test(
				adminBundle.text
			) &&
			/\.mytsa-admin \.layui-side \.layui-nav-tree \.layui-nav-child \.layui-nav-child>dd:not\(\.layui-this\)>a:not\(:hover\)\{color:var\(--tsa-menu-level3-text\)!important\}/.test(
				adminBundle.text
			) &&
			/\.mytsa-nav-tree \.layui-nav-child\{background-color:color-mix\(in srgb,rgba\(0,0,0,\.08\) calc\(var\(--skin-menu-alpha,1\) \* 100%\),transparent\)\}/.test(
				mytsaBundle.text
			) &&
			/\.mytsa-nav-tree \.layui-nav-child \.layui-nav-child\{background-color:color-mix\(in srgb,rgba\(0,0,0,\.18\) calc\(var\(--skin-menu-alpha,1\) \* 100%\),transparent\)\}/.test(
				mytsaBundle.text
			) &&
			/margin-left:22px!important;font-size:13px/.test(mytsaBundle.text) &&
			/margin-left:44px!important;font-size:12\.5px/.test(mytsaBundle.text),
		'左侧二级/三级菜单未按层级区分颜色、缩进与背景'
	);
	ok(
		'选中菜单文字使用明暗分流 token',
		styleOf(
			mytsaRules,
			'html:not(.dark) .mytsa-admin .layui-side .mytsa-nav-tree .layui-this>a',
			'color',
			themes.default.vars
		) === themes.default.vars['--tsa-menu-active-fg'],
		'选中菜单文字未接入 --tsa-menu-active-fg'
	);
	ok(
		'页面标签容器位于主体内容上方并跟随侧栏伸缩',
		/class="layui-header"[\s\S]*class="layui-side[\s\S]*id="tsa_app_tabs"[^>]*class="mytsa-pagetabs[\s\S]*?id="content"[^>]*class="mytsa-tabs layui-tabs"[^>]*lay-options="\{closable: true, headerMode:'scroll'\}"[\s\S]*?id="content-header"[^>]*class="layui-tabs-header[\s\S]*?id="tsa_app_body"[^>]*class="layui-body[\s\S]*?mytsa-body-shade/.test(
			index.text
		) &&
			/--mytsa-body-left:230px/.test(adminBundle.text) &&
			/\.mytsa-mini\{--mytsa-body-left:60px\}/.test(adminBundle.text) &&
			/\.mytsa-admin \.mytsa-page-tabs\{[^}]*top:var\(--mytsa-header-height\)/.test(
				adminBundle.text
			) &&
			/\.mytsa-admin \.mytsa-page-tabs\{[^}]*box-shadow:0 2px 6px rgba\(0,21,41,\.12\)/.test(
				adminBundle.text
			) &&
			/\.mytsa-tabs>\.layui-tabs-scroll[^{]*\{[^}]*position:absolute/.test(
				mytsaBundle.text
			) &&
			/id="tsa_app_body"[^>]*class="layui-body"[^>]*>[\s\S]*?id="content-body"[^>]*class="layui-tabs-body mytsa-tabs-body[\s\S]*?id="content-loading"[^>]*class="mytsa-tab-page-loading/.test(
				index.text
			) &&
			/\.mytsa-tabs-body\{[^}]*height:100%/.test(mytsaBundle.text) &&
			/\.mytsa-tab-page-loading\{[^}]*position:absolute/.test(mytsaBundle.text),
		'页面标签容器、内容区或加载遮罩结构不符合预期'
	);
	ok(
		'主题模块不再内置兜底配色与默认区域色',
		!/COLOR_FALLBACK\s*=\s*\[/.test(themeModule.text) &&
			!/#23292E/.test(themeModule.text) &&
			!/colors\.fallback\.json/.test(themeModule.text),
		'theme.js 仍写死兜底配色/默认区域色或引用兜底 JSON'
	);
	const panelSource = await readFile(resolve(root, 'src', 'panel.html'), 'utf8');
	const adminLightCss = await readFile(
		resolve(root, 'src', 'theme', 'admin', 'css', 'light.css'),
		'utf8'
	);
	ok(
		'侧栏底部链接容器与侧栏同宽',
		/\.mytsa-admin \.layui-side-scroll\{[^}]*width:230px/.test(adminBundle.text) &&
			!/\.mytsa-admin \.layui-side-scroll\{[^}]*width:247px/.test(adminBundle.text),
		'侧栏滚动容器宽度与侧栏不一致'
	);
	ok(
		'侧边栏 GitHub 链接使用 hrefText 且具备圆角 hover 背景',
		styleOf(
			adminRules,
			'.mytsa-admin .layui-side-scroll .mytsa-side-links a',
			'color',
			themes.default.vars
		) === themes.default.vars['--tsa-side-href-text'] &&
			styleOf(
				adminRules,
				'.mytsa-admin .layui-side-scroll .mytsa-side-links a:hover',
				'background-color',
				themes.default.vars
			) === themes.default.vars['--tsa-hover-fill'],
		'侧边栏 GitHub 链接未使用 hrefText 或缺少圆角 hover 背景'
	);
	ok(
		'顶栏链接使用 header hrefText token',
		styleOf(
			adminRules,
			'.mytsa-admin .layui-header .layui-nav .layui-nav-item>a',
			'color',
			themes.default.vars
		) === themes.default.vars['--tsa-header-href-text'],
		'顶栏链接未接入 header.hrefText'
	);
	ok(
		'皮肤态仅通过透明度透出背景图，不再使用 skinBg',
		!/html\.skin-active \.mytsa-admin \.layui-header\{/.test(adminBundle.text) &&
			!/html\.skin-active \.mytsa-admin \.layui-side/.test(adminBundle.text) &&
			/\.mytsa-admin \.layui-header\{[^}]*var\(--tsa-header\) calc\(var\(--skin-header-alpha,1\) \* 100%\)/.test(
				adminBundle.text
			) &&
			/\.mytsa-admin \.layui-side\{[^}]*background-color:transparent!important/.test(
				adminBundle.text
			) &&
			/\.mytsa-admin \.layui-side-scroll\{[^}]*var\(--tsa-side\) calc\(var\(--skin-menu-alpha,1\) \* 100%\)/.test(
				adminBundle.text
			) &&
			!/--tsa-header-skin/.test(themeModule.text) &&
			!/--tsa-side-skin/.test(themeModule.text) &&
			Array.isArray(rawThemeData) &&
			rawThemeData.every(
				(color) => !('skinBg' in (color.header || {})) && !('skinBg' in (color.side || {}))
			),
		'皮肤态仍依赖 skinBg 或基础透明度规则缺失'
	);
	ok(
		'折叠菜单悬浮色条与面板背景内缩一致',
		/\.mytsa-hover-nav-bar\{[^}]*left:4px/.test(mytsaBundle.text) &&
			/\.layui-nav-hover:before\{[^}]*left:4px/.test(mytsaBundle.text),
		'折叠态二三级菜单滑动色条落在面板背景之外'
	);
	ok(
		'主题色阶 CSS 变量与写入逻辑均已构建',
		adminBundle.status === 200 &&
			themeModule.status === 200 &&
			themes.default.vars['--global-selected-color'] === defaultScheme.primary &&
			themes.default.vars['--global-color-1'] === defaultScheme.first &&
			themes.default.vars['--global-color-10'] === defaultScheme.tenth &&
			themes.default.vars['--global-tab-color'] === defaultScheme.tabs.bg &&
			themes.default.vars['--global-header-color'] === defaultScheme.header.bg &&
			themes.default.vars['--global-accent-color'] === defaultScheme.accent,
		`CSS HTTP ${adminBundle.status} / JS HTTP ${themeModule.status}`
	);
	ok(
		'默认主色为 #263238（深）',
		Boolean(configData && String(configData.theme.defaultColor) === '1') &&
			themeData.some(
				(color) =>
					String(color.id) === '1' &&
					String(color.label) === '深' &&
					String(color.side).toLowerCase() === '#263238' &&
					String(color.logo).toLowerCase() === '#172026' &&
					String(color.logoBg).toLowerCase() === '#172026' &&
					String(color.logoText).toLowerCase() === 'rgba(255, 255, 255, 0.7)' &&
					String(color.primary).toLowerCase() === '#263238' &&
					String(color.header).toLowerCase() === '#263238' &&
					String(color.headerText).toLowerCase() === 'rgba(255, 255, 255, 0.7)' &&
					String(color.tab).toLowerCase() === '#fafafa' &&
					String(color.body).toLowerCase() === 'rgba(255, 255, 255, 0.7)'
			) &&
			/--global-selected-color:/.test(adminBundle.text) &&
			/--tsa-side:/.test(adminBundle.text) &&
			/--tsa-logo:/.test(adminBundle.text) &&
			/--tsa-header:/.test(adminBundle.text) &&
			/--tsa-tab-text:/.test(adminBundle.text) &&
			/--global-selected-color:\s*#24262f\b/i.test(adminLightCss) &&
			/--global-color-gray-1:\s*#FAFAFA\b/i.test(adminLightCss),
		'默认主色或基础色板取色未统一'
	);
	ok(
		'浅色配色按文件拆分并合并进后台样式',
		/theme\/admin\/css\/light\.css/.test(panelSource) &&
			!/theme\/admin\/css\/dark\.css/.test(panelSource) &&
			!/theme\/admin\/css\/variables\.css/.test(panelSource) &&
			/:root\s*\{[\s\S]*--global-selected-color/.test(adminLightCss) &&
			/--tsa-side/.test(adminLightCss) &&
			!/html\.dark\s*\{/.test(adminLightCss) &&
			/:root\{[^}]*--global-selected-color/.test(adminBundle.text) &&
			!/html\.dark/.test(adminBundle.text),
		'后台 dark.css 未移除或浅色样式合并缺失'
	);
	ok(
		'浅色变量提供完整基础主题色板',
		sameColor(rootVars['--global-color-red-6'], '#ff5722') &&
			sameColor(rootVars['--global-color-blue-6'], '#1e9fff') &&
			sameColor(rootVars['--global-color-lightblue-6'], '#31bdec') &&
			sameColor(rootVars['--global-color-layuigreen-6'], '#16baaa') &&
			sameColor(rootVars['--global-color-green-6'], '#16b777') &&
			sameColor(rootVars['--global-color-orange-6'], '#ffb800') &&
			sameColor(rootVars['--global-color-cyan-6'], '#2f4056') &&
			sameColor(rootVars['--global-color-purple-6'], '#a233c6') &&
			sameColor(rootVars['--global-color-black-6'], '#2f363c') &&
			sameColor(rootVars['--global-color-gray-1'], '#fafafa') &&
			sameColor(rootVars['--global-color-bg-1'], '#17171a') &&
			sameColor(rootVars['--global-color-primary'], '#16baaa') &&
			rootVars['--global-border-radius'] === '4px',
		'light.css 基础主题色未写入或未合并进后台样式'
	);
	ok(
		'语义配色变量与 WCAG 对比度逻辑已构建',
		/--tsa-body-bg/.test(adminBundle.text) &&
			/--tsa-card-bg/.test(adminBundle.text) &&
			/--tsa-selected-text/.test(adminBundle.text) &&
			/\.2126/.test(themeColorModule.text) &&
			/--tsa-selected-text/.test(themeModule.text)
	);
	const sideTextThemeSource = await readFile(
		resolve(root, 'src', 'component', 'mytsa', 'module', 'theme.js'),
		'utf8'
	);
	ok(
		'主题模式只由开关写入，不被浅色配色方案覆盖',
		!/writeTheme\('theme-mode',\s*tsa\.id\)/.test(sideTextThemeSource) &&
			/form\.on\('switch\(header-theme-mode\)'/.test(sideTextThemeSource) &&
			!/payload\.mode|syncToIframe|postMessage/.test(sideTextThemeSource),
		'主题模式被配色方案写回 light 或 iframe 明暗推送未移除'
	);
	ok(
		'亮主色表面保持配置的白字声明，深色表面仍使用配置浅色文字',
		themes.amber.vars['--tsa-side-text'] === amberScheme.side.text &&
			themes.amber.vars['--tsa-header-text'] === amberScheme.header.text &&
			relativeLuminance(parseColor(themes.darkPreset.vars['--tsa-side-text'])) > 0.5,
		'亮主色的白字声明被运行时改写，或深色表面的文字没有保持浅色'
	);
	ok(
		'顶栏文字色直接使用 colors.json 配置',
		themes.default.vars['--tsa-header-text'] === defaultScheme.header.text &&
			themes.red.vars['--tsa-header-text'] === redScheme.header.text &&
			redScheme.header.text === 'rgba(255, 255, 255, 0.7)',
		'顶栏文字色仍被对比度归一化或派生逻辑改写'
	);
	ok(
		'主框架文字色取 roles.contentText 且不使用黑白',
		themes.default.vars['--tsa-text'] === defaultScheme.roles.contentText &&
			themes.default.vars['--tsa-text'] !== '#000000' &&
			themes.default.vars['--tsa-text'] !== '#FFFFFF' &&
			themes.default.vars['--tsa-text-muted'] === 'rgba(255, 255, 255, 0.65)',
		'主框架文字色仍使用黑白或未取 roles.contentText'
	);
	ok(
		'顶栏右侧导航容器无额外内边距',
		/\.mytsa-admin \.layui-header>\.layui-nav\.layui-layout-right\{padding:0\}/.test(
			adminBundle.text
		),
		'右侧导航容器 padding 未移除'
	);
	ok(
		'用户下拉菜单参考左侧菜单配色与交互态 token',
		styleOf(
			adminRules,
			'.mytsa-admin .layui-layout-right .layui-nav-item.user>.layui-nav-child dd>a',
			'color',
			themes.default.vars
		) === themes.default.vars['--tsa-side-text'] &&
			styleOf(
				adminRules,
				'.mytsa-admin .layui-layout-right .layui-nav-item.user>.layui-nav-child dd.layui-this',
				'background-color',
				themes.default.vars
			) === themes.default.vars['--tsa-menu-active-bg'] &&
			styleOf(
				adminRules,
				'.mytsa-admin .layui-layout-right .layui-nav-item.user>.layui-nav-child dd.layui-this>a',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-menu-active-fg'],
		'用户下拉菜单未复用左侧菜单配色或交互态 token'
	);
	ok(
		'管理员下拉菜单位于页面标签栏之上不被遮挡',
		/\.mytsa-admin \.layui-header\{[^}]*z-index:1001/.test(adminBundle.text) &&
			/\.mytsa-admin \.mytsa-page-tabs\{[^}]*z-index:1000/.test(adminBundle.text),
		'顶栏层级未高于页面标签栏，管理员下拉菜单会被遮挡'
	);
	ok(
		'右侧主题面板固定浅灰背景、带左侧阴影且不跟随主框架透明度',
		/\.layui-layer\.layer-anim-right\{[^}]*--panel-surface-bg:#f2f2f2[^}]*background-color:var\(--panel-surface-bg\)/.test(
			adminBundle.text
		) &&
			!/html\.dark \.layui-layer\.layer-anim-right\{/.test(adminBundle.text) &&
			/\.layui-layer\.layer-anim-right\{[^}]*box-shadow:-2px 0 6px rgba\(0,21,41,\.2\)/.test(
				adminBundle.text
			) &&
			!/\.layui-layer\.layer-anim-right\{[^}]*--skin(?:-[a-z-]+)?-alpha/.test(
				adminBundle.text
			) &&
			/\.layui-layer\.layer-anim-right \.layui-layer-content\{[^}]*color:var\(--tsa-side-text\)/.test(
				adminBundle.text
			) &&
			/\.skin-content \.skin-mask-row\{[^}]*color:var\(--tsa-side-text\)/.test(
				adminBundle.text
			),
		'右侧主题面板浅灰底色、左侧阴影或透明度隔离不符合预期'
	);
	ok(
		'右侧面板隐藏缩放手柄与滚动条箭头',
		/\.layui-layer\.layer-anim-right \.layui-layer-resize\{display:none\}/.test(
			adminBundle.text
		) && /::-webkit-scrollbar-button\{display:none\}/.test(adminBundle.text),
		'右侧面板仍显示缩放手柄或滚动条箭头'
	);
	ok(
		'右侧主题面板分组无边框零间距、标题整块带下划线且文字与配色方案主色一致',
		/\.layui-layer\.layer-anim-right \.mytsaone-color\{margin:0;padding:0;border:0;border-radius:0;background-color:transparent;box-shadow:none\}/.test(
			mytsaBundle.text
		) &&
			!/\.theme-panel-header\+\.mytsaone-color\{margin-top:12px\}/.test(mytsaBundle.text) &&
			!/\.mytsaone-color\+\.mytsaone-color\{[^}]*border-top:/.test(adminBundle.text) &&
			!/\.mytsaone-color\+\.mytsaone-color\{[^}]*border-top:/.test(mytsaBundle.text) &&
			/\.layui-layer\.layer-anim-right \.mytsaone-color \.color-title\{color:var\(--global-selected-color\)\}/.test(
				adminBundle.text
			) &&
			/\.mytsaone-color \.color-title:before\{[^}]*background-color:var\(--global-selected-color\)/.test(
				adminBundle.text
			) &&
			/\.layui-layer\.layer-anim-right \.mytsaone-color \.color-title\{[^}]*border-bottom:1px solid var\(--tsa-side-border\)[^}]*font-size:13px[^}]*font-weight:300/.test(
				mytsaBundle.text
			),
		'主题面板分组仍有边框或间距，或标题缺少整块下划线、文字未取配色方案主色'
	);
	ok(
		'右侧主题面板滚动条不进入标题区域',
		/\.layui-layer\.layer-anim-right::after\{[^}]*content:'';position:absolute;top:0;right:0[^}]*height:50px[^}]*pointer-events:none/.test(
			mytsaBundle.text
		),
		'标题区域滚动条遮罩缺失'
	);
	ok(
		'皮肤背景拆分为背景皮肤/透明度调整/背景蒙层且空态隐藏后两块',
		/--skin-image/.test(adminBundle.text) &&
			/--skin-logo-alpha/.test(adminBundle.text) &&
			/--skin-menu-alpha/.test(adminBundle.text) &&
			/--skin-body-alpha/.test(adminBundle.text) &&
			/--skin-alpha/.test(adminBundle.text) &&
			/skin-background/.test(themeModule.text) &&
			/skin-opacity/.test(themeModule.text) &&
			/data-select-skin/.test(themeModule.text) &&
			/skin-gallery-group/.test(themeModule.text) &&
			/skin-opacity-group/.test(themeModule.text) &&
			/skin-mask-group/.test(themeModule.text) &&
			/"背景皮肤"/.test(themeModule.text) &&
			/"透明度调整"/.test(themeModule.text) &&
			/"背景蒙层"/.test(themeModule.text) &&
			!/skin-opacity-hint/.test(themeModule.text) &&
			/toggleClass\("is-empty",!/.test(themeModule.text) &&
			/\.skin-group\.is-empty\.skin-(?:opacity|mask)-group[^{]*\.skin-group\.is-empty\.skin-(?:opacity|mask)-group\{display:none\}/.test(
				adminBundle.text
			) &&
			!/\.skin-opacity-hint/.test(adminBundle.text) &&
			!/theme\/skins\//.test(themeModule.text),
		'皮肤背景未拆分、默认加载或空态未隐藏透明度与蒙层'
	);
	ok(
		'背景透明度按左侧标识、左侧菜单、右侧顶栏、右上标签、框架与内容组件独立控制',
		/skin-logo-opacity/.test(themeModule.text) &&
			/skin-menu-opacity/.test(themeModule.text) &&
			/skin-header-opacity/.test(themeModule.text) &&
			/skin-tabs-opacity/.test(themeModule.text) &&
			/skin-body-opacity/.test(themeModule.text) &&
			/左侧标识/.test(themeModule.text) &&
			/左侧菜单/.test(themeModule.text) &&
			/右侧顶栏/.test(themeModule.text) &&
			/右上标签/.test(themeModule.text) &&
			/框架主题/.test(themeModule.text) &&
			/内容组件/.test(themeModule.text) &&
			/左侧标识[\s\S]*左侧菜单[\s\S]*右侧顶栏[\s\S]*右上标签[\s\S]*框架主题[\s\S]*内容组件/.test(
				themeModule.text
			) &&
			/var\(--skin-logo-alpha/.test(adminBundle.text) &&
			/\.mytsa-admin \.layui-logo\{[^}]*var\(--tsa-logo\) calc\(var\(--skin-logo-alpha,1\) \* 100%\)/.test(
				adminBundle.text
			) &&
			/var\(--skin-menu-alpha/.test(adminBundle.text) &&
			/var\(--skin-header-alpha/.test(adminBundle.text) &&
			/var\(--skin-tabs-alpha/.test(mytsaBundle.text) &&
			/var\(--skin-body-alpha/.test(adminBundle.text) &&
			/var\(--skin-menu-alpha/.test(mytsaBundle.text),
		'六区背景透明度未独立配置、左侧标识不在首位或样式未按区域消费'
	);
	ok(
		'左侧子菜单透明度跟随左侧菜单滑块',
		/\.mytsa-nav-tree \.layui-nav-child\{background-color:color-mix\(in srgb,rgba\(0,0,0,\.08\) calc\(var\(--skin-menu-alpha,1\) \* 100%\),transparent\)\}/.test(
			mytsaBundle.text
		),
		'左侧子菜单背景未按左侧菜单透明度缩放'
	);
	ok(
		'标签滚动箭头使用实底遮挡且不随右上标签透明度透出',
		/\.mytsa-tabs \.layui-tabs-bar \.layui-icon\{[^}]*background-color:var\(--tsa-tab\)/.test(
			mytsaBundle.text
		) &&
			/\.mytsa-tabs \.layui-tabs-bar \.layui-icon\{[^}]*z-index:1/.test(mytsaBundle.text) &&
			!/\.mytsa-tabs \.layui-tabs-bar \.layui-icon\{[^}]*var\(--skin-tabs-alpha/.test(
				mytsaBundle.text
			),
		'标签滚动箭头未使用实底或仍随右上标签透明度透出'
	);
	ok(
		'内容区默认底色固定，启用皮肤后按框架透明度联动',
		/#tsa_app_body\.layui-body\{background-color:#f2f2f2\}/i.test(adminBundle.text) &&
			!/html\.dark/.test(adminBundle.text) &&
			/html\.skin-active #tsa_app_body\.layui-body\{background-color:color-mix\(in srgb,#f2f2f2 calc\(var\(--skin-body-alpha,1\) \* 100%\),transparent\)\}/i.test(
				adminBundle.text
			) &&
			!/html\.dark\.skin-active/.test(adminBundle.text) &&
			/classList\.toggle\(["']skin-active/.test(themeModule.text) &&
			!/#tsa_app_body\.layui-body\{[^}]*var\(--tsa-body-bg/.test(adminBundle.text),
		'内容区默认底色或皮肤透明度联动不符合预期'
	);
	ok(
		'背景蒙层颜色与透明度合并在取色器中配置',
		/skin-mask-color/.test(themeModule.text) &&
			/alpha:[^\s,}]/.test(themeModule.text) &&
			/--skin-mask-color/.test(adminBundle.text) &&
			!/skin-mask-alpha/.test(themeModule.text),
		'背景蒙层未合并为带 alpha 的取色器'
	);
	ok(
		'背景皮肤使用渐变叠层与背景图双层写法',
		/body::before\{[^}]*background:linear-gradient\(var\(--skin-mask-color,rgba\(222,242,249,\.4\)\),var\(--skin-mask-color,rgba\(222,242,249,\.4\)\)\) center\/102% 102%,var\(--skin-image,none\) center\/100% 100%/.test(
			adminBundle.text
		) &&
			!/body::after\{/.test(adminBundle.text) &&
			/rgba\(222, 242, 249, 0\.4\)/.test(themeModule.text),
		'背景皮肤未按渐变叠层 + 背景图双层写法输出'
	);
	ok(
		'背景皮肤与透明度/蒙层在配置中联动',
		skinData.every((skin) => hasOpacity(skin) && /^rgba\(/.test(skin.mask || '')) &&
			/\.opacity\b/.test(themeModule.text) &&
			/\.mask\b/.test(themeModule.text),
		'皮肤联动配置缺失'
	);
	ok(
		'背景蒙层取色器边框随侧栏配色自适应',
		/\.skin-content \.skin-mask-color \.layui-colorpicker\{[^}]*border-color:var\(--tsa-side-border\)/.test(
			adminBundle.text
		) &&
			/\.skin-content \.skin-mask-color \.layui-colorpicker:hover\{[^}]*border-color:var\(--tsa-side-text\)/.test(
				adminBundle.text
			),
		'颜色选择器仍使用固定白色边框'
	);
	ok(
		'用户入口块、头像与文字尺寸已缩小且垂直居中',
		/\.layui-nav-item\.user>a\.user-entry\{[^}]*height:38px/.test(adminBundle.text) &&
			/\.layui-nav-item\.user>a\.user-entry\{[^}]*margin:11px 8px/.test(adminBundle.text) &&
			/\.layui-nav-item\.user>a\.user-entry\{[^}]*vertical-align:middle/.test(
				adminBundle.text
			) &&
			/\.layui-nav-item\.user \.user-avatar\{[^}]*width:28px/.test(adminBundle.text) &&
			/\.layui-nav-item\.user \.user-avatar\{[^}]*height:28px/.test(adminBundle.text) &&
			/\.layui-nav-item\.user \.user-name\{font-size:12px/.test(adminBundle.text) &&
			/\.layui-nav-item\.user \.user-group\{font-size:10px[^}]*color:color-mix\(in srgb,var\(--tsa-header-text\) 85%,transparent\)/.test(
				adminBundle.text
			),
		'用户入口块、头像或文字尺寸未缩小'
	);
	ok(
		'顶栏设置图标默认无背景、hover 有高亮且无内边距并垂直居中',
		/\.layui-nav-item>a\.setting\{[^}]*height:32px/.test(adminBundle.text) &&
			/\.layui-nav-item>a\.setting\{[^}]*margin:14px 8px/.test(adminBundle.text) &&
			/\.layui-nav-item>a\.setting\{[^}]*padding:0\b/.test(adminBundle.text) &&
			/\.layui-nav-item>a\.setting\{[^}]*background-color:transparent/.test(
				adminBundle.text
			) &&
			/\.layui-nav-item>a\.setting:hover\{[^}]*background-color:var\(--tsa-header-hover-bg\)/.test(
				adminBundle.text
			) &&
			/\.layui-nav-item>a\.setting\{[^}]*vertical-align:middle/.test(adminBundle.text),
		'设置图标仍保留背景或内边距'
	);
	ok(
		'顶栏主题开关位于用户导航项之后并由配色变量驱动外观',
		/class="layui-nav-item user"[\s\S]*?<\/li>\s*<li class="layui-nav-item layui-hide-xs theme-mode-nav"/.test(
			index.text
		) &&
			/class="layui-nav-item layui-hide-xs theme-mode-nav"[\s\S]*?class="setting"/.test(
				index.text
			) &&
			/id="ID-header-theme-mode-nav"/.test(index.text) &&
			/lay-filter="header-theme-mode"/.test(index.text) &&
			/lay-skin="switch"/.test(index.text) &&
			/layui-icon-moon/.test(index.text) &&
			/layui-icon-light/.test(index.text) &&
			/ID-header-theme-mode-nav/.test(themeModule.text) &&
			/\.theme-mode-nav>a\.theme-mode-toggle\{[^}]*margin:0\b/.test(adminBundle.text) &&
			/\.theme-mode-nav>a\.theme-mode-toggle\{[^}]*padding:0\b/.test(adminBundle.text) &&
			!/\.theme-mode-nav>a\.theme-mode-toggle\{[^}]*background-color:/.test(
				adminBundle.text
			) &&
			/\.theme-mode-nav>a\.theme-mode-toggle:hover\{[^}]*background-color:transparent/.test(
				adminBundle.text
			) &&
			/\.theme-mode-nav \.ws-header-theme\{[^}]*--header-switch-fg:var\(--tsa-header-switch-fg,/.test(
				adminBundle.text
			) &&
			/\.theme-mode-nav \.ws-header-theme \.layui-form-switch\{[^}]*border-color:var\(--header-switch-border\)/.test(
				adminBundle.text
			) &&
			/\.theme-mode-nav \.ws-header-theme \.layui-form-switch>i\{[^}]*background-color:var\(--header-switch-thumb\)/.test(
				adminBundle.text
			) &&
			/\.theme-mode-nav \.ws-header-theme \.layui-form-switch>div\{[^}]*color:var\(--header-switch-fg\)!important/.test(
				adminBundle.text
			),
		'顶栏开关缺失、未紧跟用户项或配色变量接线不正确'
	);
	ok(
		'顶栏主题开关开态颜色可配置，不跟随主色 token',
		/\.theme-mode-nav \.ws-header-theme\{[^}]*--header-switch-on-bg:var\(--tsa-header-switch-on-bg,/.test(
			adminBundle.text
		) &&
			/\.theme-mode-nav \.ws-header-theme \.layui-form-onswitch\{[^}]*border-color:var\(--header-switch-fg\)/.test(
				adminBundle.text
			) &&
			/\.theme-mode-nav \.ws-header-theme \.layui-form-onswitch\{[^}]*background-color:var\(--header-switch-on-bg\)/.test(
				adminBundle.text
			) &&
			/\.theme-mode-nav \.ws-header-theme \.layui-form-onswitch>i\{[^}]*background-color:var\(--header-switch-thumb\)/.test(
				adminBundle.text
			) &&
			/\.theme-mode-nav \.ws-header-theme \.layui-form-onswitch>div\{[^}]*color:var\(--header-switch-fg\)!important/.test(
				adminBundle.text
			) &&
			!/var\(--tsa-selected-text\)|var\(--global-selected-color\)/.test(
				(adminBundle.text.match(
					/\.theme-mode-nav \.ws-header-theme \.layui-form-onswitch\{[^}]*\}/
				) || [''])[0]
			),
		'开态开关仍跟随主色 token 或底色'
	);
	ok(
		'顶栏开关开态轨道不被全局开关底色覆盖',
		/\.theme-mode-nav \.ws-header-theme \.layui-form-onswitch\{[^}]*background-color:var\(--header-switch-on-bg\)!important/.test(
			adminBundle.text
		) &&
			themes.default.vars['--tsa-header-switch-on-bg'] !==
				themes.default.vars['--tsa-indicator-header'],
		'开态轨道仍被全局 .layui-form-onswitch 的 !important 覆盖'
	);
	ok(
		'品牌配色配亮色顶栏时开关改用深色配色，不再白底白字',
		!/255,\s*255,\s*255/.test(themes.brandLight.vars['--tsa-header-switch-fg']) &&
			!/255,\s*255,\s*255/.test(themes.brandLight.vars['--tsa-header-switch-thumb']) &&
			contrastOn(
				themes.brandLight.vars['--tsa-header-switch-fg'],
				themes.brandLight.vars['--tsa-header']
			) >= 3 &&
			contrastOn(
				themes.brandLight.vars['--tsa-header-switch-thumb'],
				themes.brandLight.vars['--tsa-header']
			) >= 3,
		'亮色顶栏上的开关仍是白色配色，几乎不可见'
	);
	ok(
		'顶栏开关在亮色、暗色顶栏上都保持可见',
		contrastOn(
			themes.lightPreset.vars['--tsa-header-switch-thumb'],
			themes.lightPreset.vars['--tsa-header']
		) >= 3 &&
			contrastOn(
				themes.darkPreset.vars['--tsa-header-switch-thumb'],
				themes.darkPreset.vars['--tsa-header']
			) >= 3,
		'开关滑块在顶栏上不可见'
	);
	ok(
		'顶栏右侧图标 hover 背景接入明暗 token',
		/\.layui-layout-right \.layui-nav-item>a:hover[^{]*\{[^}]*background-color:var\(--tsa-header-hover-bg\)/.test(
			adminBundle.text
		) &&
			/\.layui-nav-item\.user>a\.user-entry:hover\{[^}]*background-color:var\(--tsa-header-hover-bg\)/.test(
				adminBundle.text
			),
		'顶栏图标 hover 背景接入明暗 token'
	);
	ok(
		'顶栏左侧图标统一具备圆角 hover 背景且垂直居中',
		/\.layui-layout-left \.layui-nav-item>a[^{]*\{[^}]*border-radius:6px/.test(
			adminBundle.text
		) &&
			/\.layui-layout-left \.layui-nav-item>a[^{]*\{[^}]*vertical-align:middle/.test(
				adminBundle.text
			) &&
			/\.layui-layout-left \.layui-nav-item>a:hover[^{]*\{[^}]*background-color:var\(--tsa-header-hover-bg\)/.test(
				adminBundle.text
			),
		'顶栏左侧图标 hover 背景缺失或未垂直居中'
	);
	ok(
		'消息中心小红点使用显式右上角定位',
		/\.layui-layout-right \.layui-nav-item>a \.layui-badge-dot\{left:auto;right:3px;top:3px;margin:0\}/.test(
			adminBundle.text
		),
		'消息中心小红点未显式定位'
	);
	const iframeEntry = await request(base, '/component/iframe/iframe.js');
	const iframeSource = await readFile(
		resolve(root, 'src', 'component', 'iframe', 'iframe.js'),
		'utf8'
	);
	const iframeBundle = await request(base, '/theme/iframe/css/iframe.bundle.css');
	const lightCss = await request(base, '/theme/iframe/css/light.css');
	const darkCss = await request(base, '/theme/iframe/css/dark.css');
	const iframeCssSource = await readFile(
		resolve(root, 'src', 'theme', 'iframe', 'css', 'iframe.css'),
		'utf8'
	);
	const iframeLightSource = await readFile(
		resolve(root, 'src', 'theme', 'iframe', 'css', 'light.css'),
		'utf8'
	);
	const docsCssSource = await readFile(resolve(root, 'src', 'docs', 'docs.css'), 'utf8');
	const iframePages = await Promise.all(
		['home.html', 'color.html', 'request.html', 'workbench.html'].map((file) =>
			readFile(resolve(root, 'src', 'iframe', file), 'utf8')
		)
	);
	const workbenchPage = iframePages[3];
	ok(
		'工作台页以 Workbench 为核心并包含仪表盘数据',
		/data-component="workbench"/.test(workbenchPage) &&
			/WORKBENCH/.test(workbenchPage) &&
			[
				'今日访问',
				'本周订单',
				'待办任务',
				'系统消息',
				'待办事项',
				'项目进度',
				'快捷入口',
				'最近动态',
				'通知公告',
			].every((label) => workbenchPage.includes(label)) &&
			workbenchPage.includes('data-tab-id="10"') &&
			workbenchPage.includes('data-tab-url="request.html?group=normal-request"') &&
			!/data-tab-url="table\.html"/.test(workbenchPage),
		'工作台页核心数据或快捷入口缺失'
	);
	const galleryScript = await request(base, '/theme/iframe/js/component-gallery.js');
	const galleryLightPage = pageSources.find((item) => /iframe\/light\.html/.test(item.page));
	const galleryDarkPage = pageSources.find((item) => /iframe\/dark\.html/.test(item.page));
	ok(
		'组件演示页按指定模式锁定并复用组件脚本',
		galleryLightPage &&
			galleryDarkPage &&
			galleryScript.status === 200 &&
			/<html[^>]*\bclass="[^"]*\blight\b[^"]*"[^>]*\bdata-theme-mode="light"/.test(
				galleryLightPage.html
			) &&
			/<html[^>]*\bclass="[^"]*\bdark\b[^"]*"[^>]*\bdata-theme-mode="dark"/.test(
				galleryDarkPage.html
			) &&
			/\.\.\/theme\/iframe\/css\/dark\.css/.test(galleryDarkPage.html) &&
			/component-gallery\.js/.test(galleryLightPage.html) &&
			/component-gallery\.js/.test(galleryDarkPage.html) &&
			/data-theme-mode/.test(iframeEntry.text),
		'组件演示页模式锁定、暗色样式或组件脚本缺失'
	);
	ok(
		'组件演示脚本覆盖常用 Layui 组件',
		galleryScript.status === 200 &&
			/layui\.use\(/.test(galleryScript.text) &&
			[
				'table',
				'laypage',
				'layer',
				'laydate',
				'carousel',
				'dropdown',
				'tree',
				'transfer',
			].every((module) => new RegExp('[\'"]' + module + '[\'"]').test(galleryScript.text)) &&
			/gallery-table/.test(galleryScript.text) &&
			/gallery-carousel/.test(galleryScript.text),
		'组件演示脚本模块或渲染调用缺失'
	);
	const themeSource = await readFile(
		resolve(root, 'src', 'component', 'mytsa', 'module', 'theme.js'),
		'utf8'
	);
	ok(
		'主题模块按分组结构展开配色字段',
		/function expandColor\(/.test(themeSource) &&
			/color\.global/.test(themeSource) &&
			/color\.tabs/.test(themeSource) &&
			/side\.bg/.test(themeSource),
		'主题模块缺少分组配置展开逻辑'
	);
	ok(
		'主色统一来自顶层 primary',
		themes.default.vars['--global-selected-color'] === defaultScheme.primary &&
			themes.default.vars['--tsa-side-selected'] === defaultScheme.primary &&
			themes.default.vars['--tsa-header-selected'] === defaultScheme.primary &&
			themes.default.vars['--tsa-logo-selected'] === defaultScheme.primary &&
			themes.default.vars['--tsa-tab-selected'] === defaultScheme.primary,
		'主色未统一来自顶层 primary'
	);
	ok(
		'顶栏开关配色由 header.switch 展开并写入 CSS 变量',
		themes.default.vars['--tsa-header-switch-fg'] === defaultScheme.header.switch.fg &&
			themes.default.vars['--tsa-header-switch-border'] ===
				defaultScheme.header.switch.border &&
			themes.default.vars['--tsa-header-switch-thumb'] ===
				defaultScheme.header.switch.thumb &&
			themes.default.vars['--tsa-header-switch-on-bg'] === defaultScheme.header.switch.onBg,
		'顶栏开关配色未接入 header.switch 或未写入 CSS 变量'
	);
	ok(
		'主题模块同步开关时避免重复渲染',
		/function syncThemeModeSwitch\(checked\)/.test(themeSource) &&
			/var changed = false/.test(themeSource) &&
			/elem\.checked !== !!checked/.test(themeSource) &&
			/if \(changed\)/.test(themeSource) &&
			/form\.render\('checkbox'\)/.test(themeSource),
		'主题模式开关仍会在状态未变化时重建节点'
	);
	ok(
		'主题模块按 theme.colors.data 加载配色方案',
		/function loadList\(/.test(themeSource) &&
			/function loadLayouts\(/.test(themeSource) &&
			/function loadThemeData\(/.test(themeSource) &&
			/loadList\(theme\.colors/.test(themeSource) &&
			/layui\.request/.test(themeSource) &&
			/data-select-color/.test(themeModule.text),
		'主题模块未从配置的数据源加载配色方案'
	);
	ok(
		'主题模块按 theme.skins.data 加载皮肤',
		/loadList\(theme\.skins/.test(themeSource) &&
			/config\.theme\.skins = data\.skins/.test(themeSource),
		'主题模块未从皮肤数据文件加载皮肤'
	);
	ok(
		'layouts.json 四区字段与 colors.json 对齐',
		['side', 'header', 'tabs', 'logo'].every((name) => {
			const colorFields = Object.keys(rawThemeData?.[0]?.[name] || {}).filter(
				(key) => !['light', 'dark', 'switch'].includes(key)
			);
			const layoutFields = Object.keys(layoutData?.[name]?.[0] || {}).filter(
				(key) => !['value', 'label', 'switch'].includes(key)
			);
			return (
				colorFields.length > 0 &&
				colorFields.length === layoutFields.length &&
				colorFields.every((key) => layoutFields.includes(key))
			);
		}),
		'layouts.json 预设字段与 colors.json 四区字段不一致'
	);
	ok(
		'layouts.json 按 side/header/tabs/logo 分组提供预设',
		configData.theme?.layouts?.data?.startsWith('api/layouts.json') &&
			!Array.isArray(layoutData) &&
			['side', 'header', 'tabs', 'logo'].every(
				(name) =>
					Array.isArray(layoutData?.[name]) &&
					layoutData[name].length === 3 &&
					layoutData[name].every(
						(item) =>
							!('target' in item) &&
							item.value &&
							item.label &&
							item.bg &&
							item.text &&
							!('skinBg' in item)
					)
			) &&
			layoutData.side?.find((item) => item.value === 'primary')?.bg === 'tsa-side' &&
			layoutData.header?.find((item) => item.value === 'primary')?.bg === 'tsa-header' &&
			layoutData.logo?.find((item) => item.value === 'primary')?.bg === 'tsa-logo' &&
			layoutData.side?.find((item) => item.value === 'light')?.text ===
				'tsa-side-light-text' &&
			layoutData.side?.find((item) => item.value === 'light')?.menuText ===
				'tsa-side-light-menu-text' &&
			layoutData.side?.find((item) => item.value === 'light')?.hrefText ===
				'tsa-side-light-href-text' &&
			layoutData.side?.find((item) => item.value === 'dark')?.text === 'tsa-side-dark-text' &&
			layoutData.side?.find((item) => item.value === 'dark')?.menuText ===
				'tsa-side-dark-menu-text' &&
			layoutData.side?.find((item) => item.value === 'dark')?.hrefText ===
				'tsa-side-dark-href-text' &&
			layoutData.side?.find((item) => item.value === 'primary')?.menuText ===
				'tsa-side-menu-text' &&
			layoutData.side?.find((item) => item.value === 'primary')?.hrefText ===
				'tsa-side-href-text' &&
			layoutData.header?.find((item) => item.value === 'light')?.text ===
				'tsa-header-light-text' &&
			layoutData.header?.find((item) => item.value === 'light')?.hrefText ===
				'tsa-header-light-href-text' &&
			layoutData.header?.find((item) => item.value === 'dark')?.text ===
				'tsa-header-dark-text' &&
			layoutData.header?.find((item) => item.value === 'dark')?.hrefText ===
				'tsa-header-dark-href-text' &&
			layoutData.header?.find((item) => item.value === 'primary')?.text ===
				'tsa-header-text' &&
			layoutData.header?.find((item) => item.value === 'primary')?.hrefText ===
				'tsa-header-href-text' &&
			layoutData.tabs?.find((item) => item.value === 'light')?.text ===
				'tsa-tabs-light-text' &&
			layoutData.tabs?.find((item) => item.value === 'light')?.checked ===
				'tsa-tabs-light-checked' &&
			layoutData.tabs?.find((item) => item.value === 'dark')?.text === 'tsa-tabs-dark-text' &&
			layoutData.tabs?.find((item) => item.value === 'dark')?.checked ===
				'tsa-tabs-dark-checked' &&
			layoutData.logo?.find((item) => item.value === 'light')?.text ===
				'tsa-logo-light-text' &&
			layoutData.logo?.find((item) => item.value === 'dark')?.text === 'tsa-logo-dark-text' &&
			['side', 'header', 'tabs', 'logo'].every(
				(name) => layoutData[name].find((item) => item.value === 'light')?.bg === '#FAFAFA'
			) &&
			Object.entries({
				side: '#1B2226',
				header: '#283238',
				tabs: '#364248',
				logo: '#0F1316',
			}).every((entry) => {
				const [name, bg] = entry;
				return layoutData[name].find((item) => item.value === 'dark')?.bg === bg;
			}) &&
			/--global-color-white:\s*#FAFAFA\b/i.test(adminLightCss) &&
			/--global-color-bg-1:\s*#17171A\b/i.test(adminLightCss) &&
			/function isLayoutData\(/.test(themeSource) &&
			/LAYOUT_TARGETS\.forEach/.test(themeSource) &&
			/Object\.assign\(\{\}, item, \{ target: target \}\)/.test(themeSource) &&
			/function loadLayouts\(source\)/.test(themeSource) &&
			/var url = source && source\.data/.test(themeSource) &&
			/config\.theme\.layouts = data\.layouts/.test(themeSource) &&
			/function getLayoutPresets\(/.test(themeSource) &&
			/getLayoutPresets\(\)/.test(themeSource) &&
			/LAYOUT_LOGO_KEY = 'theme-layout-logo'/.test(themeSource) &&
			/LAYOUT_TARGETS = \['side', 'header', 'tabs', 'logo'\]/.test(themeSource) &&
			/colorKey = field \|\| 'bg'/.test(themeSource) &&
			layoutData.side?.find((item) => item.value === 'light')?.indicator ===
				'tsa-side-light-indicator' &&
			layoutData.side?.find((item) => item.value === 'dark')?.indicator ===
				'tsa-side-dark-indicator' &&
			layoutData.side?.find((item) => item.value === 'primary')?.indicator ===
				'tsa-side-indicator' &&
			layoutData.header?.find((item) => item.value === 'light')?.switch ===
				'tsa-header-switch-light' &&
			layoutData.header?.find((item) => item.value === 'dark')?.switch ===
				'tsa-header-switch-dark' &&
			layoutData.header?.find((item) => item.value === 'primary')?.switch ===
				'tsa-header-switch' &&
			layoutData.tabs?.find((item) => item.value === 'light')?.indicator ===
				'tsa-tabs-light-indicator' &&
			/var LAYOUT_ROLE_MAP = \{/.test(themeSource) &&
			/'tsa-side-indicator': 'sideIndicator'/.test(themeSource) &&
			/'tsa-header-light-indicator': 'headerLightIndicator'/.test(themeSource) &&
			/'tsa-tabs-dark-indicator': 'tabDarkIndicator'/.test(themeSource) &&
			/function getConfiguredSwitch\(/.test(themeSource) &&
			/function applyConfiguredRoles\(/.test(themeSource) &&
			/sidePreset && sidePreset\.indicator/.test(themeSource) &&
			/headerPreset && headerPreset\.indicator/.test(themeSource) &&
			/tabPreset && tabPreset\.indicator/.test(themeSource) &&
			/preset\.color/.test(themeSource) &&
			/tsa-logo/.test(themeSource),
		'布局预设分组结构或主题模块加载逻辑缺失'
	);
	ok(
		'亮色预设四区文字色由 colors.json 的 light 配置驱动',
		themes.lightPreset.vars['--tsa-side'] === '#FAFAFA' &&
			themes.lightPreset.vars['--tsa-side-text'] === defaultScheme.side.light.text &&
			themes.lightPreset.vars['--tsa-header-text'] === defaultScheme.header.light.text &&
			themes.lightPreset.vars['--tsa-logo-text'] === defaultScheme.logo.light.text &&
			themes.lightPreset.vars['--tsa-tab-text'] === defaultScheme.tabs.light.text &&
			themes.lightPreset.vars['--tsa-tab-checked'] === defaultScheme.tabs.light.checked &&
			themes.lightPreset.vars['--tsa-indicator-side'] ===
				defaultScheme.side.light.indicator &&
			themes.lightPreset.vars['--tsa-indicator-header'] ===
				defaultScheme.header.light.indicator &&
			themes.lightPreset.vars['--tsa-indicator-tabs'] === defaultScheme.tabs.light.indicator,
		'亮色预设四区文字与指示色未接入 colors.json 的 light 配置'
	);
	ok(
		'亮色侧栏预设的文字与底色保持可读',
		contrastOn(
			themes.lightPreset.vars['--tsa-side-text'],
			themes.lightPreset.vars['--tsa-side']
		) >= 4.5 &&
			contrastOn(
				themes.lightPreset.vars['--tsa-header-text'],
				themes.lightPreset.vars['--tsa-header']
			) >= 4.5,
		'亮色预设的文字与底色对比度不足'
	);
	ok(
		'暗色布局预设四区文字色取方案 dark 配置',
		themes.darkPreset.vars['--tsa-side-text'] === defaultScheme.side.dark.text &&
			themes.darkPreset.vars['--tsa-header-text'] === defaultScheme.header.dark.text &&
			themes.darkPreset.vars['--tsa-logo-text'] === defaultScheme.logo.dark.text &&
			themes.darkPreset.vars['--tsa-tab-text'] === defaultScheme.tabs.dark.text,
		'暗色布局预设文字色未接入 colors.json 的 dark 配置'
	);
	ok(
		'暗色预设的文字与底色保持可读',
		contrastOn(
			themes.darkPreset.vars['--tsa-side-text'],
			themes.darkPreset.vars['--tsa-side']
		) >= 4.5 &&
			contrastOn(
				themes.darkPreset.vars['--tsa-header-text'],
				themes.darkPreset.vars['--tsa-header']
			) >= 4.5 &&
			contrastOn(
				themes.darkPreset.vars['--tsa-tab-text'],
				themes.darkPreset.vars['--tsa-tab']
			) >= 3,
		'暗色预设的文字与底色对比度不足'
	);
	ok(
		'暗色顶栏开关配色取 header.switch.dark 配置',
		themes.darkPreset.vars['--tsa-header-switch-fg'] === defaultScheme.header.switch.dark.fg &&
			themes.darkPreset.vars['--tsa-header-switch-thumb'] ===
				defaultScheme.header.switch.dark.thumb &&
			themes.darkPreset.vars['--tsa-header-switch-border'] ===
				defaultScheme.header.switch.dark.border,
		'暗色顶栏开关未取 header.switch.dark 配置'
	);
	ok(
		'主色标签栏预设取配色方案 tabs 配置',
		themes.default.vars['--tsa-tab'] === defaultScheme.tabs.bg &&
			themes.default.vars['--tsa-tab-text'] === defaultScheme.tabs.text &&
			themes.default.vars['--tsa-tab-checked'] === defaultScheme.tabs.checked &&
			themes.default.vars['--tsa-indicator-tabs'] === defaultScheme.tabs.indicator,
		'主色标签栏预设仍在写死全局主色或改写 tabs 配置'
	);
	ok(
		'标签栏默认预设随主题模式切换',
		themes.darkMode.vars['--tsa-tab'] === '#364248' &&
			themes.default.vars['--tsa-tab'] === defaultScheme.tabs.bg,
		'暗黑模式或浅色模式下的标签栏默认预设未同步'
	);
	// 切换配色方案后，四个区域的显式预设与背景皮肤都应被清除
	const switchRuntime = await runTheme({
		presets: { side: 'dark', header: 'dark', logo: 'dark', tabs: 'dark' },
		extra: { 'skin-background': '0' },
	});
	switchRuntime.fire('click', '[data-select-color]', { 'data-select-color': '1' });
	const switchFields = JSON.parse(switchRuntime.storage[`${themeScope}mytsa-theme`] || '{}');
	ok(
		'切换配色方案时 LOGO 预设同步为跟随方案',
		!switchFields['theme-layout-logo'] &&
			!switchFields['theme-layout-side'] &&
			!switchFields['theme-layout-header'] &&
			!switchFields['theme-layout-tabs'] &&
			switchFields['theme-color'] === '1',
		'切换配色未清除各区域的显式预设或未切换配色方案'
	);
	ok(
		'切换配色方案时背景皮肤还原为无背景',
		!switchFields['skin-background'] && switchRuntime.vars['--skin-image'] === 'none',
		'切换配色未将背景皮肤还原为无背景'
	);

	// 界面布局四区自定义色值：取色器修改后优先级、明暗角色分流与配色切换保留
	const customRuntime = await runTheme({
		presets: { side: 'dark', header: 'dark', logo: 'dark', tabs: 'dark' },
	});
	customRuntime.fire('click', '.setting');
	const customPickers = customRuntime.pickers.filter(
		(item) => item.elem && item.elem.__attrs && item.elem.__attrs['data-layout-color-target']
	);
	const pickerOf = (target) =>
		customPickers.find((item) => item.elem.__attrs['data-layout-color-target'] === target);
	ok(
		'四区取色器初始值按暗色层次预填',
		['side:#1B2226', 'header:#283238', 'tabs:#364248', 'logo:#0F1316'].every((item) => {
			const [target, color] = item.split(':');
			const picker = pickerOf(target);
			return picker && String(picker.color).toUpperCase() === color;
		}),
		'四区取色器初始值未按暗色层次预填'
	);
	ok(
		'界面布局提供侧栏/顶栏/标签栏/LOGO 四个自定义色值控件',
		customPickers.length === 4 &&
			['side', 'header', 'tabs', 'logo'].every((target) => Boolean(pickerOf(target))) &&
			/layout-color-list/.test(themeSource) &&
			/LAYOUT_COLOR_KEYS/.test(themeSource) &&
			/renderLayoutColorPickers/.test(themeSource) &&
			/\.layout-color-row/.test(adminBundle.text),
		'四区自定义色值控件未全部渲染'
	);
	pickerOf('side').done('#123456');
	const customFields = JSON.parse(customRuntime.storage[`${themeScope}mytsa-theme`] || '{}');
	ok(
		'自定义侧栏色值写入存储并覆盖默认底色，文字与指示色按暗色分组取色',
		customFields['theme-layout-color-side'] === '#123456' &&
			customRuntime.liveVars['--tsa-side'] === '#123456' &&
			customRuntime.liveVars['--tsa-side-text'] === defaultScheme.side.dark.text &&
			customRuntime.liveVars['--tsa-side-menu-text'] === defaultScheme.side.dark.menuText &&
			customRuntime.liveVars['--tsa-indicator-side'] === defaultScheme.side.dark.indicator,
		'自定义侧栏色未生效或暗色文字/指示色分流错误'
	);
	pickerOf('header').done('#F8FAFC');
	ok(
		'自定义亮色顶栏按 light 分组取文字、指示色与开关配色',
		customRuntime.liveVars['--tsa-header'] === '#F8FAFC' &&
			customRuntime.liveVars['--tsa-header-text'] === defaultScheme.header.light.text &&
			customRuntime.liveVars['--tsa-indicator-header'] ===
				defaultScheme.header.light.indicator &&
			customRuntime.liveVars['--tsa-header-switch-thumb'] ===
				defaultScheme.header.switch.light.thumb,
		'自定义亮色顶栏角色分流错误'
	);
	pickerOf('tabs').done('#1F2933');
	ok(
		'自定义暗色标签栏同步文字、指示色与内容区底色',
		customRuntime.liveVars['--tsa-tab'] === '#1F2933' &&
			customRuntime.liveVars['--tsa-tab-text'] === defaultScheme.tabs.dark.text &&
			customRuntime.liveVars['--tsa-tab-checked'] === defaultScheme.tabs.dark.checked &&
			customRuntime.liveVars['--tsa-indicator-tabs'] === defaultScheme.tabs.dark.indicator &&
			customRuntime.liveVars['--tsa-card-bg'] === '#1F2933',
		'自定义暗色标签栏角色或内容区底色未同步'
	);
	pickerOf('logo').done('#FFFFFF');
	ok(
		'自定义亮色 LOGO 取 light 分组文字色',
		customRuntime.liveVars['--tsa-logo'] === '#FFFFFF' &&
			customRuntime.liveVars['--tsa-logo-text'] === defaultScheme.logo.light.text,
		'自定义 LOGO 文字色未按明暗分流'
	);
	const customSwitchRuntime = await runTheme({
		extra: {
			'theme-layout-color-side': '#123456',
			'theme-layout-color-header': '#F8FAFC',
			'theme-layout-color-tabs': '#1F2933',
			'theme-layout-color-logo': '#FFFFFF',
		},
	});
	customSwitchRuntime.fire('click', '[data-select-color]', { 'data-select-color': '2' });
	const customSwitchFields = JSON.parse(
		customSwitchRuntime.storage[`${themeScope}mytsa-theme`] || '{}'
	);
	ok(
		'切换配色方案时四区自定义色值独立保留',
		customSwitchFields['theme-layout-color-side'] === '#123456' &&
			customSwitchFields['theme-layout-color-header'] === '#F8FAFC' &&
			customSwitchFields['theme-layout-color-tabs'] === '#1F2933' &&
			customSwitchFields['theme-layout-color-logo'] === '#FFFFFF' &&
			customSwitchRuntime.liveVars['--tsa-side'] === '#123456' &&
			customSwitchRuntime.liveVars['--tsa-side-text'] === redScheme.side.dark.text,
		'切换配色误清四区自定义色值或未刷新明暗角色分组'
	);
	ok(
		'主题模块支持皮肤六区独立透明度',
		/function getSkinOpacity\(/.test(themeSource) &&
			/SKIN_ALL_OPACITY_AREAS/.test(themeSource) &&
			/SKIN_AREA_OPACITIES/.test(themeSource) &&
			/skin && skin\.opacity && skin\.opacity\[name\]/.test(themeSource),
		'主题模块未按六区读取皮肤透明度'
	);
	ok(
		'标签滚动容器四边无边框',
		/\.mytsa-tabs>\.layui-tabs-scroll\{[^}]*border:0/.test(mytsaBundle.text),
		'标签滚动容器仍保留边框'
	);
	ok(
		'content-header 顶部边框已启用',
		/\.mytsa-tabs \.layui-tabs-header\{[^}]*border-top:1px solid var\(--tsa-tab-border\)/.test(
			mytsaBundle.text
		),
		'content-header 顶部边框未启用'
	);
	ok(
		'标签栏边框在明暗模式下均与底色融合',
		/--tsa-tab-border:\s*rgba\(0,\s*0,\s*0,\s*0\.05\)/.test(adminBundle.text) &&
			/'--tsa-tab-border',\s*isLightColor\(tab\)\s*\?\s*'rgba\(0, 0, 0, 0\.05\)'\s*:\s*'rgba\(255, 255, 255, 0\.06\)'/.test(
				themeSource
			),
		'标签栏边框透明度未降低'
	);
	ok(
		'iframe.js 使用完整路径注册模块且不覆盖全局 base',
		iframeEntry.status === 200 &&
			!/\bbase\s*:/.test(iframeEntry.text) &&
			/\{\/\}/.test(iframeEntry.text) &&
			/module\/watermark/.test(iframeEntry.text),
		'iframe.js 仍在设置全局 base 或模块路径不完整'
	);
	ok(
		'iframe.js 默认不绘制水印，仅在存在 .watermark 时执行',
		iframeEntry.status === 200 &&
			/querySelector\(["']\.watermark["']\)/.test(iframeEntry.text) &&
			/watermark\.render\(\)/.test(iframeEntry.text),
		'水印未按 .watermark 容器存在性条件执行'
	);
	ok(
		'主题模式按 mode 拆分且 iframe 不接收主题同步',
		iframeEntry.status === 200 &&
			configData.theme.modes.every((mode) => ['light', 'dark'].includes(mode.mode)) &&
			configData.theme.modes.some((mode) => mode.mode === 'dark') &&
			!/theme-iframe-vars/.test(iframeEntry.text) &&
			!/mytsa-theme/.test(iframeEntry.text) &&
			!/addEventListener\(['"]message['"]/.test(iframeEntry.text) &&
			!/postMessage/.test(themeSource) &&
			!/syncToIframe/.test(themeSource) &&
			/watermark/.test(iframeEntry.text),
		`HTTP ${iframeEntry.status}`
	);
	ok(
		'iframe 不注入主题样式节点或动态暗色样式',
		iframeEntry.status === 200 &&
			!/mytsa-theme-vars/.test(iframeEntry.text) &&
			!/createElement\(['"]style['"]\)/.test(iframeEntry.text) &&
			!/createElement\(['"]link['"]\)/.test(iframeEntry.text) &&
			!/dark\.css/.test(iframeEntry.text) &&
			!/document\.documentElement\.style\.setProperty\(['"](?!--skin-alpha['"])/.test(
				iframeSource
			),
		'iframe 仍写入主题变量或动态加载暗色样式'
	);
	ok(
		'内容组件透明度经会话键共享为 --skin-alpha 且只作用于组件底色',
		/IFRAME_SKIN_OPACITY_KEY/.test(themeModule.raw) &&
			/getSkinOpacity\(skin, 'iframe', fallbackOpacity\)/.test(themeModule.raw) &&
			/var iframeAlpha = skin \? 1 - iframeOpacity \/ 100 : 1/.test(themeModule.raw) &&
			/style\.setProperty\('--skin-alpha', String\(iframeAlpha\)\)/.test(themeModule.raw) &&
			/layui\.sessionData\(SKIN_ALPHA_TABLE, \{/.test(themeModule.raw) &&
			!/refreshEmbeddedFrames|contentWindow\.location\.reload/.test(themeModule.raw) &&
			/layui\.sessionData\(['"]mytsa-skin['"]\)/.test(iframeEntry.text) &&
			/window\.addEventListener\(['"]storage['"]/.test(iframeEntry.text) &&
			/document\.documentElement\.style\.setProperty\(['"]--skin-alpha['"], String\(value\)\)/.test(
				iframeSource
			) &&
			/document\.documentElement\.style\.removeProperty\(['"]--skin-alpha['"]\)/.test(
				iframeSource
			) &&
			/color-mix\(\s*in srgb\s*,\s*var\(--iframe-card-bg,\s*#fff(?:fff)?\)\s*calc\(var\(--skin-alpha,\s*1\)\s*\*\s*100%\)\s*,\s*transparent\s*\)/.test(
				iframeBundle.text
			) &&
			!/\.mytsa-tabs-body iframe\s*\{\s*opacity/.test(adminBundle.raw) &&
			!/postMessage/.test(themeModule.raw),
		'内容组件透明度未生效、影响了文字或恢复了 iframe 主题同步'
	);
	ok(
		'iframe 暗黑示例页由静态 dark.css 驱动',
		darkCss.status === 200 &&
			/:root\.dark/.test(darkCss.text) &&
			/--lay-color-bg-1/.test(darkCss.text) &&
			/--lay-color-text-1:\s*rgba\(255,\s*255,\s*255,\s*(?:0)?\.?8\)/.test(darkCss.text) &&
			/--lay-color-primary/.test(darkCss.text) &&
			/\.dark\s+\.layui-card/.test(darkCss.text) &&
			/\.dark\s+\.layui-colla-title/.test(darkCss.text) &&
			/classList\.add\(['"]light['"]\)/.test(iframeEntry.text) &&
			!/classList\.remove\(['"]dark['"]\)/.test(iframeEntry.text),
		`CSS HTTP ${darkCss.status} / JS HTTP ${iframeEntry.status}`
	);
	ok(
		'iframe 页面样式按 light/dark 拆分并合并浅色样式',
		lightCss.status === 200 &&
			iframeBundle.status === 200 &&
			/--iframe-scrollbar-thumb/.test(lightCss.text) &&
			/--iframe-muted-text/.test(lightCss.text) &&
			/html\.light/.test(lightCss.text) &&
			!/html\.dark/.test(iframeLightSource) &&
			/--iframe-muted-text/.test(iframeBundle.text) &&
			/html\.light/.test(iframeBundle.text) &&
			/--iframe-muted-text/.test(darkCss.text) &&
			/html\.dark/.test(darkCss.text) &&
			!/html\.dark|html\.light/.test(iframeCssSource) &&
			iframePages.every(
				(html) =>
					/<html[^>]*\bclass="[^"]*\blight\b[^"]*"/.test(html) &&
					/\.\.\/theme\/iframe\/css\/light\.css/.test(html)
			) &&
			/classList\.add\(['"]light['"]\)/.test(iframeEntry.text) &&
			!/classList\.remove\(['"]light['"]\)/.test(iframeEntry.text),
		`浅色 CSS HTTP ${lightCss.status} / bundle HTTP ${iframeBundle.status} / 暗色 CSS HTTP ${darkCss.status}`
	);
	ok(
		'iframe 底色与文字不跟随配色方案（各方案一致）',
		/--iframe-body-bg/.test(lightCss.text) &&
			/--iframe-text/.test(lightCss.text) &&
			/--iframe-body-bg/.test(darkCss.text) &&
			/--iframe-text/.test(darkCss.text) &&
			/--iframe-body-bg/.test(iframeBundle.text) &&
			/--iframe-card-bg/.test(iframeBundle.text) &&
			!/--tsa-body-bg/.test(iframeBundle.text) &&
			!/--tsa-text/.test(iframeBundle.text) &&
			!/syncToIframe|collectIframeVars|IFRAME_ACCENT_VARS|IFRAME_LIGHT_VARS/.test(
				themeSource
			) &&
			!/legacySurfaceVars|theme-iframe-vars/.test(iframeSource),
		'iframe 仍在消费配色方案底色/文字或旧同步逻辑'
	);
	ok(
		'配色方案与明暗切换均不向 iframe/docs 注入 CSS',
		/--iframe-primary:\s*#24262f/i.test(iframeLightSource) &&
			/--iframe-success:\s*#24262f/i.test(iframeLightSource) &&
			/--docs-primary:\s*var\(--iframe-primary,\s*#24262f\)/i.test(docsCssSource) &&
			!/--global-selected-color|--tsa-indicator/.test(iframeLightSource) &&
			!/--global-selected-color|--tsa-indicator/.test(docsCssSource) &&
			!/syncToIframe|postMessage/.test(themeSource) &&
			!/writeTheme\(['"]theme-iframe-vars/.test(themeSource) &&
			/--lay-color-primary:\s*var\(--global-selected-color,\s*#24262F\)/i.test(
				iframeBundle.text
			) &&
			/\.layui-btn\s*\{[^}]*--global-selected-color/.test(iframeBundle.text) &&
			/\.layui-progress-bar\s*\{[^}]*--global-selected-color/.test(iframeBundle.text) &&
			/--lay-color-primary:\s*var\(--global-selected-color,\s*#24262F\)/i.test(darkCss.text),
		'配色方案或明暗切换仍向 iframe/docs 注入 CSS'
	);
	ok(
		'暗黑模式只作用于标签栏，iframe 不做同步适配',
		!configData.theme?.dark &&
			!/theme\.dark|getDarkPalette|DARK_SURFACE_FALLBACK|root\.classList\.toggle\(['"]dark['"]/.test(
				themeSource
			) &&
			/root\.classList\.remove\(['"]dark['"]\)/.test(themeSource) &&
			/isDarkTsa\(\) \? DARK_LAYOUT_COLOR : current\.tab \|\| LIGHT_LAYOUT_COLOR/.test(
				themeSource
			) &&
			!/syncToIframe|postMessage|loadDarkStyles\(\)/.test(themeSource + iframeSource) &&
			/:root\.dark/.test(darkCss.text) &&
			!/html\.dark/.test(adminBundle.text),
		'标签栏未随暗黑模式切换或 iframe 仍在做同步适配'
	);
	ok(
		'四区文字色由配色方案 token 驱动',
		styleOf(
			adminRules,
			'.mytsa-admin .layui-side .layui-nav-tree .layui-nav-item a',
			'color',
			themes.default.vars
		) === themes.default.vars['--tsa-side-menu-text'] &&
			styleOf(adminRules, '.mytsa-admin .layui-logo .title', 'color', themes.default.vars) ===
				themes.default.vars['--tsa-logo-text'] &&
			styleOf(
				adminRules,
				'.mytsa-admin .layui-header .layui-nav .layui-nav-item>a',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-header-href-text'] &&
			styleOf(
				mytsaRules,
				'.mytsa-tabs .layui-tabs-header li',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-tab-text'] &&
			styleOf(
				mytsaRules,
				'.mytsa-tabs .layui-tabs-header .layui-this .title',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-tab-checked'],
		'侧栏、LOGO、顶栏或标签栏文字未接入配色 token'
	);
	ok(
		'展开态 LOGO 图片与标题同时显示',
		/\.mytsa-admin \.layui-logo \.logo\{[^}]*display:inline-block/.test(adminBundle.text) &&
			/\.mytsa-mini \.layui-side \.layui-logo \.title\{[^}]*display:none/.test(
				adminBundle.text
			),
		'LOGO 图片在展开态仍隐藏或收缩态标题未隐藏'
	);
	ok(
		'四区取色来自各自分组配置',
		themes.default.vars['--tsa-side'] === defaultScheme.side.bg &&
			themes.default.vars['--tsa-header'] === defaultScheme.header.bg &&
			themes.default.vars['--tsa-logo'] === defaultScheme.logo.bg &&
			themes.default.vars['--tsa-tab'] === defaultScheme.tabs.bg &&
			themes.default.vars['--tsa-side-text'] === defaultScheme.side.text &&
			themes.default.vars['--tsa-header-text'] === defaultScheme.header.text &&
			themes.default.vars['--tsa-logo-text'] === defaultScheme.logo.text,
		'侧栏、顶栏、LOGO 或标签栏仍在从 global 取色'
	);
	ok(
		'标签栏底色与文字色取配色方案 tabs 配置，选中态取 tabs.checked 或同色相更强色阶',
		themes.default.vars['--tsa-tab-checked'].startsWith(
			defaultScheme.tabs.checked.split(',').slice(0, 3).join(',')
		) &&
			(themes.red.vars['--tsa-tab-checked'].startsWith(
				redScheme.tabs.checked.split(',').slice(0, 3).join(',')
			) ||
				TSA_SHADE_FIELDS.map((field) => redScheme[field]).includes(
					themes.red.vars['--tsa-tab-checked']
				)) &&
			themes.default.vars['--tsa-tab-checked'] !== themes.red.vars['--tsa-tab-checked'] &&
			contrastOn(themes.default.vars['--tsa-tab-checked'], themes.default.vars['--tsa-tab']) >
				contrastOn(themes.default.vars['--tsa-tab-text'], themes.default.vars['--tsa-tab']),
		'标签栏底色、文字色或选中态仍未取配色方案 tabs 配置'
	);
	const hljsLib = await request(base, '/theme/plugin/highlight/highlight.min.js');
	const hljsLight = await request(base, '/theme/plugin/highlight/styles/github.min.css');
	const hljsDark = await request(base, '/theme/plugin/highlight/styles/github-dark.scoped.css');
	const componentDemo = await request(base, '/theme/iframe/js/component-demo.js');
	ok(
		'代码高亮资源存在且由 component-demo.js 按需引入',
		hljsLib.status === 200 &&
			/hljs/.test(hljsLib.text) &&
			hljsLight.status === 200 &&
			/\.hljs\{/.test(hljsLight.text) &&
			hljsDark.status === 200 &&
			/html\.dark \.hljs\{/.test(hljsDark.text) &&
			/html\.dark \.hljs-keyword/.test(hljsDark.text) &&
			componentDemo.status === 200 &&
			/plugin\/highlight/.test(componentDemo.text) &&
			/highlight\.min\.js/.test(componentDemo.text) &&
			/codeRender/.test(componentDemo.text) &&
			/highlighter:\s*['"]hljs['"]/.test(componentDemo.text) &&
			/highlightAuto/.test(componentDemo.text),
		`JS HTTP ${hljsLib.status} / CSS HTTP ${hljsLight.status}/${hljsDark.status} / demo HTTP ${componentDemo.status}`
	);
	ok(
		'设置面板已删除主题模式与自定义配色分组',
		/palette-swatch/.test(adminBundle.text) &&
			/grid-template-columns:repeat\(3/.test(adminBundle.text) &&
			/data-select-color/.test(themeModule.text) &&
			!/function buildModeHtml\(/.test(themeSource) &&
			!/<div class="color-title">主题模式<\/div>/.test(themeSource) &&
			!/id="ID-header-theme-mode"/.test(themeSource) &&
			!/var modeHtml\s*=/.test(themeSource) &&
			!/自定义配色|自定义取色器/.test(themeSource) &&
			!/theme-custom-|palette-custom|buildCustomHtml/.test(themeSource) &&
			/var resetHtml = buildResetHtml\(\);/.test(themeSource) &&
			/content:\s*headerHtml\s*\+\s*paletteHtml\s*\+\s*layoutHtml\s*\+\s*skinHtml\s*\+\s*resetHtml/.test(
				themeSource
			)
	);
	ok(
		'右侧面板顶部包含主题风格设置标题取配色方案主色、关闭按钮取指示色',
		/function buildPanelHeaderHtml\(\)/.test(themeSource) &&
			/主题风格设置/.test(themeModule.text) &&
			/theme-panel-close/.test(themeModule.text) &&
			/layui-icon-close/.test(themeModule.text) &&
			/var headerHtml = buildPanelHeaderHtml\(\);/.test(themeSource) &&
			/layero\.find\(['"]\.theme-panel-close['"]\)\.on\(['"]click['"],\s*closePanel\)/.test(
				themeSource
			) &&
			/\.theme-panel-header\{[^}]*position:sticky/.test(mytsaBundle.text) &&
			/\.theme-panel-close\{[^}]*font-size:18px/.test(mytsaBundle.text) &&
			styleOf(
				mytsaRules,
				'.layui-layer.layer-anim-right .theme-panel-title',
				'color',
				themes.default.vars
			) === themes.default.vars['--global-selected-color'] &&
			styleOf(
				mytsaRules,
				'.layui-layer.layer-anim-right .theme-panel-close',
				'color',
				themes.default.vars
			) === themes.default.vars['--tsa-indicator-panel'],
		'右侧面板标题取配色方案主色、关闭图标取面板指示色或关闭事件缺失'
	);
	ok(
		'面板关闭按钮 hover 使用指示色淡底与放大反馈',
		styleOf(
			mytsaRules,
			'.layui-layer.layer-anim-right .theme-panel-close:hover',
			'transform',
			themes.default.vars
		) === 'scale(1.1)' &&
			String(
				styleOf(
					mytsaRules,
					'.layui-layer.layer-anim-right .theme-panel-close:hover',
					'background-color',
					themes.default.vars
				)
			).replace(/\s+/g, '') ===
				`color-mix(in srgb,${themes.default.vars['--tsa-indicator-panel']}12%,transparent)`.replace(
					/\s+/g,
					''
				),
		'面板关闭按钮 hover 背景、图标色或放大反馈缺失'
	);
	ok(
		'界面布局只保留四区自定义色值，已移除预设色块',
		/var LAYOUT_SIDE_KEY = 'theme-layout-side'/.test(themeSource) &&
			/var LAYOUT_HEADER_KEY = 'theme-layout-header'/.test(themeSource) &&
			/var LAYOUT_TABS_KEY = 'theme-layout-tabs'/.test(themeSource) &&
			/var LAYOUT_LOGO_KEY = 'theme-layout-logo'/.test(themeSource) &&
			/var TSA_LAYOUT_VALUE = 'tsa'/.test(themeSource) &&
			/value === 'primary' \|\| value === TSA_LAYOUT_VALUE/.test(themeSource) &&
			/target === 'tabs' && \(!value \|\| value === TSA_LAYOUT_VALUE\)/.test(themeSource) &&
			/function buildLayoutHtml\(\)/.test(themeSource) &&
			/<div class="color-title">界面布局<\/div>/.test(themeSource) &&
			/buildLayoutColorRows\(\)/.test(themeSource) &&
			/function updateLayoutColorInfo\(target, value\)/.test(themeSource) &&
			/function syncLayoutColorLabels\(colors\)/.test(themeSource) &&
			/"\] \.layui-colorpicker-trigger-i'\s*\)\.css\('color', color\)/.test(themeSource) &&
			/<div class="layout-color-info" data-layout-color-swatch="/.test(themeSource) &&
			/<span class="layout-color-label" data-layout-color-label="/.test(themeSource) &&
			!/class="layout-color-swatch"/.test(themeSource) &&
			/<div class="layout-color-control">/.test(themeSource) &&
			/change: function \(value\) \{\s*updateLayoutColorInfo\(target, value\)/.test(
				themeSource
			) &&
			/var layoutHtml = buildLayoutHtml\(\);/.test(themeSource) &&
			/LAYOUT_COLOR_LABELS = \{/.test(themeSource) &&
			/侧栏色[\s\S]*顶栏色[\s\S]*标签栏色[\s\S]*LOGO 色/.test(themeSource) &&
			!/layout-preset-list/.test(themeSource) &&
			!/layout-swatch/.test(themeSource) &&
			!/data-layout-target/.test(themeSource) &&
			!/data-layout-value/.test(themeSource) &&
			!/layout-color-value/.test(themeSource) &&
			!/layout-color-value/.test(adminBundle.text) &&
			!/syncLayoutPresets/.test(themeSource) &&
			!/applyDarkSwatchVars/.test(themeSource) &&
			!/layout-preset-list/.test(themeModule.text) &&
			!/layout-preset-list/.test(adminBundle.text) &&
			!/layout-swatch/.test(mytsaBundle.text) &&
			/removeTheme\(LAYOUT_SIDE_KEY\)/.test(themeSource) &&
			/removeTheme\(LAYOUT_HEADER_KEY\)/.test(themeSource) &&
			/removeTheme\(LAYOUT_TABS_KEY\)/.test(themeSource) &&
			/removeTheme\(LAYOUT_LOGO_KEY\)/.test(themeSource) &&
			/\.layout-color-row\{[^}]*justify-content:space-between/.test(adminBundle.text) &&
			!/\.layout-color-row\{[^}]*border:/.test(adminBundle.text) &&
			/\.layout-color-info\{[^}]*flex:1[^}]*height:38px[^}]*box-shadow:inset 0 0 0 6px var\(--tsa-side-border\),inset 0 0 0 5px #fff/.test(
				adminBundle.text
			) &&
			!/\.layout-color-label\{[^}]*mix-blend-mode/.test(adminBundle.text) &&
			!/\.layout-colorpicker-trigger-i\{[^}]*mix-blend-mode/.test(mytsaBundle.text) &&
			!/\.layout-color-swatch/.test(adminBundle.text) &&
			/--tsa-side-text/.test(adminBundle.text) &&
			/--tsa-header-text/.test(adminBundle.text) &&
			/--tsa-tab-text/.test(adminBundle.text) &&
			/--tsa-logo-text/.test(adminBundle.text) &&
			/\.layout-color-control\{[^}]*justify-content:flex-end[^}]*background-color:#fff/.test(
				adminBundle.text
			) &&
			/\.layout-color-picker/.test(adminBundle.text),
		'界面布局仍保留预设色块或色值文字，或四区左右布局与色块预览缺失'
	);
	ok(
		'皮肤色块复用配色方案尺寸且无阴影，选中描边不外扩、皮肤图片不越界',
		/<span class="skin-thumb skin-empty">无背景<\/span>/.test(themeModule.text) &&
			/\.layui-layer\.layer-anim-right \.skin-content \.skin-list\{[^}]*grid-template-columns:repeat\(3,1fr\)[^}]*gap:10px/.test(
				mytsaBundle.text
			) &&
			/\.layui-layer\.layer-anim-right \.layout-preset-content\{padding:10px 12px 4px 16px\}/.test(
				mytsaBundle.text
			) &&
			/\.palette-content li\{[^}]*height:48px[^}]*background-color:transparent[^}]*border-radius:4px/.test(
				adminBundle.text
			) &&
			!/\.palette-content li\{[^}]*padding:/.test(adminBundle.text) &&
			/\.tsa-content li\.layui-this:after,\.tsa-content li:hover:after\{top:0;left:0;width:100%;height:100%;[^}]*border:1px solid var\(--global-selected-color\)[^}]*border-radius:4px/.test(
				adminBundle.text
			) &&
			!/\.tsa-content li:after\{[^}]*left:-2px/.test(adminBundle.text) &&
			/\.tsa-content li:hover:after\{border-color:color-mix\(in srgb,var\(--global-selected-color\) 35%,transparent\)\}/.test(
				adminBundle.text
			) &&
			/\.tsa-content li\.layui-this \.palette-swatch:after[^}]*content:['"]✓['"][^}]*color:var\(--global-accent-color\)/.test(
				adminBundle.text
			) &&
			!/\.tsa-content li\.layui-this \.palette-swatch:after\{[^}]*background-color:/.test(
				adminBundle.text
			) &&
			/\.layui-layer\.layer-anim-right \.skin-content \.skin-thumb\{[^}]*position:relative[^}]*width:100%[^}]*height:100%[^}]*border-radius:3px/.test(
				mytsaBundle.text
			) &&
			!/\.palette-swatch\{[^}]*box-shadow:/.test(adminBundle.text) &&
			!/\.layui-layer\.layer-anim-right \.skin-content \.skin-thumb\{[^}]*box-shadow:/.test(
				mytsaBundle.text
			) &&
			/\.layui-layer\.layer-anim-right \.skin-content \.skin-list li\{[^}]*box-sizing:content-box[^}]*height:48px[^}]*border:0/.test(
				mytsaBundle.text
			) &&
			!/\.layui-layer\.layer-anim-right \.skin-content \.skin-list li\{[^}]*padding:/.test(
				mytsaBundle.text
			) &&
			!/\.layui-layer\.layer-anim-right \.skin-content \.skin-thumb:after\{/.test(
				mytsaBundle.text
			) &&
			!/\.skin-content \.skin-list li:hover \.skin-thumb:after\{/.test(mytsaBundle.text) &&
			/\.layui-layer\.layer-anim-right \.skin-content \.skin-list li\{[^}]*overflow:hidden/.test(
				mytsaBundle.text
			) &&
			/\.layui-layer\.layer-anim-right \.skin-content \.skin-thumb\{[^}]*box-sizing:border-box[^}]*border:1px solid var\(--tsa-side-border\)[^}]*background-clip:padding-box[^}]*background-size:cover[^}]*background-position:center[^}]*overflow:hidden/.test(
				mytsaBundle.text
			) &&
			/\.skin-content \.skin-list li\.layui-this \.skin-thumb\{border-color:var\(--global-accent-color\)\}/.test(
				mytsaBundle.text
			) &&
			!/\.skin-content \.skin-list li\.layui-this \.skin-thumb\{[^}]*outline:/.test(
				mytsaBundle.text
			) &&
			/\.skin-content \.skin-list li\.layui-this \.skin-thumb:after\{[^}]*content:['"]✓['"][^}]*position:absolute[^}]*z-index:20[^}]*top:0[^}]*right:0[^}]*box-sizing:border-box[^}]*width:18px[^}]*height:18px[^}]*color:var\(--global-accent-color\)/.test(
				mytsaBundle.text
			) &&
			!/\.skin-content \.skin-list li\.layui-this \.skin-thumb:after\{[^}]*background-color:/.test(
				mytsaBundle.text
			),
		'皮肤色块未复用配色方案尺寸，色块阴影、选中描边外扩、皮肤图片越界不符合预期'
	);
	ok(
		'配色方案已移除随机入口且色块显示色名',
		!/data-random-color/.test(themeModule.text) &&
			!/palette-random/.test(themeModule.text) &&
			!/buildRandomPalette/.test(themeColorModule.text) &&
			/data-select-color/.test(themeModule.text) &&
			/palette-swatch[^>]*style="background: [^;]+; color: [^;]+;"/.test(themeModule.text) &&
			/\.palette-swatch\{[^}]*display:flex/.test(adminBundle.text) &&
			Array.isArray(themeData) &&
			themeData.length === 6 &&
			['深', '红', '橙', '绿', '蓝', '紫'].every(
				(label, index) => themeData[index].label === label
			) &&
			['#263238', '#E53935', '#FB8C00', '#43A047', '#1E88E5', '#8E24AA'].every(
				(primary, index) => String(themeData[index].primary).toUpperCase() === primary
			) &&
			themeData.every(
				(color) =>
					color.label &&
					color.primary &&
					color.body &&
					Array.isArray(color.shadeVars) &&
					color.shadeVars.length === 10
			) &&
			rawThemeData.every(
				(color) =>
					!('name' in color) &&
					!('title' in color) &&
					!('defaultLayout' in color) &&
					!('selected' in color.global) &&
					!('color' in color.global) &&
					!('maskColor' in color.global)
			) &&
			!/darkConfig/.test(themeSource),
		'随机入口残留、色块文字缺失或配色方案不是指定的 6 套'
	);
	ok(
		'配色面板已移除自定义取色入口',
		!/palette-custom-swatch/.test(themeModule.text) &&
			!/type="color"/.test(themeModule.text) &&
			!/palette-color-input/.test(themeModule.text) &&
			!/palette-color-input/.test(themeSource) &&
			!/palette-custom|自定义取色器/.test(themeSource) &&
			!/\.palette-color-input\{/.test(adminBundle.text),
		'自定义取色器入口仍有残留'
	);
	ok(
		'主题重置独立分组位于面板最下方且清除全部主题偏好',
		!/data-select-mode/.test(themeModule.text) &&
			!/tsa-preview/.test(adminBundle.text) &&
			!/tsa-group-title/.test(themeModule.text) &&
			/function buildResetHtml\(\)/.test(themeSource) &&
			/'<div class="mytsaone-color">\\n' \+\s*'<div class="color-title">主题重置<\/div>\\n'/.test(
				themeSource
			) &&
			/theme-panel-footer/.test(themeSource) &&
			/<div class="color-title">主题重置<\/div>/.test(themeModule.text) &&
			/清除全部主题偏好并恢复默认/.test(themeSource) &&
			/body\.on\(['"]click['"], ['"]\.reset-theme['"]/.test(themeSource) &&
			/'theme-mode'/.test(themeSource) &&
			/'theme-layout-side'/.test(themeSource) &&
			/'theme-layout-header'/.test(themeSource) &&
			/'theme-layout-color-side'/.test(themeSource) &&
			/'theme-layout-color-header'/.test(themeSource) &&
			/'theme-layout-color-tabs'/.test(themeSource) &&
			/'theme-layout-color-logo'/.test(themeSource) &&
			/'skin-logo-opacity'/.test(themeSource) &&
			/'skin-mask-color'/.test(themeSource) &&
			/window\.location\.reload\(\)/.test(themeSource) &&
			/theme-panel-footer/.test(themeModule.text) &&
			/reset-theme/.test(themeModule.text) &&
			/\.theme-panel-footer \.reset-theme/.test(adminBundle.text) &&
			!/\.theme-panel-footer\{[^}]*border-top:/.test(adminBundle.text),
		'主题重置分组、标题、入口位置或清理键不完整'
	);
	ok(
		'主题面板色块文字取 global.text，重置按钮取配色方案色且 hover 在按钮上',
		/palette-swatch[^>]*style="background: [^;]+; color: [^;]+;"/.test(themeModule.text) &&
			rawThemeData.every(
				(color) => isColorValue(color.global?.bg) && isColorValue(color.global?.text)
			) &&
			/paletteBg: global\.bg \|\| color\.primary/.test(themeSource) &&
			/paletteText: global\.text \|\| '#FFFFFF'/.test(themeSource) &&
			/var paletteBg = color\.paletteBg;/.test(themeSource) &&
			/var paletteText = color\.paletteText;/.test(themeSource) &&
			/style\.setProperty\('--palette-bg', paletteBg\)/.test(themeSource) &&
			/style\.setProperty\('--palette-fg', paletteText\)/.test(themeSource) &&
			/\.layui-layer\.layer-anim-right \.palette-swatch\{color:#fff\}/.test(
				mytsaBundle.text
			) &&
			/\.skin-thumb\.skin-empty\{color:var\(--global-accent-color\)\}/.test(
				mytsaBundle.text
			) &&
			/\.layui-layer\.layer-anim-right \.theme-panel-footer \.reset-theme\{[^}]*background-color:var\(--palette-bg[^}]*!important/.test(
				adminBundle.text
			) &&
			/\.layui-layer\.layer-anim-right \.theme-panel-footer \.reset-theme\{[^}]*;color:var\(--palette-fg/.test(
				adminBundle.text
			) &&
			/\.layui-layer\.layer-anim-right \.theme-panel-footer \.reset-theme:hover\{[^}]*background-color:color-mix/.test(
				adminBundle.text
			) &&
			!/\.reset-theme \.layui-icon-refresh-1/.test(adminBundle.text),
		'主题面板色块文字、亮色预设对比度或重置按钮取色与 hover 不符合预期'
	);

	const adminModule = await request(base, '/component/mytsa/module/admin.js');
	ok(
		'后台主题变量写入独立样式节点',
		/themeRender=function\([^)]*\)\{return\s+\w+\.render\([^)]*\)\}/.test(adminModule.text) &&
			/:root\{/.test(themeModule.text),
		'后台主题仍写入 html style 或样式表选择器不是 :root'
	);
	ok(
		'刷新图标由锚点内的 i 承载',
		/<li class="refresh[^>]*>\s*<a[^>]*>\s*<i class="layui-icon layui-icon-refresh-1"><\/i>/.test(
			index.text
		) &&
			!/<li class="refresh[^>]*>\s*<a[^>]*class="[^"]*layui-icon/.test(index.text) &&
			/\.refresh a i\.layui-icon/.test(adminModule.text),
		'刷新图标仍直接挂在按钮式锚点上'
	);
	ok(
		'标签关闭与侧边伸缩具备无障碍属性',
		/aria-label="侧边伸缩"/.test(index.text) &&
			/aria-expanded="true"/.test(index.text) &&
			/role["']?\s*[:=]\s*["']button["']/.test(tabPageModule.text) &&
			/aria-label["']?\s*[:=]\s*["']关闭标签["']/.test(tabPageModule.text) &&
			/aria-expanded/.test(adminModule.text),
		'缺少 aria-label/aria-expanded'
	);

	const assets = [...new Set(pageSources.flatMap(({ page, html }) => collectAssets(html, page)))];
	for (const asset of assets) {
		const response = await request(base, asset.startsWith('/') ? asset : `/${asset}`);
		ok(`静态资源 ${asset}`, response.status === 200, `HTTP ${response.status}`);
	}
} finally {
	server.closeAllConnections?.();
	server.close();
}

if (errors.length > 0) {
	console.error(`\nE2E 失败 ${errors.length} 项：`);
	for (const error of errors) {
		console.error(`  - ${error}`);
	}
	process.exit(1);
}

console.log(`\nE2E 通过：${passed} 项检查`);
