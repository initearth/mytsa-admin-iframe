import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
	stampMytsaBuild,
	stampHtmlAssets,
	stampConfiguration,
	stampMenuData,
	hashTree,
	withStamp,
} from '../scripts/lib/build/stamp.mjs';
import {
	bundleMytsaCss,
	bundleAdminCss,
	bundleIframeCss,
} from '../scripts/lib/build/bundle-css.mjs';
import { replaceDirectory } from '../scripts/lib/build/replace.mjs';

async function createFixture() {
	const dir = await mkdtemp(join(tmpdir(), 'layuiadmin-build-'));
	await mkdir(join(dir, 'component', 'mytsa', 'module'), { recursive: true });
	await mkdir(join(dir, 'component', 'mytsa', 'css', 'module'), { recursive: true });
	await mkdir(join(dir, 'theme', 'admin', 'js'), { recursive: true });
	await mkdir(join(dir, 'theme', 'admin', 'css'), { recursive: true });
	await mkdir(join(dir, 'api'), { recursive: true });
	await writeFile(
		join(dir, 'api', 'mytsa.config.json'),
		JSON.stringify(
			{
				menu: { data: 'api/menu.json' },
				colors: { data: 'api/colors.json' },
				theme: { dark: { data: 'api/dark.json' } },
			},
			null,
			'\t'
		),
		'utf8'
	);

	await writeFile(
		join(dir, 'component', 'mytsa', 'mytsa.js'),
		"(function () {\n\tlayui.link([\n\t\trootPath + 'css/mytsa.css',\n\t\trootPath + 'css/module/menu.css',\n\t\trootPath + 'css/module/tabPage.css',\n\t]);\n\tlayui.config({\n\t\tbase: \"\",\n\t\tversion: \"\"\n\t});\n})();\n",
		'utf8'
	);
	await writeFile(join(dir, 'component', 'mytsa', 'css', 'mytsa.css'), '.mytsa{}\n', 'utf8');
	await writeFile(
		join(dir, 'component', 'mytsa', 'css', 'module', 'menu.css'),
		'.menu{}\n',
		'utf8'
	);
	await writeFile(
		join(dir, 'component', 'mytsa', 'css', 'module', 'tabPage.css'),
		'.tab{}\n',
		'utf8'
	);
	await writeFile(join(dir, 'theme', 'admin', 'js', 'app.js'), 'window.app = 1;\n', 'utf8');
	await writeFile(join(dir, 'theme', 'admin', 'css', 'admin.css'), '.admin{}\n', 'utf8');
	await writeFile(join(dir, 'theme', 'admin', 'css', 'light.css'), ':root{}\n', 'utf8');
	await writeFile(join(dir, 'theme', 'admin', 'css', 'dark.css'), 'html.dark{}\n', 'utf8');
	await writeFile(join(dir, 'theme', 'admin', 'css', 'reset.css'), '.reset{}\n', 'utf8');
	await writeFile(
		join(dir, 'panel.html'),
		[
			'<!doctype html>',
			'<html>',
			'<head>',
			'<link rel="stylesheet" href="theme/admin/css/admin.css">',
			'<link rel="stylesheet" href="theme/admin/css/light.css">',
			'<link rel="stylesheet" href="theme/admin/css/dark.css">',
			'<link rel="stylesheet" href="theme/admin/css/reset.css">',
			'</head>',
			'<body>',
			'<script src="theme/admin/js/app.js"></script>',
			'<img src="theme/admin/images/a.png">',
			'<a href="home.html">首页</a>',
			'</body>',
			'</html>',
			'',
		].join('\n'),
		'utf8'
	);

	return dir;
}

let fixtureDir = null;

afterEach(async () => {
	if (fixtureDir) {
		await rm(fixtureDir, { recursive: true, force: true });
		fixtureDir = null;
	}
});

