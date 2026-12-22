# 配置说明

站点、菜单、标签页、主题与皮肤配置集中在 `src/api/mytsa.config.json`，菜单数据位于 `src/api/menu.json`，配色方案位于 `src/api/colors.json`，兜底配色与默认区域色位于 `src/api/colors.fallback.json`，侧栏、顶栏、标签栏与 LOGO预设位于 `src/api/layouts.json`，皮肤清单位于 `src/api/skins.json`。

## mytsa.config.json 顶层字段

| 字段     | 类型     | 说明                     |
| -------- | -------- | ------------------------ |
| `site`   | `Object` | 站点信息                 |
| `logo`   | `Object` | LOGO 与标题              |
| `menu`   | `Object` | 菜单加载配置             |
| `tab`    | `Object` | 标签页配置               |
| `theme`  | `Object` | 主题模式与皮肤数据源配置 |
| `colors` | `Object` | 配色数据加载配置         |
| `other`  | `Object` | 首屏等待时间与站点链接   |

### site

| 字段    | 类型     | 默认      | 说明                                           |
| ------- | -------- | --------- | ---------------------------------------------- |
| `scope` | `string` | `default` | 站点标识，用于同源多站点间的本地存储与主题隔离 |

`site.scope` 会作为 localStorage / sessionStorage 的 key 前缀（`mytsa:<scope>:`），并通过 `mytsa_scope` 查询参数传递给 iframe 子页，确保子页读取同一站点的主题缓存。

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

菜单加载优先使用请求模块（`layui.request`），自动携带全局鉴权头；未引入请求模块时回退到 `jQuery.ajax`。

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

| 字段           | 类型     | 默认    | 说明                                  |
| -------------- | -------- | ------- | ------------------------------------- |
| `defaultMode`  | `string` | `light` | 默认主题模式 id                       |
| `defaultColor` | `string` | `0`     | 默认配色方案 id                       |
| `modes`        | `Array`  | —       | 主题模式列表                          |
| `colors`       | `Object` | —       | 配色数据加载配置                      |
| `layouts`      | `Object` | —       | 侧栏、顶栏、标签栏与 LOGO预设加载配置 |
| `skins`        | `Object` | —       | 皮肤数据加载配置                      |

`theme.modes` 每项：

| 字段    | 类型     | 说明                         |
| ------- | -------- | ---------------------------- |
| `id`    | `string` | 模式 id（`light` / `dark`）  |
| `label` | `string` | 显示名称                     |
| `mode`  | `string` | 模式类型（`light` / `dark`） |

`theme.layouts` 数据加载配置：

| 字段     | 类型     | 默认               | 说明                                    |
| -------- | -------- | ------------------ | --------------------------------------- |
| `data`   | `string` | `api/layouts.json` | 侧栏、顶栏、标签栏与 LOGO预设数据源 URL |
| `method` | `string` | `GET`              | 请求方法                                |

布局预设统一位于 `src/api/layouts.json`，文件内部按 `side` / `header` / `tabs` / `logo` 四个分组存放。主题模块异步加载后合并，也兼容旧的扁平数组；加载失败时按区域回退到内置预设。设置面板合并为一个“侧栏、顶栏、标签栏与 LOGO”区块展示全部预设。标签栏未显式选择预设时，暗黑模式默认“暗色标签栏”，浅色模式默认“主色标签栏”（取配色方案的 `tabs` 配置）；显式选择后覆盖，切换主题模式会同步面板选中态。LOGO 默认跟随配色方案；切换配色方案会清除四个区域的显式预设并恢复跟随，面板同步将 LOGO 显示为“主色 LOGO”选中态。

### layouts.json 数据结构

布局预设为对象，包含 `side` / `header` / `tabs` / `logo` 四个数组：

