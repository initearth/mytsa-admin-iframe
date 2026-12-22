# 配置说明

站点、菜单、标签页、主题与皮肤配置集中在 `src/api/mytsa.config.json`。数据分别存放于 `src/api/menu.json`、`src/api/colors.json`、`src/api/colors.fallback.json`、`src/api/layouts.json`、`src/api/skins.json`，由 `mytsa.config.json` 中的数据源字段引用。

## mytsa.config.json

| 字段    | 类型     | 说明                   |
| ------- | -------- | ---------------------- |
| `site`  | `Object` | 站点信息               |
| `logo`  | `Object` | LOGO 与标题            |
| `menu`  | `Object` | 菜单加载配置           |
| `tab`   | `Object` | 标签页配置             |
| `theme` | `Object` | 主题模式与数据源配置   |
| `other` | `Object` | 首屏等待时间与站点链接 |

### site

| 字段    | 类型     | 默认      | 说明                                           |
| ------- | -------- | --------- | ---------------------------------------------- |
| `scope` | `string` | `default` | 站点标识，用于同源多站点间的本地存储与主题隔离 |

`site.scope` 作为 localStorage / sessionStorage 的 key 前缀（`mytsa:<scope>:`），并通过 `mytsa_scope` 查询参数传递给 iframe 子页，确保子页读取同一站点的主题缓存。

### logo

| 字段    | 类型     | 说明                                 |
| ------- | -------- | ------------------------------------ |
| `title` | `string` | 站点标题，显示在 LOGO 旁与浏览器标签 |
| `image` | `string` | LOGO 图片路径（相对 `panel.html`）   |

### menu

| 字段        | 类型      | 默认    | 说明                                 |
| ----------- | --------- | ------- | ------------------------------------ |
| `data`      | `string`  | —       | 菜单数据源 URL，默认 `api/menu.json` |
| `method`    | `string`  | `GET`   | 请求方法                             |
| `accordion` | `boolean` | `true`  | 是否手风琴模式（同级只展开一个）     |
| `collapse`  | `boolean` | `false` | 是否默认折叠侧栏                     |
| `select`    | `string`  | —       | 默认选中的菜单 id                    |
| `async`     | `boolean` | `true`  | 是否异步加载菜单数据                 |

菜单通过 `layui.request`（项目自有 axios 实例）加载，受控 API 路径自动携带双凭据。

### tab

| 字段        | 类型      | 默认   | 说明                                     |
| ----------- | --------- | ------ | ---------------------------------------- |
| `keepState` | `boolean` | `true` | 切换标签时是否保留 iframe 状态（不刷新） |
| `session`   | `boolean` | `true` | 是否在 sessionStorage 中保存标签会话     |
| `max`       | `number`  | `30`   | 标签页数量上限，`false` 表示不限制       |
| `index`     | `Object`  | —      | 首页标签配置                             |

`tab.index` 字段：

| 字段    | 类型     | 说明                     |
| ------- | -------- | ------------------------ |
| `id`    | `string` | 首页标签 id              |
| `type`  | `string` | 打开方式，固定 `_iframe` |
| `href`  | `string` | 首页 URL                 |
| `title` | `string` | 首页标题                 |

### theme

| 字段           | 类型     | 默认    | 说明                                   |
| -------------- | -------- | ------- | -------------------------------------- |
| `defaultMode`  | `string` | `light` | 默认主题模式 id                        |
| `defaultColor` | `string` | `0`     | 默认配色方案 id                        |
| `modes`        | `Array`  | —       | 主题模式列表                           |
| `colors`       | `Object` | —       | 配色数据加载配置                       |
| `layouts`      | `Object` | —       | 侧栏、顶栏、标签栏与 LOGO 预设加载配置 |
| `skins`        | `Object` | —       | 皮肤数据加载配置                       |

`theme.modes` 每项包含 `id`（`light` / `dark`）、`label`（显示名称）与 `mode`（`light` / `dark`）。

三个数据源配置结构一致：

| 字段     | 类型     | 说明                                                                       |
| -------- | -------- | -------------------------------------------------------------------------- |
| `data`   | `string` | 数据源 URL，分别是 `api/colors.json`、`api/layouts.json`、`api/skins.json` |
| `method` | `string` | 请求方法，默认 `GET`                                                       |

数据源均为本地 JSON 时可替换为后端接口；配色加载失败时读取 `src/api/colors.fallback.json` 中的兜底配色与默认区域色。`admin.getConfiguration()` 返回本次加载的 `mytsa.config` 配置（未加载时为空对象），供业务模块直接读取站点配置。