describe('构建子步骤', () => {
	it('stampMytsaBuild 注入构建戳，占位符缺失时抛错', async () => {
		fixtureDir = await createFixture();
		const stamp = await stampMytsaBuild(fixtureDir);
		assert.ok(stamp);
		const content = await readFile(join(fixtureDir, 'component', 'mytsa', 'mytsa.js'), 'utf8');
		assert.match(content, new RegExp(`version: "${stamp}"`));

		await writeFile(
			join(fixtureDir, 'component', 'mytsa', 'mytsa.js'),
			'layui.config({});\n',
			'utf8'
		);
		await assert.rejects(() => stampMytsaBuild(fixtureDir), /未能.*注入构建标记/);
	});

	it('stampHtmlAssets 只给本地 link/script/img 追加 ?t=', async () => {
		fixtureDir = await createFixture();
		await stampHtmlAssets(fixtureDir, 'abc');
		const html = await readFile(join(fixtureDir, 'panel.html'), 'utf8');

		assert.match(html, /admin\.css\?t=abc/);
		assert.match(html, /app\.js\?t=abc/);
		assert.match(html, /a\.png\?t=abc/);
		assert.doesNotMatch(html, /home\.html\?t=/);
	});

	it('hashTree 为每个文件生成独立哈希，HTML 按文件粒度加戳', async () => {
		fixtureDir = await createFixture();
		const hashes = await hashTree(fixtureDir);
		const cssHash = hashes.get('component/mytsa/css/mytsa.css');
		const appHash = hashes.get('theme/admin/js/app.js');
		assert.match(cssHash, /^[0-9a-f]{10}$/);
		assert.match(appHash, /^[0-9a-f]{10}$/);
		assert.notEqual(cssHash, appHash);

		await stampHtmlAssets(fixtureDir, hashes);
		const html = await readFile(join(fixtureDir, 'panel.html'), 'utf8');
		assert.match(html, new RegExp(`app\\.js\\?t=${appHash}`));
	});

	it('stampMenuData 只给菜单中本地 html 的 href 追加 ?t=', async () => {
		fixtureDir = await createFixture();
		await mkdir(join(fixtureDir, 'api'), { recursive: true });
		await writeFile(
			join(fixtureDir, 'api', 'menu.json'),
			JSON.stringify(
				[
					{
						id: '1',
						title: '目录',
						type: 0,
						children: [{ id: '2', title: '首页', type: 1, href: 'home.html' }],
					},
					{ id: '3', title: '外链', type: 1, href: 'https://example.com/a.html' },
					{ id: '4', title: '接口', type: 1, href: 'api/data' },
				],
				null,
				'\t'
			),
			'utf8'
		);

		const stamped = await stampMenuData(fixtureDir, 'abc', 'api/menu.json');
		const menu = JSON.parse(await readFile(join(fixtureDir, 'api', 'menu.json'), 'utf8'));
		assert.equal(menu[0].children[0].href, 'home.html?t=abc');
		assert.equal(menu[1].href, 'https://example.com/a.html', '外链不应追加构建戳');
		assert.equal(menu[2].href, 'api/data', '非 html 地址不应追加构建戳');
		assert.equal(stamped, 1);

		await stampMenuData(fixtureDir, 'def', 'api/menu.json');
		const again = JSON.parse(await readFile(join(fixtureDir, 'api', 'menu.json'), 'utf8'));
		assert.equal(again[0].children[0].href, 'home.html?t=abc', '已带戳的地址不应重复追加');
	});

	it('stampConfiguration 给本地菜单、配色与暗色数据地址追加 ?t=', async () => {
		fixtureDir = await createFixture();
		const configPath = join(fixtureDir, 'api', 'mytsa.config.json');

		await stampConfiguration(fixtureDir, 'abc');
		let config = JSON.parse(await readFile(configPath, 'utf8'));
		assert.equal(config.menu.data, 'api/menu.json?t=abc');
		assert.equal(config.colors.data, 'api/colors.json?t=abc');
		assert.equal(config.theme.dark.data, 'api/dark.json?t=abc');

		config.menu.data = 'api/menu.json?t=abc';
		config.colors.data = 'api/colors.json?t=abc';
		config.theme.dark.data = 'api/dark.json?t=abc';
		await writeFile(configPath, JSON.stringify(config), 'utf8');
		await stampConfiguration(fixtureDir, 'def');
		config = JSON.parse(await readFile(configPath, 'utf8'));
		assert.equal(config.menu.data, 'api/menu.json?t=abc', '已带戳的地址不应重复追加');
		assert.equal(config.colors.data, 'api/colors.json?t=abc', '已带戳的地址不应重复追加');
		assert.equal(config.theme.dark.data, 'api/dark.json?t=abc', '已带戳的地址不应重复追加');

		config.menu.data = 'https://example.com/menu.json';
		config.colors.data = 'https://example.com/colors.json';
		config.theme.dark.data = 'https://example.com/dark.json';
		await writeFile(configPath, JSON.stringify(config), 'utf8');
		await stampConfiguration(fixtureDir, 'ghi');
		config = JSON.parse(await readFile(configPath, 'utf8'));
		assert.equal(config.menu.data, 'https://example.com/menu.json', '外部接口应交给服务端缓存');
		assert.equal(
			config.colors.data,
			'https://example.com/colors.json',
			'外部配色接口应交给服务端缓存'
		);
		assert.equal(
			config.theme.dark.data,
			'https://example.com/dark.json',
			'外部暗色接口应交给服务端缓存'
		);
	});

	it('withStamp 只给本地资源加戳，外链/锚点/已带戳保持原样', () => {
		assert.equal(withStamp('theme/admin/js/app.js', 'abc'), 'theme/admin/js/app.js?t=abc');
		assert.equal(
			withStamp('theme/admin/css/admin.css', 'abc'),
			'theme/admin/css/admin.css?t=abc'
		);
		assert.equal(withStamp('theme/a.css?theme=dark', 'abc'), 'theme/a.css?theme=dark&t=abc');
		assert.equal(
			withStamp('https://cdn.example.com/a.js', 'abc'),
			'https://cdn.example.com/a.js'
		);
		assert.equal(withStamp('//cdn.example.com/a.js', 'abc'), '//cdn.example.com/a.js');
		assert.equal(withStamp('#anchor', 'abc'), '#anchor');
		assert.equal(
			withStamp('theme/admin/js/app.js?t=old', 'abc'),
			'theme/admin/js/app.js?t=old'
		);
		assert.equal(
			withStamp('theme/admin/js/app.js?t=old&x=1', 'abc'),
			'theme/admin/js/app.js?t=old&x=1'
		);
	});

	it('bundleMytsaCss 合并样式并改写入口 layui.link', async () => {
		fixtureDir = await createFixture();
		await bundleMytsaCss(fixtureDir);

		const bundle = await readFile(
			join(fixtureDir, 'component', 'mytsa', 'css', 'mytsa.bundle.css'),
			'utf8'
		);
		assert.match(bundle, /\.menu\{\}/);
		assert.match(bundle, /\.tab\{\}/);
		assert.match(bundle, /\.mytsa\{\}/);

		const js = await readFile(join(fixtureDir, 'component', 'mytsa', 'mytsa.js'), 'utf8');
		assert.match(js, /layui\.link\(rootPath \+ 'css\/mytsa\.bundle\.css\?v=[0-9a-f]{10}'\)/);
		assert.doesNotMatch(js, /css\/module\/menu\.css/);

		// 模块样式合并后删除；mytsa.css 仍供独立接入使用，必须保留
		assert.ok(
			await readFile(join(fixtureDir, 'component', 'mytsa', 'css', 'mytsa.css'), 'utf8')
		);
		await assert.rejects(
			() =>
				readFile(
					join(fixtureDir, 'component', 'mytsa', 'css', 'module', 'menu.css'),
					'utf8'
				),
			/ENOENT/
		);
		await assert.rejects(
			() =>
				readFile(
					join(fixtureDir, 'component', 'mytsa', 'css', 'module', 'tabPage.css'),
					'utf8'
				),
			/ENOENT/
		);
	});

	it('bundleAdminCss 合并项目样式、删除冗余源文件并改写 panel.html', async () => {
		fixtureDir = await createFixture();
		await bundleAdminCss(fixtureDir);

		const bundle = await readFile(
			join(fixtureDir, 'theme', 'admin', 'css', 'admin.bundle.css'),
			'utf8'
		);
		assert.match(bundle, /\.admin\{\}/);
		assert.match(bundle, /:root\{\}/);
		assert.match(bundle, /html\.dark\{\}/);
		assert.match(bundle, /\.reset\{\}/);

		const html = await readFile(join(fixtureDir, 'panel.html'), 'utf8');
		assert.match(html, /theme\/admin\/css\/admin\.bundle\.css/);
		assert.doesNotMatch(html, /theme\/admin\/css\/admin\.css"/);
		assert.doesNotMatch(html, /light\.css/);
		assert.doesNotMatch(html, /dark\.css/);
		assert.doesNotMatch(html, /reset\.css/);

		// light.css / dark.css 保留作为模式样式源
		assert.ok(await readFile(join(fixtureDir, 'theme', 'admin', 'css', 'light.css'), 'utf8'));
		assert.ok(await readFile(join(fixtureDir, 'theme', 'admin', 'css', 'dark.css'), 'utf8'));
		await assert.rejects(() =>
			readFile(join(fixtureDir, 'theme', 'admin', 'css', 'admin.css'), 'utf8')
		);
		await assert.rejects(() =>
			readFile(join(fixtureDir, 'theme', 'admin', 'css', 'reset.css'), 'utf8')
		);
	});

	it('bundleIframeCss 合并 iframe 页面样式并改写引用', async () => {
		fixtureDir = await mkdtemp(join(tmpdir(), 'layuiadmin-iframe-css-'));
		await mkdir(join(fixtureDir, 'iframe'), { recursive: true });
		await mkdir(join(fixtureDir, 'theme', 'iframe', 'css'), { recursive: true });
		await mkdir(join(fixtureDir, 'theme', 'extend', 'css'), { recursive: true });
		await writeFile(
			join(fixtureDir, 'theme', 'iframe', 'css', 'iframe.css'),
			'.frame{}\n',
			'utf8'
		);
		await writeFile(
			join(fixtureDir, 'theme', 'iframe', 'css', 'light.css'),
			'html.light{}\n',
			'utf8'
		);
		await writeFile(
			join(fixtureDir, 'theme', 'extend', 'css', 'extend.css'),
			'.extend{}\n',
			'utf8'
		);
		await writeFile(
			join(fixtureDir, 'iframe', 'anim.html'),
			[
				'<link href="../theme/iframe/css/iframe.css" rel="stylesheet" media="all" />',
				'<link href="../theme/iframe/css/light.css" rel="stylesheet" media="all" />',
				'<link href="../theme/extend/css/extend.css" rel="stylesheet" media="all" />',
				'<script src="../theme/iframe/js/demo.js"></script>',
				'',
			].join('\n'),
			'utf8'
		);

		await bundleIframeCss(fixtureDir);

		const bundle = await readFile(
			join(fixtureDir, 'theme', 'iframe', 'css', 'iframe.bundle.css'),
			'utf8'
		);
		assert.match(bundle, /\.frame\{\}/);
		assert.match(bundle, /html\.light\{\}/);
		assert.match(bundle, /\.extend\{\}/);

		const html = await readFile(join(fixtureDir, 'iframe', 'anim.html'), 'utf8');
		assert.match(html, /\.\.\/theme\/iframe\/css\/iframe\.bundle\.css/);
		assert.doesNotMatch(html, /iframe\.css"/);
		assert.doesNotMatch(html, /light\.css/);
		assert.doesNotMatch(html, /extend\.css/);

		// light.css 保留作为浅色模式样式源
		assert.ok(await readFile(join(fixtureDir, 'theme', 'iframe', 'css', 'light.css'), 'utf8'));
		await assert.rejects(
			() => readFile(join(fixtureDir, 'theme', 'iframe', 'css', 'iframe.css'), 'utf8'),
			/ENOENT/
		);
		await assert.rejects(
			() => readFile(join(fixtureDir, 'theme', 'extend', 'css', 'extend.css'), 'utf8'),
			/ENOENT/
		);
	});

	it('replaceDirectory 备份替换已有产物并清理临时目录', async () => {
		fixtureDir = await mkdtemp(join(tmpdir(), 'layuiadmin-replace-'));
		const staging = join(fixtureDir, 'dist.tmp');
		const target = join(fixtureDir, 'dist');
		await mkdir(staging, { recursive: true });
		await writeFile(join(staging, 'new.txt'), 'new', 'utf8');
		await mkdir(target, { recursive: true });
		await writeFile(join(target, 'old.txt'), 'old', 'utf8');

		await replaceDirectory(staging, target);

		assert.equal(await readFile(join(target, 'new.txt'), 'utf8'), 'new');
		await assert.rejects(() => readFile(join(target, 'old.txt'), 'utf8'), /ENOENT/);
		assert.deepEqual(await readdir(fixtureDir), ['dist'], '临时目录与备份都应被清理');
	});

	it('replaceDirectory 在目标目录不存在时直接就位', async () => {
		fixtureDir = await mkdtemp(join(tmpdir(), 'layuiadmin-replace-'));
		const staging = join(fixtureDir, 'dist.tmp');
		await mkdir(staging, { recursive: true });
		await writeFile(join(staging, 'new.txt'), 'new', 'utf8');

		await replaceDirectory(staging, join(fixtureDir, 'dist'));

		assert.equal(await readFile(join(fixtureDir, 'dist', 'new.txt'), 'utf8'), 'new');
		assert.deepEqual(await readdir(fixtureDir), ['dist']);
	});
});
