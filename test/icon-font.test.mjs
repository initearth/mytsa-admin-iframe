import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { trimIconFont, rewriteFontFace } from '../scripts/lib/build/icon-font.mjs';

// layui 上游的 @font-face：eot 服务 IE9、svg 服务 iOS 4~6、ttf 服务老 Android
const LAYUI_FONT_FACE =
	'@font-face{font-family:layui-icon;src:url(../font/iconfont.eot?v=293);' +
	"src:url(../font/iconfont.eot?v=293#iefix) format('embedded-opentype')," +
	"url(../font/iconfont.woff2?v=293) format('woff2')," +
	"url(../font/iconfont.woff?v=293) format('woff')," +
	"url(../font/iconfont.ttf?v=293) format('truetype')," +
	"url(../font/iconfont.svg?v=293#layui-icon) format('svg')}";

let fixtureDir = null;

afterEach(async () => {
	if (fixtureDir) {
		await rm(fixtureDir, { recursive: true, force: true });
		fixtureDir = null;
	}
});

async function createFontFixture(css = LAYUI_FONT_FACE) {
	const dir = await mkdtemp(join(tmpdir(), 'mytsa-icon-font-'));
	await mkdir(join(dir, 'component', 'layui', 'font'), { recursive: true });
	await mkdir(join(dir, 'component', 'layui', 'css'), { recursive: true });
	for (const format of ['eot', 'svg', 'ttf', 'woff', 'woff2']) {
		await writeFile(
			join(dir, 'component', 'layui', 'font', `iconfont.${format}`),
			format,
			'utf8'
		);
	}
	await writeFile(join(dir, 'component', 'layui', 'css', 'layui.css'), css, 'utf8');
	return dir;
}

describe('图标字体瘦身', () => {
	it('只保留 woff2 / woff 字体文件并改写 @font-face', async () => {
		fixtureDir = await createFontFixture();
		await trimIconFont(fixtureDir);

		const fonts = await readdir(join(fixtureDir, 'component', 'layui', 'font'));
		assert.deepEqual(fonts.sort(), ['iconfont.woff', 'iconfont.woff2']);

		const css = await readFile(
			join(fixtureDir, 'component', 'layui', 'css', 'layui.css'),
			'utf8'
		);
		assert.equal(
			css,
			"@font-face{font-family:layui-icon;src:url(../font/iconfont.woff2?v=293) format('woff2')," +
				"url(../font/iconfont.woff?v=293) format('woff')}"
		);
		assert.doesNotMatch(css, /iconfont\.(?:eot|svg|ttf)/);
	});

	it('保留 @font-face 中的其余声明', () => {
		const face =
			'@font-face{font-family:layui-icon;font-weight:normal;' +
			"src:url(../font/iconfont.eot?v=293) format('embedded-opentype')," +
			"url(../font/iconfont.woff2?v=293) format('woff2')}";
		assert.equal(
			rewriteFontFace(face),
			'@font-face{font-family:layui-icon;font-weight:normal;' +
				"src:url(../font/iconfont.woff2?v=293) format('woff2')}"
		);
	});

	it('缺少 @font-face 时构建失败', async () => {
		fixtureDir = await createFontFixture('.layui{}\n');
		await assert.rejects(() => trimIconFont(fixtureDir), /未找到 @font-face/);
	});

	it('保留格式的文件缺失时构建失败', async () => {
		fixtureDir = await createFontFixture();
		await rm(join(fixtureDir, 'component', 'layui', 'font', 'iconfont.woff2'), { force: true });
		await assert.rejects(() => trimIconFont(fixtureDir), /缺少 woff2 格式文件/);
	});

	it('样式仍引用已删除的字体文件时构建失败', async () => {
		fixtureDir = await createFontFixture();
		await mkdir(join(fixtureDir, 'theme', 'iframe', 'css'), { recursive: true });
		await writeFile(
			join(fixtureDir, 'theme', 'iframe', 'css', 'iframe.css'),
			'.icon{background:url(../../../component/layui/font/iconfont.eot)}\n',
			'utf8'
		);
		await assert.rejects(() => trimIconFont(fixtureDir), /仍引用不存在的字体文件/);
	});
});
