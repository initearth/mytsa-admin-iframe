// 中国传统色参考页：色卡数据来自 hag.cc/colors.json，压缩为 name,pinyin,hex;... 字符串
(function () {
	var DATA_URL = '../api/chinese-colors.json';
	var search = document.getElementById('color-search');
	var copyButton = document.getElementById('color-copy');
	var count = document.getElementById('color-count');
	var preview = document.getElementById('color-preview');
	var grid = document.getElementById('color-grid');

	if (!search || !copyButton || !count || !preview || !grid) {
		return;
	}

	var state = { colors: [], selectedIndex: -1, keyword: '' };

	function parseColors(source) {
		return String(source || '')
			.split(';')
			.map(function (row) {
				return row.split(',');
			})
			.filter(function (parts) {
				return parts.length >= 3 && /^[0-9A-F]{6}$/i.test(parts[2]);
			})
			.map(function (parts) {
				return {
					name: parts[0],
					pinyin: parts[1],
					hex: parts[2].toUpperCase(),
				};
			});
	}

	function hexToRgb(hex) {
		var value = parseInt(hex, 16);
		return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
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

	function foreground(hex) {
		var rgb = hexToRgb(hex);
		var lightness = (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000 / 255;
		return lightness > 0.62 ? '#20222A' : '#FFFFFF';
	}

	function renderPreview(color) {
		var rgb = hexToRgb(color.hex);
		var cmyk = rgbToCmyk(rgb);
		preview.innerHTML =
			'<div class="color-preview-swatch" style="background:#' +
			color.hex +
			';color:' +
			foreground(color.hex) +
			'">' +
			'<strong>' +
			color.name +
			'</strong><span>' +
			color.pinyin.toUpperCase() +
			'</span></div>' +
			'<div class="color-preview-meta">' +
			'<div class="color-values">' +
			'<div><em>HEX</em><code>#' +
			color.hex +
			'</code></div>' +
			'<div><em>RGB</em><code>' +
			rgb.join(', ') +
			'</code></div>' +
			'<div><em>CMYK</em><code>' +
			cmyk.join(', ') +
			'</code></div>' +
			'<div><em>拼音</em><code>' +
			color.pinyin.toUpperCase() +
			'</code></div>' +
			'</div></div>';
	}

	function renderGrid() {
		var keyword = state.keyword.trim().toLowerCase().replace(/^#/, '');
		var visible = state.colors.filter(function (color) {
			return (
				!keyword ||
				color.name.toLowerCase().indexOf(keyword) >= 0 ||
				color.pinyin.toLowerCase().indexOf(keyword) >= 0 ||
				color.hex.toLowerCase().indexOf(keyword) >= 0
			);
		});
		count.textContent = keyword
			? '显示 ' + visible.length + ' / ' + state.colors.length + ' 色'
			: '共 ' + state.colors.length + ' 色';

		var fragment = document.createDocumentFragment();
		visible.forEach(function (color) {
			var index = state.colors.indexOf(color);
			var card = document.createElement('button');
			card.type = 'button';
			card.className = 'color-card' + (index === state.selectedIndex ? ' is-active' : '');
			card.setAttribute('data-index', index);
			card.setAttribute('aria-label', color.name + ' #' + color.hex);
			card.innerHTML =
				'<div class="color-card-swatch" style="background:#' +
				color.hex +
				'"></div>' +
				'<div class="color-card-meta"><span>' +
				color.name +
				'</span><span>' +
				color.pinyin.toUpperCase() +
				'</span><code>#' +
				color.hex +
				'</code></div>';
			fragment.appendChild(card);
		});
		if (!visible.length) {
			var empty = document.createElement('div');
			empty.className = 'color-empty';
			empty.textContent = '没有匹配的中国传统色';
			fragment.appendChild(empty);
		}
		grid.innerHTML = '';
		grid.appendChild(fragment);
	}

	function selectColor(index) {
		var color = state.colors[index];
		if (!color) {
			return;
		}
		state.selectedIndex = index;
		renderPreview(color);
		Array.prototype.forEach.call(grid.querySelectorAll('.color-card'), function (card) {
			card.classList.toggle('is-active', Number(card.getAttribute('data-index')) === index);
		});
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

	search.addEventListener('input', function () {
		state.keyword = search.value;
		renderGrid();
	});

	grid.addEventListener('click', function (event) {
		var card = event.target.closest('.color-card');
		if (card) {
			selectColor(Number(card.getAttribute('data-index')));
		}
	});

	copyButton.addEventListener('click', function () {
		var color = state.colors[state.selectedIndex];
		if (!color) {
			return;
		}
		copyText('#' + color.hex)
			.then(function () {
				copyButton.textContent = '已复制';
				setTimeout(function () {
					copyButton.textContent = '复制 HEX';
				}, 1200);
			})
			.catch(function () {
				copyButton.textContent = '复制失败';
				setTimeout(function () {
					copyButton.textContent = '复制 HEX';
				}, 1200);
			});
	});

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
			renderGrid();
			selectColor(0);
		})
		.catch(function () {
			count.textContent = '色卡加载失败';
			grid.innerHTML = '<div class="color-empty">色卡加载失败，请刷新重试</div>';
		});
})();