### other

| 字段               | 类型     | 默认   | 说明                              |
| ------------------ | -------- | ------ | --------------------------------- |
| `keepLoad`         | `number` | `3000` | 首屏 loading 最长等待时间（毫秒） |
| `links.repository` | `string` | —      | 仓库地址                          |
| `links.preview`    | `string` | —      | 在线预览地址                      |

## colors.json

配色数据为数组，每组方案的所有配色角色显式写死，运行时不做对比度改写。当前 9 组方案：知予白、高级黑、拂晓蓝、极客蓝、极光绿、酱紫色、火山红、日暮橙、薄暮蓝，默认方案为「知予白」。

| 分组                           | 字段                                                             | 类型            | 说明                                                                     |
| ------------------------------ | ---------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------ |
| 顶层                           | `id` / `label`                                                   | `string`        | 方案 id 与名称                                                           |
| 顶层                           | `primary`                                                        | `string`        | 品牌表面色，写入 `--global-selected-color`、`--tsa-surface` 等           |
| 顶层                           | `accent`                                                         | `string`        | `primary` 的 RGB 反色，写入 `--global-accent-color`，用于面板标题与角标  |
| 顶层                           | `indicator`                                                      | `string`        | 品牌表面上的可读指示色，写入 `--tsa-indicator`                           |
| 顶层                           | `first` ~ `tenth`                                                | `string`        | 十色色阶，依次写入 `--global-color-1` ~ `--global-color-10`              |
| `global`                       | `bg` / `text`                                                    | `string`        | 设置面板配色方案色块的背景色与文字色                                     |
| `global`                       | `shades`                                                         | `Array<string>` | 色阶数组                                                                 |
| `header`                       | `bg` / `text` / `hrefText` / `indicator`                         | `string`        | 顶栏背景、文字、链接文字与指示色                                         |
| `header.switch`                | `fg` / `border` / `thumb` / `onBg`                               | `string`        | 顶栏明暗开关的文字、边框、滑块与开态背景色，写入 `--tsa-header-switch-*` |
| `header.switch.light` / `dark` | `fg` / `border` / `thumb` / `onBg`                               | `string`        | 亮色 / 暗色顶栏预设下的开关配色                                          |
| `header.light` / `header.dark` | `text` / `hrefText` / `indicator`                                | `string`        | 亮色 / 暗色顶栏的文字、链接与指示色                                      |
| `logo`                         | `bg` / `text`                                                    | `string`        | LOGO 背景与文字                                                          |
| `logo.light` / `logo.dark`     | `text`                                                           | `string`        | 亮色 / 暗色 LOGO 的文字色                                                |
| `tabs`                         | `bg` / `text` / `checked` / `indicator`                          | `string`        | 标签栏背景、文字、选中标签文字与指示色                                   |
| `tabs.light` / `tabs.dark`     | `text` / `checked` / `indicator`                                 | `string`        | 亮色 / 暗色标签栏的文字、选中文字与指示色                                |
| `side`                         | `bg` / `text` / `menuText` / `hrefText` / `indicator`            | `string`        | 侧栏背景、文字、菜单文字、链接文字与指示色                               |
| `side.light` / `side.dark`     | `text` / `menuText` / `hrefText` / `indicator`                   | `string`        | 亮色 / 暗色侧栏的文字、菜单、链接与指示色                                |
| `body`                         | `bg` / `cardBg`                                                  | `string`        | 内容区背景与卡片皮肤态背景                                               |
| `roles`                        | `selectedText` / `selectedFg` / `contentText` / `indicatorPanel` | `string`        | 主按钮文字、正文文字与右侧面板指示色                                     |

除「知予白」外，其余 8 组方案的顶层 `header.switch` 统一采用白色系 `rgba(255, 255, 255, 0.85)`；「知予白」因顶栏为浅色，顶层开关采用深色系。切换亮色 / 暗色 / 主色顶栏预设时，分别取 `header.switch.light` / `header.switch.dark` / `header.switch`。

## layouts.json

布局预设为对象，包含 `side` / `header` / `tabs` / `logo` 四个数组，每区提供 `light`、`dark`、`primary` 三个预设：

