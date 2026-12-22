# 主题与皮肤

主题系统由三个独立维度组成：**主题模式**（仅控制 iframe 明暗）、**配色方案**（后台外壳角色与强调色）与**背景皮肤**（图片 + 六区透明度 + 蒙层）。皮肤始终独立；主题模式不改变后台外壳配色。

## 主题模式

| id      | 名称     | 说明                                                                                   |
| ------- | -------- | -------------------------------------------------------------------------------------- |
| `light` | 浅色模式 | 默认；后台外壳按配色方案着色，iframe 使用 `light.css` 浅色样式，仅强调色随配色方案变化 |
| `dark`  | 深色模式 | 后台外壳保持不变；iframe 按需加载 `dark.css` 并挂 `.dark`，强调色仍随配色方案变化      |

暗黑模式作用于 iframe 子页：

- 后台侧栏、顶栏、内容区与主题面板保持所选配色；标签栏未显式选择预设时，深色模式默认暗色底，浅色模式默认取 `tabs.bg` / `tabs.text`
- iframe 浅色样式由 `light.css` 提供并并入首屏样式，暗色样式由 `dark.css` 按需加载；样式就绪后再挂 `.dark` 类并移除 `.light`，避免闪烁
- 配色方案不改写 iframe 的底色与文字，各方案在 iframe 内保持一致；仅主色、强调色等变量继续联动

## 配色方案

`src/api/colors.json` 提供 9 组方案：知予白、高级黑、拂晓蓝、极客蓝、极光绿、酱紫色、火山红、日暮橙、薄暮蓝，默认「知予白」。每组方案写全品牌角色、内容角色与四区角色，所有值由配置直接指定，不做运行时对比度改写。

### 品牌与内容角色

| 配置字段                            | CSS 变量                                                             | 用途                                          |
| ----------------------------------- | -------------------------------------------------------------------- | --------------------------------------------- |
| `primary`                           | `--global-selected-color`、`--tsa-surface`、`--tsa-side-selected` 等 | 品牌表面色与菜单激活底色                      |
| `accent`                            | `--global-accent-color`                                              | `primary` 的 RGB 反色；右侧面板标题与勾选角标 |
| `indicator`                         | `--tsa-indicator`                                                    | 品牌表面上的可读指示色，同步 iframe           |
| `first` ~ `tenth`                   | `--global-color-1` ~ `--global-color-10`                             | 十色色阶                                      |
| `global.bg` / `global.text`         | 设置面板色块内联 `background` / `color`                              | 配色方案色块                                  |
| `body.bg` / `body.cardBg`           | `--tsa-body-bg`、`--tsa-card-bg`                                     | 内容区与卡片底色                              |
| `roles.selectedText` / `selectedFg` | `--tsa-selected-text`、`--tsa-selected-fg`                           | 主按钮文字与前景                              |
| `roles.contentText`                 | `--tsa-text`、`--tsa-text-strong` 等                                 | 主框架正文；其余层级由透明度变体派生          |
| `roles.indicatorPanel`              | `--tsa-indicator-panel`                                              | 右侧面板关闭按钮与 hover 淡底                 |

`primary` 表示品牌表面色，不直接充当文字色；`accent` 与 `indicator` 分离于品牌表面色，分别承载面板强调与可读指示。`accent` 随强调变量同步到 iframe。

### 四区角色

`header` / `logo` / `tabs` / `side` 四区各自独立写全 `bg` / `text`，并按需追加文字、指示与开关配色；四区均分 `light` / `dark` 分组，供亮色 / 暗色布局预设取色，主色预设取区域本身的字段。

| 区域                    | 配置字段                                              | CSS 变量                                                                                                | 说明                                    |
| ----------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `header`                | `bg` / `text` / `hrefText` / `indicator`              | `--tsa-header`、`--tsa-header-text`、`--tsa-header-href-text`、`--tsa-indicator-header`                 | 顶栏背景、文字、链接与导航条            |
| `header.switch`         | `fg` / `border` / `thumb` / `onBg`                    | `--tsa-header-switch-fg` / `-border` / `-thumb` / `-on-bg`                                              | 顶栏明暗开关外观                        |
| `header.light` / `dark` | `text` / `hrefText` / `indicator`                     | 对应 `--tsa-header-text` 等                                                                             | 亮色 / 暗色顶栏预设                     |
| `logo`                  | `bg` / `text`                                         | `--tsa-logo`、`--tsa-logo-text`                                                                         | LOGO 背景与文字                         |
| `logo.light` / `dark`   | `text`                                                | `--tsa-logo-text`                                                                                       | 亮色 / 暗色 LOGO 预设                   |
| `tabs`                  | `bg` / `text` / `checked` / `indicator`               | `--tsa-tab`、`--tsa-tab-text`、`--tsa-tab-checked`、`--tsa-indicator-tabs`                              | 标签栏背景、普通/选中文字与滑动色条     |
| `tabs.light` / `dark`   | `text` / `checked` / `indicator`                      | 对应 `--tsa-tab-text` 等                                                                                | 亮色 / 暗色标签栏预设                   |
| `side`                  | `bg` / `text` / `menuText` / `hrefText` / `indicator` | `--tsa-side`、`--tsa-side-text`、`--tsa-side-menu-text`、`--tsa-side-href-text`、`--tsa-indicator-side` | 侧栏背景、文字、菜单、链接与色条/激活态 |
| `side.light` / `dark`   | `text` / `menuText` / `hrefText` / `indicator`        | 对应 `--tsa-side-text` 等                                                                               | 亮色 / 暗色侧栏预设                     |

