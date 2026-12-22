// 配色方案对比度体检：直接驱动真实主题引擎，按引擎写出的 CSS 变量计算
//
// 为什么不用另写一份口径：第 1 步之前体检逻辑在 Node 侧重写了一遍引擎的取色规则，
// 结果与浏览器实际生效值出现漂移（同一处颜色两边算出的对比度不同）。
// 这里改为在 Node 中真实执行 src/component/mytsa/module/theme.js，
// 体检结果与线上渲染完全同源。

import { runThemeModule } from './theme-runtime.mjs';
import { compositeOver, contrastOn, toHex } from './color.mjs';

// 正文文字的可读度下限；指示色只做细线与色块，按非正文文字口径取 3:1
export const TEXT_MIN = 4.5;
export const INDICATOR_MIN = 3;

// 引擎写出的区域变量：表面色、文字色、指示色
const REGIONS = [
	{
		region: 'side',
		surface: '--tsa-side',
		texts: ['--tsa-side-text', '--tsa-side-menu-text', '--tsa-side-href-text'],
		indicator: '--tsa-indicator-side',
	},
	{
		region: 'header',
		surface: '--tsa-header',
		texts: ['--tsa-header-text', '--tsa-header-href-text'],
		indicator: '--tsa-indicator-header',
	},
	{
		region: 'tabs',
		surface: '--tsa-tab',
		texts: ['--tsa-tab-text', '--tsa-tab-checked'],
		indicator: '--tsa-indicator-tabs',
	},
	{
		region: 'logo',
		surface: '--tsa-logo',
		texts: ['--tsa-logo-text'],
		indicator: null,
	},
];

// 三种布局预设：主色（跟随配色方案）、亮色、暗色
const VARIANTS = [
	{ variant: 'current', layout: null },
	{ variant: 'light', layout: 'light' },
	{ variant: 'dark', layout: 'dark' },
];

// 顶栏开关：前景、滑块、描边落在顶栏表面上，开态时前景与滑块落在开态轨道底色上
const SWITCH_ROLES = [
	{ field: 'switch-fg', variable: '--tsa-header-switch-fg', backdrop: 'surface' },
	{ field: 'switch-thumb', variable: '--tsa-header-switch-thumb', backdrop: 'surface' },
	{ field: 'switch-border', variable: '--tsa-header-switch-border', backdrop: 'surface' },
	{ field: 'switch-fg-on', variable: '--tsa-header-switch-fg', backdrop: 'onBg' },
	{ field: 'switch-thumb-on', variable: '--tsa-header-switch-thumb', backdrop: 'onBg' },
];

function buildStorage(schemeId, layout) {
	const storage = { 'mytsa:default:theme-color': schemeId };
	if (!layout) {
		return storage;
	}
	for (const target of ['side', 'header', 'tabs', 'logo']) {
		storage[`mytsa:default:theme-layout-${target}`] = layout;
	}
	return storage;
}

/**
 * 跑一遍引擎，体检所有配色方案在三种布局预设下的文字与指示色
 *
 * @param {object} options
 * @param {string} options.themeSource       theme.js 源码
 * @param {string} options.themeColorSource  themeColor.js 源码
 * @param {object} options.config            mytsa.config.json 内容
 * @param {Array}  options.colors            colors.json 内容
 * @param {object} options.layouts           layouts.json 内容
 * @param {Array}  options.skins             skins.json 内容
 * @param {object} options.fallback          colors.fallback.json 内容
 * @returns {Promise<Array<object>>} 体检条目
 */
export async function auditThemeContrast({
	themeSource,
	themeColorSource,
	config,
	colors,
	layouts,
	skins,
	fallback,
}) {
	const data = {
		'api/colors.json': colors,
		'api/layouts.json': layouts,
		'api/skins.json': skins,
		'api/colors.fallback.json': fallback,
	};
	const entries = [];
	for (const scheme of colors) {
		for (const item of VARIANTS) {
			const { vars } = await runThemeModule({
				themeSource,
				themeColorSource,
				config,
				data,
				storage: buildStorage(scheme.id, item.layout),
			});
			for (const region of REGIONS) {
				const surface = vars[region.surface];
				if (!surface) {
					continue;
				}
				for (const name of region.texts) {
					const text = vars[name];
					if (!text) {
						continue;
					}
					entries.push({
						schemeId: String(scheme.id),
						schemeLabel: scheme.label || String(scheme.id),
						region: region.region,
						field: name.replace('--tsa-', ''),
						variant: item.variant,
						surface,
						text,
						indicator: vars[region.indicator] || '',
						textRatio: contrastOn(text, surface),
						indicatorRatio: region.indicator
							? contrastOn(vars[region.indicator], surface)
							: null,
					});
				}
			}
			// 顶栏开关单独体检：控件各部件属于非正文文字口径，按 3:1 取下限
			const headerSurface = vars['--tsa-header'];
			const onBg = vars['--tsa-header-switch-on-bg'];
			if (headerSurface) {
				// 开态轨道是半透明色，需要先合成到顶栏表面再作为承载面
				const track = onBg ? compositeOver(onBg, headerSurface) : null;
				for (const role of SWITCH_ROLES) {
					const value = vars[role.variable];
					const backdrop = role.backdrop === 'onBg' ? track : headerSurface;
					if (!value || !backdrop) {
						continue;
					}
					entries.push({
						schemeId: String(scheme.id),
						schemeLabel: scheme.label || String(scheme.id),
						region: 'switch',
						field: role.field,
						variant: item.variant,
						surface: typeof backdrop === 'string' ? backdrop : toHex(backdrop),
						text: value,
						indicator: '',
						textRatio: contrastOn(value, backdrop),
						indicatorRatio: null,
						minRatio: INDICATOR_MIN,
					});
				}
			}
		}
	}
	return entries;
}

/**
 * 从体检条目里筛出未达标的组合
 */
export function findContrastIssues(entries, textMin = TEXT_MIN, indicatorMin = INDICATOR_MIN) {
	return entries.filter((item) => {
		const textLimit = item.minRatio ?? textMin;
		const indicatorLimit = item.minRatio ?? indicatorMin;
		return (
			item.textRatio < textLimit ||
			(item.indicatorRatio !== null && item.indicatorRatio < indicatorLimit)
		);
	});
}
