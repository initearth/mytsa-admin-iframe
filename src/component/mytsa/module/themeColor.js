// 主题配色纯函数：不依赖 DOM，便于独立测试与复用
layui.define(function (exports) {
	'use strict';

	var DARK_TEXT = {
		strong: 'rgba(255, 255, 255, 0.8)',
		body: 'rgba(255, 255, 255, 0.7)',
		muted: 'rgba(255, 255, 255, 0.65)',
		disabled: 'rgba(255, 255, 255, 0.3)',
	};

	function parseRgb(color) {
		var hex = String(color || '').replace('#', '');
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
		return [
			parseInt(hex.slice(0, 2), 16),
			parseInt(hex.slice(2, 4), 16),
			parseInt(hex.slice(4, 6), 16),
		];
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

	function randomInt(min, max) {
		return Math.floor(Math.random() * (max - min + 1)) + min;
	}

	function isLightColor(color) {
		var rgb = parseRgb(color);
		if (!rgb) {
			return false;
		}
		return rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 160;
	}

	// 按 WCAG 相对亮度比较黑白文字对比度，避免亮色底上白字偏淡
	function getReadableTextColor(color) {
		var rgb = parseRgb(color);
		if (!rgb) {
			return '#FFFFFF';
		}
		var channels = rgb.map(function (value) {
			var channel = value / 255;
			return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
		});
		var luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
		var contrastWithBlack = (luminance + 0.05) / 0.05;
		var contrastWithWhite = 1.05 / (luminance + 0.05);
		return contrastWithBlack >= contrastWithWhite ? '#000000' : '#FFFFFF';
	}

	// 暗底上的对比文字使用 Layui 的 .8 白，避免纯白过硬
	function getContrastText(color) {
		return getReadableTextColor(color) === '#FFFFFF' ? DARK_TEXT.strong : '#000000';
	}

	function normalizeDarkText(value, background) {
		var text = String(value || '').trim();
		return !isLightColor(background) && /^#fff(?:fff)?$/i.test(text) ? DARK_TEXT.strong : value;
	}

	function isDarkHeaderText(value) {
		var text = String(value || '').trim();
		return /^#fff(?:fff)?$/i.test(text) || /^rgba\(\s*255\s*,\s*255\s*,\s*255/.test(text);
	}

	// 随机配色方案：同一色相派生六位置，保证侧栏/主色/LOGO/头部/顶栏文字/标签栏协调且可读
	function buildRandomPalette(previousColor) {
		var previous = String(previousColor || '').toUpperCase();
		var hue = randomInt(0, 359);
		var saturation = randomInt(56, 70);
		var mainLight = randomInt(44, 52);
		var selected = hslToHex(hue, saturation, mainLight);

		// 与上一次主色重复时，按较大步长换色相，避免连点随机变化不明显
		var guard = 0;
		while (selected === previous && guard < 6) {
			hue = (hue + randomInt(37, 97)) % 360;
			selected = hslToHex(hue, saturation, mainLight);
			guard++;
		}

		var headerLight = randomInt(28, 36);
		var sideLight = randomInt(18, 26);
		var logoLight = Math.max(mainLight - randomInt(10, 16), 30);

		var header = hslToHex(hue, Math.max(saturation - 6, 42), headerLight);
		var side = hslToHex(hue, randomInt(32, 48), sideLight);
		var logo = hslToHex(hue, saturation, logoLight);
		var tab = hslToHex(hue, randomInt(46, 56), randomInt(94, 97));
		var headerText = getReadableTextColor(header);

		// 由浅到深的完整色阶，去重后写入
		var seen = {};
		var shades = [
			tab,
			hslToHex(hue, Math.min(saturation + 6, 78), 88),
			hslToHex(hue, saturation, Math.min(mainLight + 10, 62)),
			selected,
			header,
			side,
		].filter(function (color) {
			var key = String(color).toUpperCase();
			if (seen[key]) {
				return false;
			}
			seen[key] = true;
			return true;
		});

		return {
			id: 'random-' + Date.now(),
			label: '随机',
			side: side,
			selected: selected,
			logo: logo,
			header: header,
			headerText: headerText,
			tab: tab,
			shades: shades,
		};
	}

	exports('themeColor', {
		DARK_TEXT: DARK_TEXT,
		parseRgb: parseRgb,
		hslToHex: hslToHex,
		isLightColor: isLightColor,
		getReadableTextColor: getReadableTextColor,
		getContrastText: getContrastText,
		normalizeDarkText: normalizeDarkText,
		isDarkHeaderText: isDarkHeaderText,
		buildRandomPalette: buildRandomPalette,
	});
});