```json
{
	"side": [
		{
			"value": "light",
			"label": "亮色侧栏",
			"bg": "#FAFAFA",
			"text": "tsa-side-light-text",
			"menuText": "tsa-side-light-menu-text",
			"hrefText": "tsa-side-light-href-text",
			"indicator": "tsa-side-light-indicator"
		}
	],
	"header": [
		{
			"value": "dark",
			"label": "暗色顶栏",
			"bg": "#17171A",
			"text": "tsa-header-dark-text",
			"hrefText": "tsa-header-dark-href-text",
			"indicator": "tsa-header-dark-indicator",
			"switch": "tsa-header-switch-dark"
		}
	],
	"tabs": [
		{
			"value": "primary",
			"label": "主色标签栏",
			"bg": "tsa-tabs",
			"text": "tsa-tabs-text",
			"checked": "tsa-tabs-checked",
			"indicator": "tsa-tabs-indicator"
		}
	],
	"logo": [
		{
			"value": "primary",
			"label": "主色 LOGO",
			"bg": "tsa-logo",
			"text": "tsa-logo-text"
		}
	]
}
```

| 字段        | 说明                                                                               |
| ----------- | ---------------------------------------------------------------------------------- |
| `value`     | 预设值（`light` / `dark` / `primary`），需有对应的 `layout-preset-{value}` 样式    |
| `label`     | 设置面板显示名称                                                                   |
| `bg`        | 底色；亮色 / 暗色取 `#FAFAFA` / `#17171A`，主色取 `tsa-{area}` 语义 token          |
| `text`      | 文字色 token，主色取 `tsa-{area}-text`，亮色 / 暗色取 `tsa-{area}-{variant}-text`  |
| `checked`   | 选中标签文字色，仅 `tabs` 使用，取 `tsa-tabs-{variant}-checked`                    |
| `menuText`  | 左侧菜单文字色，仅 `side` 使用，取 `tsa-side-{variant}-menu-text`                  |
| `hrefText`  | 链接文字色，`side` / `header` 使用，取 `tsa-{area}-{variant}-href-text`            |
| `indicator` | 指示色 token，`side` / `header` / `tabs` 使用，取 `tsa-{area}-{variant}-indicator` |
| `switch`    | 顶栏开关配色 token，仅 `header` 使用，取 `tsa-header-switch` / `-light` / `-dark`  |

各 token 与 `colors.json` 的角色分组一一对应，由主题模块展开并写入 CSS 变量。`theme.defaultMode` 为 `dark` 且未显式选择标签栏预设时，标签栏默认「暗色标签栏」；`light` 时默认「主色标签栏」。切换配色方案会清除四区显式预设并恢复跟随方案。

## skins.json

皮肤数据为数组，每项字段：

| 字段      | 类型     | 说明                                            |
| --------- | -------- | ----------------------------------------------- |
| `id`      | `string` | 皮肤 id                                         |
| `label`   | `string` | 皮肤名称                                        |
| `src`     | `string` | 全尺寸原图路径（`/theme/skins/<id>/full.webp`） |
| `thumb`   | `string` | 缩略图路径（`/theme/skins/<id>/thumb.webp`）    |
| `opacity` | `Object` | 六区默认透明度，取值 0-100                      |
| `mask`    | `string` | 默认整页蒙层颜色（`rgba(...)`）                 |

`opacity` 对象包含六个独立字段：`logo`（左侧标识）、`side`（左侧菜单）、`header`（右侧顶栏）、`tabs`（右上标签）、`body`（框架主题）、`iframe`（内容组件）。皮肤详情见 [主题与皮肤](./theme.md)。

## menu.json

菜单数据为数组，每项支持无限层级嵌套：

```json
[
	{
		"id": "1",
		"title": "工作空间",
		"icon": "layui-icon layui-icon-console",
		"type": 0,
		"children": [
			{
				"id": "10",
				"title": "首页",
				"icon": "layui-icon layui-icon-home",
				"type": 1,
				"openType": "_iframe",
				"href": "iframe/home.html"
			}
		]
	}
]
```

| 字段       | 类型     | 说明                                                                |
| ---------- | -------- | ------------------------------------------------------------------- |
| `id`       | `string` | 菜单唯一标识                                                        |
| `title`    | `string` | 菜单标题                                                            |
| `icon`     | `string` | 图标 class（Layui 图标）                                            |
| `type`     | `number` | `0` = 目录，`1` = 菜单                                              |
| `openType` | `string` | 打开方式：`_iframe`（标签页）、`_layer`（弹窗）、`_blank`（新窗口） |
| `href`     | `string` | 菜单 URL                                                            |
| `children` | `Array`  | 子菜单（`type: 0` 时使用）                                          |

`openType` 未提供或非法时使用 `_iframe`。
