import { cp } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	stampMytsaBuild,
	stampIframeStyles,
	stampHtmlAssets,
	stampConfiguration,
	stampMenuData,
	getMenuDataUrl,
	hashTree,
	hashHtmlPages,
	hashFile,
} from './lib/build/stamp.mjs';
import { bundleMytsaCss, bundleAdminCss, bundleIframeCss } from './lib/build/bundle-css.mjs';
import { trimIconFont } from './lib/build/icon-font.mjs';
import { minify } from './lib/build/minify.mjs';
import { removePathWithRetry, replaceDirectory } from './lib/build/replace.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const src = resolve(root, 'src');

const target = resolve(root, 'dist');

// 构建到临时目录，全部成功后再原子替换，避免中断留下半成品
const staging = `${target}.tmp`;
await removePathWithRetry(staging);
await cp(src, staging, { recursive: true });

try {
	await stampMytsaBuild(staging);
	await bundleMytsaCss(staging);
	await bundleAdminCss(staging);
	await bundleIframeCss(staging);
	await trimIconFont(staging);
	await minify(staging);

	// 动态加载的暗色样式需要先写入内容哈希，再计算 HTML 引用的资源戳
	await stampIframeStyles(staging);

	// 以最终产物内容计算每文件哈希，HTML 引用的资源按各自内容加戳
	const assetHashes = await hashTree(staging);
	await stampHtmlAssets(staging, assetHashes);

	// HTML 加戳后只有页面内容变化，复用资源哈希并只重算 HTML，供菜单 href 使用
	const pageHashes = await hashHtmlPages(staging, assetHashes);
	const menuDataUrl = await getMenuDataUrl(staging);
	const isLocalMenu =
		typeof menuDataUrl === 'string' &&
		/\.json(?:$|[?#])/i.test(menuDataUrl) &&
		!/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(menuDataUrl);
	if (isLocalMenu) {
		await stampMenuData(staging, pageHashes, menuDataUrl);
		const menuKey = menuDataUrl.split(/[?#]/)[0].replace(/^\/+/, '');
		const menuPath = join(staging, ...menuKey.split('/'));
		pageHashes.set(menuKey, await hashFile(menuPath));
		await stampConfiguration(staging, pageHashes);
	}
} catch (error) {
	await removePathWithRetry(staging).catch(() => {});
	throw error;
}

await replaceDirectory(staging, target);

console.log(`构建完成（已压缩）：${target}`);
