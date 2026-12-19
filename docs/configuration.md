# 配置说明

站点、菜单、标签页、主题与皮肤配置集中在 `src/api/mytsa.config.json`，菜单数据位于 `src/api/menu.json`，配色方案位于 `src/api/theme.json`。

## mytsa.config.json 顶层字段

| 字段     | 类型     | 说明                   |
| -------- | -------- | ---------------------- |
| `site`   | `Object` | 站点信息               |
| `logo`   | `Object` | LOGO 与标题            |
| `menu`   | `Object` | 菜单加载配置           |
| `tab`    | `Object` | 标签页配置             |
| `theme`  | `Object` | 主题模式与皮肤配置     |
| `colors` | `Object` | 配色数据加载配置       |
| `other`  | `Object` | 首屏等待时间与站点链接 |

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

| 字段           | 类型     | 默认    | 说明            |
| -------------- | -------- | ------- | --------------- |
| `defaultMode`  | `string` | `light` | 默认主题模式 id |
| `defaultColor` | `string` | `0`     | 默认配色方案 id |
| `modes`        | `Array`  | —       | 主题模式列表    |
| `skins`        | `Array`  | —       | 背景皮肤列表    |

`theme.modes` 每项：

| 字段    | 类型     | 说明                         |
| ------- | -------- | ---------------------------- |
| `id`    | `string` | 模式 id（`light` / `dark`）  |
| `label` | `string` | 显示名称                     |
| `mode`  | `string` | 模式类型（`light` / `dark`） |

`theme.skins` 每项：

| 字段      | 类型     | 说明                                                         |
| --------- | -------- | ------------------------------------------------------------ |
| `id`      | `string` | 皮肤 id                                                      |
| `label`   | `string` | 皮肤名称                                                     |
| `src`     | `string` | 全尺寸原图路径，作为页面背景                                 |
| `thumb`   | `string` | 缩略图路径，用于设置面板（缺省回退到 `src`）                 |
| `opacity` | `number` | 默认左侧菜单 / 顶栏标签 / 框架主题 / 内容组件透明度（0-100） |
| `mask`    | `string` | 默认整页蒙层颜色（`rgba(...)`）                              |

皮肤详情见 [主题与皮肤](./theme.md)。

### colors

| 字段     | 类型     | 默认             | 说明           |
| -------- | -------- | ---------------- | -------------- |
| `data`   | `string` | `api/theme.json` | 配色数据源 URL |
| `method` | `string` | `GET`            | 请求方法       |

配色加载优先使用请求模块（`layui.request`），未引入请求模块时回退到 `jQuery.ajax`；数据源加载失败时回退内置默认配色。

### theme.json 数据结构

配色数据为数组，每项字段按使用区域分组：

| 分组     | 字段                                                        | 类型            | 说明                                                            |
| -------- | ----------------------------------------------------------- | --------------- | --------------------------------------------------------------- |
| 顶层     | `id` / `label` / `name` / `title`                           | `string`        | 方案 id 与名称                                                  |
| `global` | `selected` / `color` / `maskColor` / `defaultLayout`        | `string`        | 主色及全局辅助色                                                |
| `global` | `shades`                                                    | `Array<string>` | 色阶（由浅到深，写入 `--global-color-1` 至 `--global-color-5`） |
| `header` | `bg` / `text` / `skinBg`                                    | `string`        | 顶栏背景、文字与皮肤态背景                                      |
| `tabs`   | `bg`                                                        | `string`        | 标签栏背景色                                                    |
| `side`   | `bg` / `logo` / `skinBg`                                    | `string`        | 侧栏背景、LOGO 与皮肤态背景                                     |
| `body`   | `bg` / `cardBg`                                             | `string`        | 内容区背景与卡片皮肤态背景                                      |
| `dark`   | `color` / `maskColor` / `headerBg` / `sidebarBg` / `cardBg` | `string`        | 深色模式下按方案覆盖                                            |

当前提供 8 组方案：高级黑、拂晓蓝、极客蓝、极光绿、酱紫、火山、日暮、薄暮，默认方案为「高级黑」。

浅色模式区域颜色全部取自所选配色方案；暗黑模式背景使用固定深灰基色（顶栏 `#141414` / 标签栏 `#1e1e1e`），但左侧菜单、顶栏与标签栏文字色及选中色仍跟随所选配色。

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
