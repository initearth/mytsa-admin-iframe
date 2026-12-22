// Node 侧色彩工具：校验与对比度体检使用
//
// 与 src/component/mytsa/module/themeColor.js 的口径保持一致（WCAG 相对亮度），
// 但这里额外支持 rgba() 与 color-mix()，因为浏览器能正确合成这两种写法，
// 而 themeColor.js 的 parseRgb 只认十六进制，遇到 rgba() 会退化成 null。
// 该差异是已知缺陷，待主题模型重构时统一。

const HEX_PATTERN = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB_PATTERN =
	/^rgba?\(\s*([\d.]+%?)\s*,\s*([\d.]+%?)\s*,\s*([\d.]+%?)\s*(?:,\s*([\d.]+%?)\s*)?\)/i;
const COLOR_MIX_PATTERN =
	/^color-mix\(\s*in\s+srgb\s*,\s*(.+?)\s+([\d.]+)%\s*,\s*(transparent)\s*\)$/i;

// 透明色在 srgb 混合中等价于 alpha=0 的黑色，单独记录以便合成
const TRANSPARENT = { rgb: [0, 0, 0], alpha: 0 };

function clamp(value, min, max) {
	return Math.min(max, Math.max(min, value));
}

function parseChannel(token) {
	if (typeof token !== 'string') {
		return Number.isFinite(token) ? clamp(token, 0, 255) : null;
	}
	const text = token.trim();
	if (text.endsWith('%')) {
		const percent = Number.parseFloat(text.slice(0, -1));
		return Number.isFinite(percent) ? clamp(Math.round((percent / 100) * 255), 0, 255) : null;
	}
	const number = Number.parseFloat(text);
	return Number.isFinite(number) ? clamp(Math.round(number), 0, 255) : null;
}

function parseAlpha(token) {
	if (token === undefined || token === null || token === '') {
		return 1;
	}
	const text = String(token).trim();
	const number = text.endsWith('%')
		? Number.parseFloat(text.slice(0, -1)) / 100
		: Number.parseFloat(text);
	return Number.isFinite(number) ? clamp(number, 0, 1) : 1;
}

/**
 * 解析颜色为 { rgb: [r, g, b], alpha }；无法识别时返回 null
 */
export function parseColor(value) {
	if (Array.isArray(value)) {
		const rgb = value.map((channel) => clamp(Math.round(Number(channel) || 0), 0, 255));
		return { rgb, alpha: 1 };
	}
	const text = String(value ?? '').trim();
	if (!text) {
		return null;
	}
	if (text.toLowerCase() === 'transparent') {
		return { ...TRANSPARENT };
	}
	const hex = HEX_PATTERN.exec(text);
	if (hex) {
		const digits = hex[1];
		const full =
			digits.length === 3
				? digits
						.split('')
						.map((digit) => digit + digit)
						.join('')
				: digits;
		return {
			rgb: [
				Number.parseInt(full.slice(0, 2), 16),
				Number.parseInt(full.slice(2, 4), 16),
				Number.parseInt(full.slice(4, 6), 16),
			],
			alpha: 1,
		};
	}
	const rgb = RGB_PATTERN.exec(text);
	if (rgb) {
		const channels = [parseChannel(rgb[1]), parseChannel(rgb[2]), parseChannel(rgb[3])];
		if (channels.some((channel) => channel === null)) {
			return null;
		}
		return { rgb: channels, alpha: parseAlpha(rgb[4]) };
	}
	const mix = COLOR_MIX_PATTERN.exec(text);
	if (mix) {
		const base = parseColor(mix[1]);
		if (!base) {
			return null;
		}
		const percent = clamp(Number.parseFloat(mix[2]) / 100, 0, 1);
		return { rgb: base.rgb, alpha: clamp(base.alpha * percent, 0, 1) };
	}
	return null;
}

/**
 * 相对亮度（WCAG 2.x）
 */
export function relativeLuminance(color) {
	const parsed = typeof color === 'string' ? parseColor(color) : color;
	if (!parsed) {
		return 0;
	}
	const channels = parsed.rgb.map((channel) => {
		const value = channel / 255;
		return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * 两个不透明底色之间的对比度
 */
export function contrastRatio(foreground, background) {
	const front = typeof foreground === 'string' ? parseColor(foreground) : foreground;
	const back = typeof background === 'string' ? parseColor(background) : background;
	if (!front || !back) {
		return 0;
	}
	const first = relativeLuminance(front);
	const second = relativeLuminance(back);
	return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/**
 * 把半透明前景合成到底色上，返回不透明颜色
 */
export function compositeOver(foreground, background) {
	const front = typeof foreground === 'string' ? parseColor(foreground) : foreground;
	const back = typeof background === 'string' ? parseColor(background) : background;
	if (!front) {
		return back ? { ...back, alpha: 1 } : null;
	}
	if (!back) {
		return { ...front, alpha: 1 };
	}
	const alpha = clamp(front.alpha, 0, 1);
	return {
		rgb: front.rgb.map((channel, index) =>
			Math.round(channel * alpha + back.rgb[index] * (1 - alpha))
		),
		alpha: 1,
	};
}

/**
 * 前景色在背景上的实际对比度（自动处理透明度）
 */
export function contrastOn(foreground, background) {
	const back = typeof background === 'string' ? parseColor(background) : background;
	const composed = compositeOver(foreground, back);
	if (!composed) {
		return 0;
	}
	return contrastRatio(composed, { ...back, alpha: 1 });
}

/**
 * 转成十六进制字符串
 */
export function toHex(color) {
	const parsed = typeof color === 'string' ? parseColor(color) : color;
	if (!parsed) {
		return '';
	}
	return `#${parsed.rgb.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * 在给定底色上可读的黑白文字色（与 themeColor.getReadableTextColor 同口径）
 */
export function readableTextColor(background) {
	const luminance = relativeLuminance(background);
	const withBlack = (luminance + 0.05) / 0.05;
	const withWhite = 1.05 / (luminance + 0.05);
	return withBlack >= withWhite ? '#000000' : '#FFFFFF';
}

/**
 * 判断颜色是否为合法颜色值（十六进制或 rgba/rgb）
 */
export function isColorValue(value) {
	return typeof value === 'string' && parseColor(value) !== null;
}

/**
 * 亮色判断，与 themeColor.isLightColor 同口径（加权 RGB 明度 > 160）
 * 半透明颜色先合成到白底上再判断
 */
export function isLightColor(value) {
	const parsed = typeof value === 'string' ? parseColor(value) : value;
	if (!parsed) {
		return false;
	}
	const base =
		parsed.alpha < 1 ? compositeOver(parsed, { rgb: [255, 255, 255], alpha: 1 }) : parsed;
	const [red, green, blue] = base.rgb;
	return red * 0.299 + green * 0.587 + blue * 0.114 > 160;
}