```json
{
	"side": [
		{
			"value": "light",
			"label": "亮色侧栏",
			"bg": "#FAFAFA",
			"text": "tsa-side-light-text",
			"menuText": "tsa-side-light-menu-text",
			"hrefText": "tsa-side-light-href-text"
		}
	],
	"header": [
		{
			"value": "dark",
			"label": "暗色顶栏",
			"bg": "#17171A",
			"text": "tsa-header-dark-text",
			"hrefText": "tsa-header-dark-href-text"
		}
	],
	"tabs": [
		{
			"value": "primary",
			"label": "主色标签栏",
			"bg": "tsa-tabs",
			"text": "tsa-tabs-text",
			"checked": "tsa-tabs-checked"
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

每项字段与 `colors.json` 的区域字段命名对齐，作用区域由所在分组键提供，不再重复写 `target`：

| 字段        | 类型     | 说明                                                                                                                                                                                                                                                                                                                        |
| ----------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `value`     | `string` | 预设值（`light` / `dark` / `primary` 或自定义，需有对应 `layout-preset-{value}` 样式）                                                                                                                                                                                                                                      |
| `label`     | `string` | 设置面板显示名称                                                                                                                                                                                                                                                                                                            |
| `bg`        | `string` | 实际底色；主色预设统一使用 `tsa-side` / `tsa-header` / `tsa-tabs` / `tsa-logo` 语义 token；旧字段 `primary` / `color` 仍兼容                                                                                                                                                                                                |
| `text`      | `string` | 文字色：主色预设取 `tsa-{area}-text`；亮色/暗色预设分别取 `tsa-header-light-text` / `tsa-header-dark-text`、`tsa-tabs-light-text` / `tsa-tabs-dark-text`、`tsa-logo-light-text` / `tsa-logo-dark-text`、`tsa-side-light-text` / `tsa-side-dark-text`，解析到 `colors.json` 的对应 `light` / `dark` 分组，无运行时对比度派生 |
| `checked`   | `string` | 选中标签文字色，仅 `tabs` 预设使用：主色取 `tsa-tabs-checked`，亮色取 `tsa-tabs-light-checked`，暗色取 `tsa-tabs-dark-checked`，缺省沿用 `tabs.text`                                                                                                                                                                        |
| `menuText`  | `string` | 左侧菜单文字色，仅 `side` 预设使用：主色预设取 `tsa-side-menu-text`，亮色/暗色预设取 `tsa-side-light-menu-text` / `tsa-side-dark-menu-text`，解析到 `colors.json` 的 `side.menuText` / `side.light.menuText` / `side.dark.menuText`（旧值 `tsa-menu-text` 仍兼容）                                                          |
| `hrefText`  | `string` | 链接文字色：`side` 预设取 `tsa-side-href-text`（亮色/暗色取 `tsa-side-light-href-text` / `tsa-side-dark-href-text`），`header` 预设主色取 `tsa-header-href-text`、亮色取 `tsa-header-light-href-text`、暗色取 `tsa-header-dark-href-text`，分别解析到 `colors.json` 的对应字段（旧值 `tsa-href-text` 仍兼容）               |
| `indicator` | `string` | 指示色，`side` / `header` / `tabs` 预设使用：主色取 `tsa-{area}-indicator`，亮色取 `tsa-{area}-light-indicator`，暗色取 `tsa-{area}-dark-indicator`，解析到 `colors.json` 的 `indicator` 分组                                                                                                                               |
| `switch`    | `string` | 顶栏开关配色，仅 `header` 预设使用：主色取 `tsa-header-switch`、亮色取 `tsa-header-switch-light`、暗色取 `tsa-header-switch-dark`，解析到 `colors.json` 的 `header.switch` 对应分组                                                                                                                                         |

`logo` 预设默认不选中，`.layui-logo` 背景沿用当前配色方案的 `logo.bg`；选择亮色、暗色或主色后写入 `--tsa-logo`，文字色分别取 `logo.light.text` / `logo.dark.text` / `logo.text`。切换配色方案或重置主题会清除 `logo` 选择。

`theme.skins` 数据加载配置：

| 字段     | 类型     | 默认             | 说明           |
| -------- | -------- | ---------------- | -------------- |
| `data`   | `string` | `api/skins.json` | 皮肤数据源 URL |
| `method` | `string` | `GET`            | 请求方法       |

皮肤清单位于 `src/api/skins.json`，由主题模块异步加载；仍可直接内联数组以兼容旧配置。

### skins.json 数据结构

皮肤数据为数组，每项字段：

| 字段      | 类型                | 说明                                         |
| --------- | ------------------- | -------------------------------------------- |
| `id`      | `string`            | 皮肤 id                                      |
| `label`   | `string`            | 皮肤名称                                     |
| `src`     | `string`            | 全尺寸原图路径，作为页面背景                 |
| `thumb`   | `string`            | 缩略图路径，用于设置面板（缺省回退到 `src`） |
| `opacity` | `Object` / `number` | 六区默认透明度；旧版数字写法会同时应用到六区 |
| `mask`    | `string`            | 默认整页蒙层颜色（`rgba(...)`）              |

`opacity` 对象字段：

| 字段     | 类型     | 说明                                               |
| -------- | -------- | -------------------------------------------------- |
| `logo`   | `number` | 左侧标识透明度（0-100），旧配置可缺省并沿用 `side` |
| `side`   | `number` | 左侧菜单区（`.layui-side-scroll`）透明度（0-100）  |
| `header` | `number` | 右侧顶栏透明度（0-100）                            |
| `tabs`   | `number` | 右上标签透明度（0-100），旧配置可缺省              |
| `body`   | `number` | 框架主题透明度（0-100）                            |
| `iframe` | `number` | 内容组件透明度（0-100）                            |

皮肤详情见 [主题与皮肤](./theme.md)。

### theme.colors

| 字段     | 类型     | 默认              | 说明           |
| -------- | -------- | ----------------- | -------------- |
| `data`   | `string` | `api/colors.json` | 配色数据源 URL |
| `method` | `string` | `GET`             | 请求方法       |

配色加载优先使用请求模块（`layui.request`），未引入请求模块时回退到 `jQuery.ajax`；数据源加载失败时回退 `api/colors.fallback.json`，默认侧栏色与顶栏色同样取自该文件的 `defaults`。旧配置中的顶层 `colors` 仍可加载，但新配置统一放在 `theme.colors`。

### colors.json 数据结构

配色数据为数组，每项字段按使用区域分组：

| 分组                                                                                                              | 字段                                    | 类型            | 说明                                                                               |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------- | --------------- | ---------------------------------------------------------------------------------- |
| 顶层                                                                                                              | `id` / `label`                          | `string`        | 方案 id 与名称                                                                     |
| `global`                                                                                                          | `primary`                               | `string`        | 统一主色；旧版 `global.selected` 仅作兼容回退                                      |
| `global`                                                                                                          | `bg` / `text`                           | `string`        | 设置面板配色方案色块的背景色与文字色，缺省取主色与白字                             |
| 顶层                                                                                                              | `accent`                                | `string`        | 强调色（primary 的 RGB 反色，写入 `--global-accent-color` 并同步 iframe）          |
| 顶层                                                                                                              | `first` ~ `tenth`                       | `string`        | 具名十色（由浅到深，依次写入 `--global-color-1` 至 `--global-color-10`，优先生效） |
| `global`                                                                                                          | `shades`                                | `Array<string>` | 旧版色阶（由浅到深，未配置具名十色时回退写入 `--global-color-1` 起）               |
| `header`                                                                                                          | `bg` / `text` / `hrefText`              | `string`        | 顶栏背景、文字与链接文字                                                           |
| `header.switch`                                                                                                   | `fg` / `border` / `thumb` / `onBg`      | `string`        | 顶栏明暗模式开关的文字、边框、滑块与开态背景色，缺省沿用 CSS 默认浅色              |
| `header.light`                                                                                                    | `text` / `hrefText`                     | `string`        | 亮色顶栏文字与链接文字色（亮底深字），供亮色顶栏预设使用                           |
| `header.dark`                                                                                                     | `text` / `hrefText`                     | `string`        | 暗色顶栏文字与链接文字色（暗底浅字），供暗色顶栏预设使用                           |
| `logo`                                                                                                            | `bg` / `text`                           | `string`        | LOGO 背景与文字                                                                    |
| `logo.light`                                                                                                      | `text`                                  | `string`        | 亮色 LOGO 文字色（亮底深字），供亮色 LOGO 预设使用                                 |
| `logo.dark`                                                                                                       | `text`                                  | `string`        | 暗色 LOGO 文字色（暗底浅字），供暗色 LOGO 预设使用                                 |
| `tabs`                                                                                                            | `bg` / `text` / `checked`               | `string`        | 标签栏背景、文字与选中标签文字                                                     |
| `tabs.light`                                                                                                      | `text` / `checked`                      | `string`        | 亮色标签文字与选中文字色（亮底深字），供亮色标签栏预设使用                         |
| `tabs.dark`                                                                                                       | `text` / `checked`                      | `string`        | 暗色标签文字与选中文字色（暗底浅字），供暗色标签栏预设使用                         |
| `side`                                                                                                            | `bg` / `text` / `menuText` / `hrefText` | `string`        | 侧栏背景、文字、左侧菜单文字与侧栏链接文字                                         |
| `side.light`                                                                                                      | `text` / `menuText` / `hrefText`        | `string`        | 亮色侧栏文字色（亮底深字），供亮色侧栏预设使用                                     |
| `side.dark`                                                                                                       | `text` / `menuText` / `hrefText`        | `string`        | 暗色侧栏文字色（暗底浅字），供暗色侧栏预设使用                                     |
| `body`                                                                                                            | `bg` / `cardBg`                         | `string`        | 内容区背景与卡片皮肤态背景                                                         |
| 当前提供 9 组方案：知予白、高级黑、拂晓蓝、极客蓝、极光绿、酱紫色、火山红、日暮橙、薄暮蓝，默认方案为「知予白」。 |

`header` / `logo` / `tabs` / `side` 四个区域均独立写全 `bg` / `text`，`bg` 表示该区域背景色，运行时直接取各自分组配置；四区均提供 `light` / `dark` 独立文字色，供亮色/暗色布局预设取色，主色预设仍取区域本身的文字色；`header.switch` 另提供顶栏明暗开关的 `fg` / `border` / `thumb` / `onBg` 四色，写入 `--tsa-header-switch-*`，顶栏为浅底时配深色、深底时配浅色，缺省沿用 CSS 默认浅色；四区不再写 `primary`，主色取顶层 `primary`，并由其展开出 `--tsa-side-selected` / `--tsa-header-selected` / `--tsa-logo-selected` / `--tsa-tab-selected`，`global` 另保留色阶。旧字段 `name` / `title` / `global.color` / `global.maskColor` / `global.defaultLayout` 已移除，主题模块仍兼容旧配置读取。标签栏底色与文字色取当前方案的 `tabs.bg` / `tabs.text`，选中标签文字取 `tabs.checked`（缺省沿用 `tabs.text`）并写入 `--tsa-tab-checked`，“主色标签栏”预设沿用同一配置；暗黑模式仅切换 iframe 子页的明暗与未显式选择时的标签栏预设。

### other

| 字段               | 类型     | 默认   | 说明                              |
| ------------------ | -------- | ------ | --------------------------------- |
| `keepLoad`         | `number` | `3000` | 首屏 loading 最长等待时间（毫秒） |
| `links.repository` | `string` | —      | 仓库地址                          |
| `links.preview`    | `string` | —      | 在线预览地址                      |

## menu.json 数据结构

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

`openType` 未提供或非法时默认 `_iframe`。
