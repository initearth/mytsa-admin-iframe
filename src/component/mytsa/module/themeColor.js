// 主题配色纯函数：解析 hex / rgb / rgba 并按 WCAG 相对亮度判断表面明暗
layui.define(function (exports) {
	'use strict';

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

	// 表面明暗按 WCAG 相对亮度判定（0.179 为界），与配色方案的亮暗预设一致
	function isLightSurface(color) {
		if (!parseColorValue(color)) {
			return false;
		}
		return luminanceOn(color, '#FFFFFF') > 0.179;
	}

	function isLightColor(color) {
		return isLightSurface(color);
	}

	function withAlpha(color, alpha) {
		var parsed = parseColorValue(color);
		if (!parsed) {
			return color;
		}
		return formatColorValue(parsed.rgb, alpha);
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

	exports('themeColor', {
		isLightColor: isLightColor,
		withAlpha: withAlpha,
		isDarkHeaderText: isDarkHeaderText,
	});
});