顶栏开关的 `fg` / `border` / `thumb` / `onBg` 写入 `--tsa-header-switch-*` 后由 `admin.css` 的 `--header-switch-*` 别名读取。除「知予白」外，其余 8 组方案的顶层 `header.switch` 统一为白色系 `rgba(255, 255, 255, 0.85)`；选择亮色 / 暗色 / 主色顶栏预设时，分别取 `header.switch.light` / `header.switch.dark` / `header.switch`。

`applyTsa()` 与 `applyLayoutPreset()` 共用 `applyConfiguredRoles()` 写入全部角色变量，值全部来自 `colors.json` 与 `layouts.json` 的 token 映射。`themeColor.js` 仅提供纯颜色解析工具（hex / rgb / rgba、WCAG 相对亮度、透明度合成等）。

构建校验（`validateColorList()` / `validateLayouts()` / `validateColorContrast()`）检查角色字段完整、颜色合法、token 对齐与中性亮 / 暗表面上的文字可读性；品牌表面上的文字与指示色完全由 `colors.json` 决定。

## 布局预设

`src/api/layouts.json` 按 `side` / `header` / `tabs` / `logo` 分组，每区提供 `light`、`dark`、`primary` 三个预设，通过 `tsa-*` 语义 token 引用 `colors.json` 的角色分组：

| 区域     | 预设字段                                          | token 规则                                                                                          |
| -------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `side`   | `bg`、`text`、`menuText`、`hrefText`、`indicator` | 主色 `tsa-side-*`，亮色 `tsa-side-light-*`，暗色 `tsa-side-dark-*`                                  |
| `header` | `bg`、`text`、`hrefText`、`indicator`、`switch`   | 主色 `tsa-header-*`，亮色 `tsa-header-light-*`，暗色 `tsa-header-dark-*`；开关 `tsa-header-switch*` |
| `tabs`   | `bg`、`text`、`checked`、`indicator`              | 主色 `tsa-tabs-*`，亮色 `tsa-tabs-light-*`，暗色 `tsa-tabs-dark-*`                                  |
| `logo`   | `bg`、`text`                                      | 主色 `tsa-logo-*`，亮色 `tsa-logo-light-*`，暗色 `tsa-logo-dark-*`                                  |

亮色 / 暗色预设的底色固定为 `#FAFAFA` / `#17171A`，文字与指示色取 `colors.json` 对应 `light` / `dark` 分组；主色预设的底色取当前方案的四区 `bg`，文字与指示色取区域本身的配置。标签栏未显式选择预设时，深色模式默认暗色标签栏，浅色模式默认主色标签栏；切换主题模式会同步面板选中态。LOGO 默认跟随配色方案；切换配色方案会清除四区显式预设并恢复跟随。

## 背景皮肤

背景皮肤独立于主题模式与配色方案，**默认不加载**（`--skin-image: none`）。

### 皮肤配置

皮肤清单位于 `src/api/skins.json`，由 `theme.skins.data` 引用：

```json
{
	"id": "01",
	"label": "皮肤 1",
	"src": "/theme/skins/01/full.webp",
	"thumb": "/theme/skins/01/thumb.webp",
	"opacity": {
		"logo": 15,
		"side": 15,
		"header": 15,
		"tabs": 15,
		"body": 15,
		"iframe": 15
	},
	"mask": "rgba(0, 0, 0, 0.15)"
}
```

| 字段      | 说明                           |
| --------- | ------------------------------ |
| `src`     | 全尺寸原图，作为页面背景       |
| `thumb`   | 缩略图，仅用于设置面板列表     |
| `opacity` | 六区默认透明度对象，取值 0-100 |
| `mask`    | 默认整页蒙层颜色               |

`src` / `thumb` 在清单中写为以 `/` 开头的站点根路径；部署到子路径时需按实际部署根路径调整前缀。

### 透明度

设置面板提供六个独立滑块，按「左侧标识 → 左侧菜单 → 右侧顶栏 → 右上标签 → 框架主题 → 内容组件」排列：

