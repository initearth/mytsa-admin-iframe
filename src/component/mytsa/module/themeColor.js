// 主题配色纯函数：不依赖 DOM，便于独立测试与复用
layui.define(function (exports) {
	'use strict';

	var DARK_TEXT = {
		strong: 'rgba(255, 255, 255, 0.8)',
		body: 'rgba(255, 255, 255, 0.7)',
		muted: 'rgba(255, 255, 255, 0.65)',
		disabled: 'rgba(255, 255, 255, 0.3)',
	};

	// 统一颜色解析：所有新旧函数共用同一套 hex / rgb / rgba 解析与 WCAG 亮度口径
	function parseRgb(color) {
		var parsed = parseColorValue(color);
		return parsed ? parsed.rgb : null;
	}

	function hslToHex(h, s, l) {
		var saturation = s / 100;
		var lightness = l / 100;
		var chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
		var second = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
		var match = lightness - chroma / 2;
		var channels =
			h < 60
				? [chroma, second, 0]
				: h < 120
					? [second, chroma, 0]
					: h < 180
						? [0, chroma, second]
						: h < 240
							? [0, second, chroma]
							: h < 300
								? [second, 0, chroma]
								: [chroma, 0, second];
		return (
			'#' +
			channels
				.map(function (value) {
					return ('0' + Math.round((value + match) * 255).toString(16)).slice(-2);
				})
				.join('')
				.toUpperCase()
		);
	}

	function rgbToHsl(rgb) {
		var values = rgb.map(function (value) {
			return value / 255;
		});
		var max = Math.max(values[0], values[1], values[2]);
		var min = Math.min(values[0], values[1], values[2]);
		var lightness = (max + min) / 2;
		var delta = max - min;
		var hue = 0;
		var saturation = 0;
		if (delta) {
			saturation = delta / (lightness > 0.5 ? 2 - max - min : max + min);
			if (max === values[0]) {
				hue = ((values[1] - values[2]) / delta) % 6;
			} else if (max === values[1]) {
				hue = (values[2] - values[0]) / delta + 2;
			} else {
				hue = (values[0] - values[1]) / delta + 4;
			}
			hue *= 60;
			if (hue < 0) {
				hue += 360;
			}
		}
		return [hue, saturation * 100, lightness * 100];
	}

	// 表面明暗按 WCAG 相对亮度判定（半透明色先合成到白底），与角色解析同口径
	function isLightColor(color) {
		return isLightSurface(color);
	}

	function relativeLuminance(color) {
		return luminanceOn(color);
	}

	// 按 WCAG 相对亮度比较黑白文字对比度，避免亮色底上白字偏淡
	function getReadableTextColor(color) {
		var luminance = relativeLuminance(color);
		var contrastWithBlack = (luminance + 0.05) / 0.05;
		var contrastWithWhite = 1.05 / (luminance + 0.05);
		return contrastWithBlack >= contrastWithWhite ? '#000000' : '#FFFFFF';
	}

	function contrastRatio(first, second) {
		return contrastOnValue(first, second);
	}

	// 从配色方案的色阶中选同色相文字色，必要时沿该色相调整明度以满足对比度
	function getThemeTextColor(background, shades, forceLight) {
		var lightText = forceLight || getReadableTextColor(background) === '#FFFFFF';
		var candidates = (shades || [])
			.map(function (value) {
				return { value: value, rgb: parseRgb(value) };
			})
			.filter(function (item) {
				return item.rgb;
			});
		if (!candidates.length) {
			return null;
		}
		var base = candidates[0];
		for (var i = 1; i < candidates.length; i += 1) {
			var lum = relativeLuminance(candidates[i].value);
			var baseLum = relativeLuminance(base.value);
			if (lightText ? lum > baseLum : lum < baseLum) {
				base = candidates[i];
			}
		}
		var hsl = rgbToHsl(base.rgb);
		var start = hsl[2];
		if (lightText && start >= 99) {
			start = 92;
		}
		if (!lightText && start <= 1) {
			start = 8;
		}
		var result = hslToHex(hsl[0], hsl[1], start);
		for (var step = 0; step <= 46; step += 2) {
			var lightness = lightText ? Math.min(92, start + step) : Math.max(8, start - step);
			result = hslToHex(hsl[0], hsl[1], lightness);
			if (contrastRatio(result, background) >= 4.5) {
				return result;
			}
		}
		return result;
	}

	function withAlpha(color, alpha) {
		var parsed = parseColorValue(color);
		if (!parsed) {
			return color;
		}
		return formatColorValue(parsed.rgb, alpha);
	}

	// 有主题色阶时优先使用同色相文字色；无外包配置时保留黑白兜底
	function getContrastText(color, shades, forceLight) {
		var lightText = forceLight || getReadableTextColor(color) === '#FFFFFF';
		return (
			getThemeTextColor(color, shades, forceLight) ||
			(lightText ? DARK_TEXT.strong : '#000000')
		);
	}

	function normalizeDarkText(value, background, shades) {
		var text = String(value || '').trim();
		var pure =
			/^#(?:fff(?:fff)?|000(?:000)?)$/i.test(text) ||
			/^rgba\(\s*255\s*,\s*255\s*,\s*255/.test(text) ||
			/^rgba\(\s*0\s*,\s*0\s*,\s*0/.test(text);
		if (shades && shades.length && pure) {
			return getThemeTextColor(background, shades) || value;
		}
		return !isLightColor(background) && /^#fff(?:fff)?$/i.test(text) ? DARK_TEXT.strong : value;
	}

	function isDarkHeaderText(value) {
		var text = String(value || '').trim();
		if (/^rgba\(\s*255\s*,\s*255\s*,\s*255/.test(text)) {
			return true;
		}
		if (/^rgba\(\s*0\s*,\s*0\s*,\s*0/.test(text)) {
			return false;
		}
		return isLightColor(text);
	}

	/* ------------------------------------------------------------------
	 * 角色解析：文字色与指示色都按"承载它们的表面"决定，不再复用品牌表面色
	 * ---------------------------------------------------------------- */

	// 解析 hex / rgb / rgba，返回 { rgb: [r, g, b], alpha }；无法识别时返回 null
	function parseColorValue(color) {
		var text = String(color == null ? '' : color).trim();
		if (!text) {
			return null;
		}
		if (text.charAt(0) === '#') {
			var hex = text.slice(1);
			if (hex.length === 3) {
				hex = hex
					.split('')
					.map(function (value) {
						return value + value;
					})
					.join('');
			}
			if (hex.length !== 6) {
				return null;
			}
			return {
				rgb: [
					parseInt(hex.slice(0, 2), 16),
					parseInt(hex.slice(2, 4), 16),
					parseInt(hex.slice(4, 6), 16),
				],
				alpha: 1,
			};
		}
		var match = text.match(
			/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i
		);
		if (!match) {
			return null;
		}
		return {
			rgb: [Number(match[1]), Number(match[2]), Number(match[3])],
			alpha: match[4] === undefined ? 1 : Number(match[4]),
		};
	}

	// 把 rgb 与不透明度写成 CSS 颜色值
	function formatColorValue(rgb, alpha) {
		var channels = rgb.map(function (channel) {
			return Math.max(0, Math.min(255, Math.round(channel)));
		});
		if (alpha === undefined || alpha >= 1) {
			return (
				'#' +
				channels
					.map(function (channel) {
						return ('0' + channel.toString(16)).slice(-2);
					})
					.join('')
					.toUpperCase()
			);
		}
		return 'rgba(' + channels.join(', ') + ', ' + alpha + ')';
	}

	// 相对亮度；半透明颜色先合成到背景上再计算
	function luminanceOn(color, backdrop) {
		var parsed = parseColorValue(color);
		if (!parsed) {
			return 0;
		}
		var rgb = parsed.rgb;
		if (parsed.alpha < 1) {
			var base = backdrop ? parseColorValue(backdrop) : null;
			if (base) {
				// 与浏览器一致：合成后按 8bit 取整再算亮度
				rgb = rgb.map(function (channel, index) {
					return Math.round(
						channel * parsed.alpha + base.rgb[index] * (1 - parsed.alpha)
					);
				});
			}
		}
		var channels = rgb.map(function (value) {
			var channel = value / 255;
			return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
		});
		return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
	}

	// 前景色在背景上的实际对比度；半透明前景按合成后的颜色计算
	function contrastOnValue(foreground, background) {
		if (!parseColorValue(foreground) || !parseColorValue(background)) {
			return 0;
		}
		var first = luminanceOn(foreground, background);
		var second = luminanceOn(background);
		return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
	}

	// 表面明暗按 WCAG 相对亮度判定（0.179 为界），与配色方案的亮暗预设一致
	function isLightSurface(color) {
		if (!parseColorValue(color)) {
			return false;
		}
		return luminanceOn(color, '#FFFFFF') > 0.179;
	}

	exports('themeColor', {
		DARK_TEXT: DARK_TEXT,
		parseRgb: parseRgb,
		hslToHex: hslToHex,
		rgbToHsl: rgbToHsl,
		isLightColor: isLightColor,
		relativeLuminance: relativeLuminance,
		contrastRatio: contrastRatio,
		getReadableTextColor: getReadableTextColor,
		getThemeTextColor: getThemeTextColor,
		withAlpha: withAlpha,
		getContrastText: getContrastText,
		normalizeDarkText: normalizeDarkText,
		isDarkHeaderText: isDarkHeaderText,
		parseColorValue: parseColorValue,
		formatColorValue: formatColorValue,
		luminanceOn: luminanceOn,
		contrastOnValue: contrastOnValue,
		isLightSurface: isLightSurface,
	});
});
