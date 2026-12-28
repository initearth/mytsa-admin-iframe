// CSS computed style 解析：把样式表规则与 CSS 变量合成为最终生效值
//
// 目标不是通用 CSS 引擎，而是覆盖本项目实际使用的写法：
// 1. 校验侧按压缩口径归一化产物 CSS（选择器无空格、声明用分号分隔）；
// 2. 颜色与尺寸几乎都通过 var() 引用主题变量；
// 3. color-mix() 只用于 "<颜色> N%, transparent" 这一种形式。
//
// 因此这里按"选择器精确匹配 + 变量链解析"求值，规则来源顺序在后写的覆盖在前写的，
// !important 声明优先于普通声明。

const VAR_PATTERN = /var\(/i;

/**
 * 归一化选择器：压缩空白，便于与压缩后的产物 CSS 对齐
 */
export function normalizeSelector(selector) {
	return String(selector || '')
		.replace(/\s*([>+~])\s*/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();
}

function parseDeclarations(body) {
	const declarations = [];
	let current = '';
	let depth = 0;
	let quote = null;

	const push = () => {
		const text = current.trim();
		current = '';
		if (!text) {
			return;
		}
		const colon = text.indexOf(':');
		if (colon === -1) {
			return;
		}
		const property = text.slice(0, colon).trim().toLowerCase();
		let value = text.slice(colon + 1).trim();
		const important = /!\s*important\s*$/i.test(value);
		if (important) {
			value = value.replace(/!\s*important\s*$/i, '').trim();
		}
		if (property) {
			declarations.push({ property, value, important });
		}
	};

	for (const char of body) {
		if (quote) {
			current += char;
			if (char === quote) {
				quote = null;
			}
			continue;
		}
		if (char === '"' || char === "'") {
			quote = char;
			current += char;
			continue;
		}
		if (char === '(') {
			depth += 1;
		} else if (char === ')') {
			depth -= 1;
		}
		if (char === ';' && depth === 0) {
			push();
			continue;
		}
		current += char;
	}
	push();
	return declarations;
}

function findBlockEnd(text, start) {
	let depth = 1;
	let index = start;
	let quote = null;
	while (index < text.length && depth > 0) {
		const char = text[index];
		if (quote) {
			if (char === quote) {
				quote = null;
			}
		} else if (char === '"' || char === "'") {
			quote = char;
		} else if (char === '{') {
			depth += 1;
		} else if (char === '}') {
			depth -= 1;
		}
		index += 1;
	}
	return index - 1;
}

function collectRules(text, start, end, media, rules) {
	let index = start;
	let prelude = '';
	while (index < end) {
		const char = text[index];
		if (char === '{') {
			const blockEnd = findBlockEnd(text, index + 1);
			const body = text.slice(index + 1, blockEnd);
			const selector = prelude.trim();
			prelude = '';
			index = blockEnd + 1;
			if (selector.startsWith('@')) {
				const lower = selector.toLowerCase();
				if (!lower.startsWith('@keyframes') && !lower.startsWith('@font-face')) {
					const condition = lower.startsWith('@media') ? selector : media;
					collectRules(body, 0, body.length, condition, rules);
				}
				continue;
			}
			if (selector) {
				rules.push({
					selectors: selector
						.split(',')
						.map((item) => normalizeSelector(item))
						.filter(Boolean),
					declarations: parseDeclarations(body),
					media,
				});
			}
			continue;
		}
		if (char === '}') {
			index += 1;
			continue;
		}
		prelude += char;
		index += 1;
	}
	return rules;
}

/**
 * 解析样式表，返回规则列表
 */
export function parseStylesheet(text) {
	const cleaned = String(text || '').replace(/\/\*[\s\S]*?\*\//g, '');
	return collectRules(cleaned, 0, cleaned.length, null, []);
}

function splitVarArguments(inner) {
	let depth = 0;
	let quote = null;
	for (let index = 0; index < inner.length; index += 1) {
		const char = inner[index];
		if (quote) {
			if (char === quote) {
				quote = null;
			}
			continue;
		}
		if (char === '"' || char === "'") {
			quote = char;
			continue;
		}
		if (char === '(') {
			depth += 1;
			continue;
		}
		if (char === ')') {
			depth -= 1;
			continue;
		}
		if (char === ',' && depth === 0) {
			return { name: inner.slice(0, index).trim(), fallback: inner.slice(index + 1).trim() };
		}
	}
	return { name: inner.trim(), fallback: null };
}

/**
 * 递归替换 var() 引用；变量缺失且无兜底时返回 null（对应计算值无效）
 */
export function resolveVars(value, vars, depth = 0) {
	if (depth > 16 || !VAR_PATTERN.test(value)) {
		return value;
	}
	let output = '';
	let index = 0;
	while (index < value.length) {
		const start = value.indexOf('var(', index);
		if (start === -1) {
			output += value.slice(index);
			break;
		}
		output += value.slice(index, start);
		let depthParen = 1;
		let cursor = start + 4;
		while (cursor < value.length && depthParen > 0) {
			if (value[cursor] === '(') {
				depthParen += 1;
			} else if (value[cursor] === ')') {
				depthParen -= 1;
			}
			cursor += 1;
		}
		const inner = value.slice(start + 4, cursor - 1);
		const { name, fallback } = splitVarArguments(inner);
		const resolved = Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : undefined;
		if (resolved !== undefined && resolved !== '') {
			output += resolveVars(String(resolved), vars, depth + 1);
		} else if (fallback !== null) {
			output += resolveVars(fallback, vars, depth + 1);
		} else {
			return null;
		}
		index = cursor;
	}
	return output;
}

/**
 * 取出匹配选择器的声明，按来源顺序与 !important 决定最终生效声明
 */
export function findDeclaration(rules, selector, property) {
	const target = normalizeSelector(selector);
	const candidates = [];
	for (const rule of rules) {
		if (!rule.selectors.includes(target)) {
			continue;
		}
		for (const declaration of rule.declarations) {
			if (declaration.property === property) {
				candidates.push(declaration);
			}
		}
	}
	if (!candidates.length) {
		return null;
	}
	const important = candidates.filter((item) => item.important);
	const pool = important.length ? important : candidates;
	return pool[pool.length - 1];
}

/**
 * 计算指定选择器上某属性的最终值（含 var() 链解析）
 */
export function computedStyle(rules, selector, property, vars) {
	const declaration = findDeclaration(rules, selector, property);
	if (!declaration) {
		return null;
	}
	const resolved = resolveVars(declaration.value, vars || {});
	if (resolved === null) {
		return null;
	}
	return resolved.trim();
}

/**
 * 收集 :root 上声明的自定义属性
 */
export function rootVariables(rules) {
	const variables = {};
	for (const rule of rules) {
		if (!rule.selectors.includes(':root')) {
			continue;
		}
		for (const declaration of rule.declarations) {
			if (declaration.property.startsWith('--')) {
				variables[declaration.property] = declaration.value.trim();
			}
		}
	}
	return variables;
}

/**
 * 解析 :root 自定义属性中的 var() 链，得到最终变量表
 */
export function resolveRootVariables(rules) {
	const raw = rootVariables(rules);
	const resolved = {};
	for (const [name, value] of Object.entries(raw)) {
		const result = resolveVars(value, { ...raw, ...resolved });
		resolved[name] = result === null ? '' : result.trim();
	}
	return resolved;
}