| 滑块     | 存储键                | CSS 变量              | 作用区域                    |
| -------- | --------------------- | --------------------- | --------------------------- |
| 左侧标识 | `skin-logo-opacity`   | `--skin-logo-alpha`   | LOGO 背景                   |
| 左侧菜单 | `skin-menu-opacity`   | `--skin-menu-alpha`   | `.layui-side-scroll` 菜单区 |
| 右侧顶栏 | `skin-header-opacity` | `--skin-header-alpha` | 顶栏背景                    |
| 右上标签 | `skin-tabs-opacity`   | `--skin-tabs-alpha`   | 标签栏背景                  |
| 框架主题 | `skin-body-opacity`   | `--skin-body-alpha`   | `layui-body` 背景           |
| 内容组件 | `skin-iframe-opacity` | `--iframe-skin-alpha` | iframe 背景                 |

滑块取值 0% 表示完全不透明（不透出皮肤），100% 表示完全透明，CSS 变量值为 `1 - 滑块值 / 100`。选中皮肤时按配置中的六个 `opacity` 字段初始化对应滑块；未选皮肤时主框架内容区保持固定浅色实底，选中皮肤后按 `--skin-body-alpha` 透出背景图。标签栏左右滚动箭头使用 `--tsa-tab` 实底并置于 tab 列表之上，不随右上标签透明度透出下方内容。

滑块拖拽期间按帧（requestAnimationFrame）合并更新，只同步可见 iframe；松手后全量同步所有 iframe。切换配色方案时背景皮肤自动还原为「无背景」：清除皮肤选择、禁用透明度滑块并同步面板选中态，各区透明度偏好保留。

### 整页蒙层

由 `body::after` 实现，蒙层取色器开启 `alpha` 通道，颜色与透明度合并存于 `skin-mask-color`。未设置时使用默认蒙层 `rgba(222, 242, 249, 0.4)`。

## iframe 主题同步

主框架通过 `postMessage` 向 iframe 推送主题变化，消息类型 `mytsa-theme`。

### 同步变量

主框架向 iframe 推送三组变量（仅强调与透明度相关，不透传后台外壳底色与文字）：

- `--skin-alpha`（取父页面 `--iframe-skin-alpha`）、`--tsa-side-border`、`--tsa-selected-text`
- `--global-selected-color`、`--global-accent-color`、`--tsa-indicator`、`--global-tab-color`、`--global-header-color`
- `--global-color-1` ~ `--global-color-5`

### 同步模式

| 模式      | 触发场景          | 行为                               |
| --------- | ----------------- | ---------------------------------- |
| `full`    | 切换主题模式      | 推送模式意图 + 强调变量，写缓存    |
| `accent`  | 配色 / 透明度变化 | 只推强调变量，合并缓存             |
| `reset`   | 重置主题偏好      | 清除 iframe 主题缓存并恢复默认模式 |
| `visible` | 滑块拖拽          | 只推可见 iframe，不写缓存          |

### 子页首屏

iframe 子页加载时同步读取同源 localStorage 中的 `theme-iframe-vars` 缓存，避免等待 `postMessage` 造成的明暗闪烁；皮肤透明度直接读取父页面的 `--iframe-skin-alpha`。子页只接受父窗口下发的同源消息（同时校验 `event.origin` 与 `event.source`）。

## 存储键

所有主题与皮肤偏好按 `site.scope` 前缀隔离（`mytsa:<scope>:`）：

| 键                    | 说明              |
| --------------------- | ----------------- |
| `theme-mode`          | 当前主题模式 id   |
| `theme-color`         | 当前配色方案 id   |
| `theme-color-value`   | 当前配色方案 JSON |
| `theme-color-color`   | 当前主色          |
| `theme-color-second`  | 当前标签栏色      |
| `theme-iframe-vars`   | iframe 主题缓存   |
| `theme-layout-side`   | 侧栏布局预设      |
| `theme-layout-header` | 顶栏布局预设      |
| `theme-layout-tabs`   | 标签栏布局预设    |
| `theme-layout-logo`   | LOGO 布局预设     |
| `skin-background`     | 当前皮肤 id       |
| `skin-logo-opacity`   | 左侧标识透明度    |
| `skin-menu-opacity`   | 左侧菜单透明度    |
| `skin-header-opacity` | 右侧顶栏透明度    |
| `skin-tabs-opacity`   | 右上标签透明度    |
| `skin-body-opacity`   | 框架主题透明度    |
| `skin-iframe-opacity` | 内容组件透明度    |
| `skin-mask-color`     | 整页蒙层颜色      |

面板底部的「主题重置」会清除以上全部键并刷新页面，恢复配置中的默认模式、配色与皮肤；iframe 主题缓存会一并清除。
