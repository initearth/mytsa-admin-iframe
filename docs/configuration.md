# 配置说明

站点、菜单、标签页、主题与皮肤配置集中在 `src/api/mytsa.config.json`，菜单数据位于 `src/api/menu.json`，配色方案位于 `src/api/colors.json`，侧栏、顶栏、标签栏与 LOGO预设位于 `src/api/layouts.json`，皮肤清单位于 `src/api/skins.json`。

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
	"side": [{ "target": "side", "value": "light", "label": "亮色侧栏", "bg": "#FFFFFF" }],
	"header": [{ "target": "header", "value": "light", "label": "亮色顶栏", "bg": "#FFFFFF" }],
	"tabs": [{ "target": "tabs", "value": "light", "label": "亮色标签栏", "bg": "#FFFFFF" }],
	"logo": [{ "target": "logo", "value": "light", "label": "亮色 LOGO", "bg": "#FFFFFF" }]
}
```

每项字段与 `colors.json` 的 `bg` / `text` 命名对齐：

| 字段     | 类型     | 说明                                                                                                                                             |
| -------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `target` | `string` | 作用区域（`side` / `header` / `tabs` / `logo`），加载时按所在分组键规范化                                                                        |
| `value`  | `string` | 预设值（`light` / `dark` / `primary` 或自定义，需有对应 `layout-preset-{value}` 样式）                                                           |
| `label`  | `string` | 设置面板显示名称                                                                                                                                 |
| `bg`     | `string` | 实际底色；`primary` / `scheme` 取主色，`scheme-side` / `scheme-header` 取当前方案色，`scheme-logo` 取当前配色方案 LOGO 色；旧字段 `color` 仍兼容 |
| `text`   | `string` | 可选文字色；`logo` 预设用于覆盖 `--scheme-logo-text`，缺省按背景对比度计算                                                                       |

`logo` 预设默认不选中，`.layui-logo` 背景沿用当前配色方案的 `logo.bg`；选择亮色、暗色或主色后写入 `--scheme-logo`，文字色按背景对比度自动计算。切换配色方案或重置主题会清除 `logo` 选择。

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
| `opacity` | `Object` / `number` | 四区默认透明度；旧版数字写法会同时应用到四区 |
| `mask`    | `string`            | 默认整页蒙层颜色（`rgba(...)`）              |

`opacity` 对象字段：

| 字段     | 类型     | 说明                                  |
| -------- | -------- | ------------------------------------- |
| `side`   | `number` | 侧栏透明度（0-100）                   |
| `header` | `number` | 右侧顶栏透明度（0-100）               |
| `tabs`   | `number` | 右上标签透明度（0-100），旧配置可缺省 |
| `body`   | `number` | 框架主题透明度（0-100）               |
| `iframe` | `number` | 内容组件透明度（0-100）               |

皮肤详情见 [主题与皮肤](./theme.md)。

### theme.colors

| 字段     | 类型     | 默认              | 说明           |
| -------- | -------- | ----------------- | -------------- |
| `data`   | `string` | `api/colors.json` | 配色数据源 URL |
| `method` | `string` | `GET`             | 请求方法       |

配色加载优先使用请求模块（`layui.request`），未引入请求模块时回退到 `jQuery.ajax`；数据源加载失败时回退内置默认配色。旧配置中的顶层 `colors` 仍可加载，但新配置统一放在 `theme.colors`。

### colors.json 数据结构

配色数据为数组，每项字段按使用区域分组：

| 分组                                                                                              | 字段                                                 | 类型            | 说明                                                            |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | --------------- | --------------------------------------------------------------- |
| 顶层                                                                                              | `id` / `label` / `name` / `title`                    | `string`        | 方案 id 与名称                                                  |
| `global`                                                                                          | `selected` / `color` / `maskColor` / `defaultLayout` | `string`        | 主色及全局辅助色                                                |
| `global`                                                                                          | `shades`                                             | `Array<string>` | 色阶（由浅到深，写入 `--global-color-1` 至 `--global-color-5`） |
| `header`                                                                                          | `bg` / `text` / `skinBg`                             | `string`        | 顶栏背景、文字与皮肤态背景                                      |
| `logo`                                                                                            | `bg` / `text` / `skinBg`                             | `string`        | LOGO 背景、文字与皮肤态背景                                     |
| `tabs`                                                                                            | `bg` / `text` / `skinBg`                             | `string`        | 标签栏背景、文字与皮肤态背景                                    |
| `side`                                                                                            | `bg` / `text` / `skinBg`                             | `string`        | 侧栏背景、文字与皮肤态背景                                      |
| `body`                                                                                            | `bg` / `cardBg`                                      | `string`        | 内容区背景与卡片皮肤态背景                                      |
| 当前提供 8 组方案：高级黑、拂晓蓝、极客蓝、极光绿、酱紫、火山、日暮、薄暮，默认方案为「高级黑」。 |

`header` / `logo` / `tabs` / `side` 四个区域均写全 `bg` / `text` / `skinBg`；`tabs.text` 与当前方案主色 `global.selected` 保持一致，`tabs.skinBg` 由 `global.selected` 转成 0.4 透明度 rgba（如 `#24262F` → `rgba(36, 38, 47, 0.4)`），`side.text` 为当前侧栏底色的对比文字色。后台外壳区域颜色取自所选配色方案；标签栏底色与文字色均取当前方案的 `tabs.bg` / `tabs.text`，“主色标签栏”预设沿用同一配置；暗黑模式仅切换 iframe 子页的明暗。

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
