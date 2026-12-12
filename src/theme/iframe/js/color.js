// 中国传统色参考页：兼容 chinese-colors.json 的对象数组与旧版压缩字符串
(function () {
	var DATA_URL = '../api/chinese-colors.json';
	var search = document.getElementById('color-search');
	var copyButton = document.getElementById('color-copy');
	var clearButton = document.getElementById('color-clear');
	var filterSelect = document.getElementById('color-filter');
	var sortSelect = document.getElementById('color-sort');
	var count = document.getElementById('color-count');
	var stats = document.getElementById('color-stats');
	var preview = document.getElementById('color-preview');
	var grid = document.getElementById('color-grid');

	if (!search || !copyButton || !count || !preview || !grid) {
		return;
	}

	var FAMILIES = [
		{ key: 'red', label: '红' },
		{ key: 'orange', label: '橙' },
		{ key: 'yellow', label: '黄' },
		{ key: 'green', label: '绿' },
		{ key: 'cyan', label: '青' },
		{ key: 'blue', label: '蓝' },
		{ key: 'purple', label: '紫' },
		{ key: 'pink', label: '粉' },
		{ key: 'gray', label: '灰' },
		{ key: 'white', label: '白' },
		{ key: 'black', label: '黑' },
	];
	var state = {
		colors: [],
		selected: null,
		keyword: '',
		family: 'all',
		order: 'default',
	};

	function escapeHtml(value) {
		return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
			return {
				'&': '&amp;',
				'<': '&lt;',
				'>': '&gt;',
				'"': '&quot;',
				"'": '&#39;',
			}[character];
		});
	}

	function clamp(value, min, max) {
		return Math.min(max, Math.max(min, value));
	}

	function hexToRgb(hex) {
		var value = parseInt(hex, 16);
		return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
	}

	function rgbToHex(rgb) {
		return (
			'#' +
			rgb
				.map(function (value) {
					var part = clamp(Math.round(Number(value)), 0, 255).toString(16);
					return part.length === 1 ? '0' + part : part;
				})
				.join('')
		);
	}

	function rgbToCmyk(rgb) {
		var r = rgb[0] / 255;
		var g = rgb[1] / 255;
		var b = rgb[2] / 255;
		var k = 1 - Math.max(r, g, b);
		if (k === 1) {
			return [0, 0, 0, 100];
		}
		return [
			Math.round(((1 - r - k) / (1 - k)) * 100),
			Math.round(((1 - g - k) / (1 - k)) * 100),
			Math.round(((1 - b - k) / (1 - k)) * 100),
			Math.round(k * 100),
		];
	}

	function rgbToHsl(rgb) {
		var r = rgb[0] / 255;
		var g = rgb[1] / 255;
		var b = rgb[2] / 255;
		var max = Math.max(r, g, b);
		var min = Math.min(r, g, b);
		var delta = max - min;
		var hue = 0;
		var saturation = 0;
		var lightness = (max + min) / 2;

		if (delta !== 0) {
			saturation = delta / (1 - Math.abs(2 * lightness - 1));
			if (max === r) {
				hue = ((g - b) / delta) % 6;
			} else if (max === g) {
				hue = (b - r) / delta + 2;
			} else {
				hue = (r - g) / delta + 4;
			}
			hue *= 60;
			if (hue < 0) {
				hue += 360;
			}
		}

		return { h: hue, s: saturation, l: lightness };
	}

	function relativeLuminance(hex) {
		var channels = hexToRgb(hex).map(function (value) {
			var channel = value / 255;
			return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
		});
		return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
	}

	function contrastRatio(first, second) {
		var firstLuminance = relativeLuminance(first);
		var secondLuminance = relativeLuminance(second);
		return (
			(Math.max(firstLuminance, secondLuminance) + 0.05) /
			(Math.min(firstLuminance, secondLuminance) + 0.05)
		);
	}

	function foreground(hex) {
		return contrastRatio(hex, '#20222A') >= contrastRatio(hex, '#FFFFFF')
			? '#20222A'
			: '#FFFFFF';
	}

	function mixHex(hex, target, ratio) {
		var source = hexToRgb(hex);
		var destination = hexToRgb(target.replace(/^#/, ''));
		return source.map(function (value, index) {
			return Math.round(value + (destination[index] - value) * ratio);
		});
	}

	function toneList(hex) {
		return [
			{ label: '浅 2', value: rgbToHex(mixHex(hex, 'FFFFFF', 0.6)) },
			{ label: '浅 1', value: rgbToHex(mixHex(hex, 'FFFFFF', 0.3)) },
			{ label: '原色', value: '#' + hex },
			{ label: '深 1', value: rgbToHex(mixHex(hex, '000000', 0.3)) },
			{ label: '深 2', value: rgbToHex(mixHex(hex, '000000', 0.6)) },
		];
	}

	function validNumbers(value, length) {
		return (
			Array.isArray(value) &&
			value.length === length &&
			value.every(function (item) {
				return isFinite(Number(item));
			})
		);
	}

	function makeColor(name, pinyin, hex, rgb, cmyk) {
		var normalized = String(hex || '')
			.trim()
			.replace(/^#/, '')
			.toUpperCase();
		if (!/^[0-9A-F]{6}$/.test(normalized)) {
			return null;
		}

		var rgbValue = validNumbers(rgb, 3)
			? rgb.map(function (value) {
					return clamp(Math.round(Number(value)), 0, 255);
				})
			: hexToRgb(normalized);
		var cmykValue = validNumbers(cmyk, 4)
			? cmyk.map(function (value) {
					return clamp(Math.round(Number(value)), 0, 100);
				})
			: rgbToCmyk(rgbValue);

		return {
			name: String(name || '未命名色'),
			pinyin: String(pinyin || ''),
			hex: normalized,
			rgb: rgbValue,
			cmyk: cmykValue,
		};
	}

	function parseColors(source) {
		var result = [];
		if (Array.isArray(source)) {
			source.forEach(function (item) {
				if (!item || typeof item !== 'object') {
					return;
				}
				var color = makeColor(
					item.name,
					item.pinyin,
					item.hex,
					item.RGB || item.rgb,
					item.CMYK || item.cmyk
				);
				if (color) {
					result.push(color);
				}
			});
		} else {
			String(source || '')
				.split(';')
				.forEach(function (row) {
					var parts = row.split(',');
					if (parts.length < 3) {
						return;
					}
					var color = makeColor(parts[0], parts[1], parts[2].trim());
					if (color) {
						result.push(color);
					}
				});
		}
		result.forEach(function (color, index) {
			color.index = index;
		});
		return result;
	}

	function familyKey(color) {
		var hsl = rgbToHsl(hexToRgb(color.hex));
		if (hsl.l >= 0.94) {
			return 'white';
		}
		if (hsl.l <= 0.1) {
			return 'black';
		}
		if (hsl.s <= 0.12) {
			return 'gray';
		}
		if (hsl.h < 15 || hsl.h >= 345) {
			return 'red';
		}
		if (hsl.h < 45) {
			return 'orange';
		}
		if (hsl.h < 70) {
			return 'yellow';
		}
		if (hsl.h < 160) {
			return 'green';
		}
		if (hsl.h < 200) {
			return 'cyan';
		}
		if (hsl.h < 250) {
			return 'blue';
		}
		if (hsl.h < 290) {
			return 'purple';
		}
		return 'pink';
	}

	function familyLabel(key) {
		for (var index = 0; index < FAMILIES.length; index += 1) {
			if (FAMILIES[index].key === key) {
				return FAMILIES[index].label;
			}
		}
		return '其他';
	}

	function familyCounts() {
		var counts = {};
		state.colors.forEach(function (color) {
			var key = familyKey(color);
			counts[key] = (counts[key] || 0) + 1;
		});
		return counts;
	}

	function matchesKeyword(color, keyword) {
		if (!keyword) {
			return true;
		}
		var fields = [
			color.name,
			color.pinyin,
			color.hex,
			'#' + color.hex,
			color.rgb.join(', '),
			color.cmyk.join(', '),
		];
		return fields.some(function (field) {
			return String(field).toLowerCase().indexOf(keyword) >= 0;
		});
	}

	function valueCell(label, value) {
		return '<div><em>' + label + '</em><code>' + escapeHtml(value) + '</code></div>';
	}

	function renderPreview(color) {
		var tones = toneList(color.hex)
			.map(function (tone) {
				return (
					'<div class="color-tone" style="background:' +
					tone.value +
					';color:' +
					foreground(tone.value.replace(/^#/, '')) +
					'"><span>' +
					tone.label +
					'</span></div>'
				);
			})
			.join('');
		var family = familyLabel(familyKey(color));

		preview.innerHTML =
			'<div class="color-hero" style="--swatch:#' +
			color.hex +
			';--on-swatch:' +
			foreground(color.hex) +
			'">' +
			'<div class="color-hero-swatch">' +
			'<span class="color-hero-tag">' +
			escapeHtml(family) +
			'</span>' +
			'<strong>' +
			escapeHtml(color.name) +
			'</strong>' +
			'<span>' +
			escapeHtml(color.pinyin.toUpperCase()) +
			'</span>' +
			'</div>' +
			'<div class="color-hero-body">' +
			'<div class="color-hero-hex"><em>HEX</em><code>#' +
			color.hex +
			'</code></div>' +
			'<div class="color-tone-title">明度参考（由当前色值计算）</div>' +
			'<div class="color-tones">' +
			tones +
			'</div>' +
			'<div class="color-values">' +
			valueCell('HEX', '#' + color.hex) +
			valueCell('RGB', 'rgb(' + color.rgb.join(', ') + ')') +
			valueCell('CMYK', 'cmyk(' + color.cmyk.join(', ') + ')') +
			valueCell('拼音', color.pinyin.toUpperCase() || '—') +
			valueCell('色系', family) +
			valueCell('序号', String(color.index + 1)) +
			'</div>' +
			'<div class="color-hero-actions">' +
			'<button class="layui-btn layui-btn-sm" type="button" data-copy="hex" data-label="复制 HEX">复制 HEX</button>' +
			'<button class="layui-btn layui-btn-sm layui-btn-primary" type="button" data-copy="rgb" data-label="复制 RGB">复制 RGB</button>' +
			'<button class="layui-btn layui-btn-sm layui-btn-primary" type="button" data-copy="cmyk" data-label="复制 CMYK">复制 CMYK</button>' +
			'</div>' +
			'</div>' +
			'</div>';
	}

	function renderFilterOptions() {
		if (!filterSelect) {
			return;
		}
		var counts = familyCounts();
		var current = filterSelect.value || 'all';
		var options = ['<option value="all">全部色系 ' + state.colors.length + '</option>'];
		FAMILIES.forEach(function (family) {
			if (counts[family.key]) {
				options.push(
					'<option value="' +
						family.key +
						'">' +
						family.label +
						' ' +
						counts[family.key] +
						'</option>'
				);
			}
		});
		filterSelect.innerHTML = options.join('');
		filterSelect.value = current === 'all' || counts[current] ? current : 'all';
		state.family = filterSelect.value;
	}

	function renderGrid() {
		var keyword = state.keyword.trim().toLowerCase().replace(/^#/, '');
		var visible = state.colors.filter(function (color) {
			if (state.family !== 'all' && familyKey(color) !== state.family) {
				return false;
			}
			return matchesKeyword(color, keyword);
		});

		if (state.order === 'hue') {
			visible.sort(function (first, second) {
				return rgbToHsl(hexToRgb(first.hex)).h - rgbToHsl(hexToRgb(second.hex)).h;
			});
		} else if (state.order === 'light') {
			visible.sort(function (first, second) {
				return relativeLuminance(first.hex) - relativeLuminance(second.hex);
			});
		} else if (state.order === 'name') {
			visible.sort(function (first, second) {
				return (
					first.pinyin.localeCompare(second.pinyin) ||
					first.name.localeCompare(second.name, 'zh-CN')
				);
			});
		} else {
			visible.sort(function (first, second) {
				return first.index - second.index;
			});
		}

		count.textContent =
			keyword || state.family !== 'all'
				? '显示 ' + visible.length + ' / ' + state.colors.length + ' 色'
				: '共 ' + state.colors.length + ' 色';
		if (stats) {
			stats.textContent =
				state.colors.length + ' 色 · ' + Object.keys(familyCounts()).length + ' 个色系';
		}

		var fragment = document.createDocumentFragment();
		visible.forEach(function (color) {
			var card = document.createElement('button');
			card.type = 'button';
			card.className =
				'color-card' +
				(state.selected && state.selected.index === color.index ? ' is-active' : '');
			card.setAttribute('data-index', color.index);
			card.setAttribute('aria-label', color.name + ' #' + color.hex);
			card.innerHTML =
				'<div class="color-card-swatch" style="--swatch:#' +
				color.hex +
				';--on-swatch:' +
				foreground(color.hex) +
				'"><code>#' +
				color.hex +
				'</code></div>' +
				'<div class="color-card-meta"><strong>' +
				escapeHtml(color.name) +
				'</strong><span>' +
				escapeHtml(color.pinyin.toUpperCase()) +
				'</span></div>';
			fragment.appendChild(card);
		});

		if (!visible.length) {
			var empty = document.createElement('div');
			empty.className = 'color-empty';
			empty.textContent = '没有匹配的色卡，试试其他关键词或色系';
			fragment.appendChild(empty);
		}

		grid.innerHTML = '';
		grid.appendChild(fragment);
		return visible;
	}

	function selectColor(index) {
		var color = state.colors.filter(function (item) {
			return item.index === index;
		})[0];
		if (!color) {
			return;
		}
		state.selected = color;
		renderPreview(color);
		Array.prototype.forEach.call(grid.querySelectorAll('.color-card'), function (card) {
			card.classList.toggle(
				'is-active',
				Number(card.getAttribute('data-index')) === color.index
			);
		});
	}

	function applyFilters() {
		var visible = renderGrid();
		var stillVisible =
			state.selected &&
			visible.some(function (color) {
				return color.index === state.selected.index;
			});
		if (stillVisible) {
			return;
		}
		if (visible.length) {
			selectColor(visible[0].index);
			return;
		}
		state.selected = null;
		preview.innerHTML = '<div class="color-preview-loading">没有匹配的色卡</div>';
	}

	function copyText(text) {
		if (navigator.clipboard && window.isSecureContext) {
			return navigator.clipboard.writeText(text);
		}
		return new Promise(function (resolve, reject) {
			var textarea = document.createElement('textarea');
			textarea.value = text;
			textarea.style.position = 'fixed';
			textarea.style.opacity = '0';
			document.body.appendChild(textarea);
			textarea.select();
			try {
				document.execCommand('copy');
				resolve();
			} catch (error) {
				reject(error);
			} finally {
				document.body.removeChild(textarea);
			}
		});
	}

	function flashCopy(button, label, success) {
		if (!button) {
			return;
		}
		var original = label || button.getAttribute('data-label') || button.textContent;
		button.textContent = success ? '已复制' : '复制失败';
		setTimeout(function () {
			button.textContent = original;
		}, 1200);
	}

	function copyValue(kind, button) {
		var color = state.selected;
		if (!color) {
			return;
		}
		var text =
			kind === 'rgb'
				? 'rgb(' + color.rgb.join(', ') + ')'
				: kind === 'cmyk'
					? 'cmyk(' + color.cmyk.join(', ') + ')'
					: '#' + color.hex;
		var label = button && (button.getAttribute('data-label') || button.textContent);
		copyText(text)
			.then(function () {
				flashCopy(button, label, true);
			})
			.catch(function () {
				flashCopy(button, label, false);
			});
	}

	search.addEventListener('input', function () {
		state.keyword = search.value;
		applyFilters();
	});

	if (filterSelect) {
		filterSelect.addEventListener('change', function () {
			state.family = filterSelect.value;
			applyFilters();
		});
	}

	if (sortSelect) {
		sortSelect.addEventListener('change', function () {
			state.order = sortSelect.value;
			applyFilters();
		});
	}

	grid.addEventListener('click', function (event) {
		var card = event.target.closest('.color-card');
		if (card) {
			selectColor(Number(card.getAttribute('data-index')));
		}
	});

	preview.addEventListener('click', function (event) {
		var button = event.target.closest('[data-copy]');
		if (button) {
			copyValue(button.getAttribute('data-copy'), button);
		}
	});

	copyButton.addEventListener('click', function () {
		copyValue('hex', this);
	});

	if (clearButton) {
		clearButton.addEventListener('click', function () {
			search.value = '';
			state.keyword = '';
			if (filterSelect) {
				filterSelect.value = 'all';
				state.family = 'all';
			}
			if (sortSelect) {
				sortSelect.value = 'default';
				state.order = 'default';
			}
			applyFilters();
		});
	}

	fetch(DATA_URL)
		.then(function (response) {
			if (!response.ok) {
				throw new Error('HTTP ' + response.status);
			}
			return response.json();
		})
		.then(function (source) {
			state.colors = parseColors(source);
			if (!state.colors.length) {
				throw new Error('empty colors');
			}
			renderFilterOptions();
			applyFilters();
		})
		.catch(function () {
			count.textContent = '色卡加载失败';
			if (stats) {
				stats.textContent = '加载失败';
			}
			preview.innerHTML = '<div class="color-preview-loading">色卡加载失败，请刷新重试</div>';
			grid.innerHTML = '<div class="color-empty">色卡加载失败，请刷新重试</div>';
		});
})();
