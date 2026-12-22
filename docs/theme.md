# 主题与皮肤

主题系统由三个独立维度组成：**主题模式**（仅控制 iframe 明暗）、**配色方案**（后台外壳六处颜色）与**背景皮肤**（图片 + 透明度 + 蒙层）。皮肤始终独立；主题模式不改变后台外壳配色。

## 主题模式

| id      | 名称     | 说明                                                                                   |
| ------- | -------- | -------------------------------------------------------------------------------------- |
| `light` | 浅色模式 | 默认；后台外壳按配色方案着色，iframe 使用 `light.css` 浅色样式，仅强调色随配色方案变化 |
| `dark`  | 深色模式 | 后台外壳保持不变；iframe 按需加载 `dark.css` 并挂 `.dark`，强调色仍随配色方案变化      |

暗黑模式作用于 iframe 子页：

- 后台侧栏、顶栏、内容区与主题面板均保持所选配色；标签栏未显式选择预设时，暗黑模式默认暗色底，浅色模式默认取 `tabs.bg` / `tabs.text`
- iframe 子页浅色样式由 `light.css` 提供并并入首屏样式，暗色样式由 `dark.css` 按需加载；样式就绪后再挂 `.dark` 类并移除 `.light`，避免闪烁
- 配色方案不改写 iframe 的底色与文字，所有方案在 iframe 内保持一致；仅主色、按钮、进度等强调色继续联动

## 配色方案

配色方案决定后台外壳的侧栏、LOGO、顶栏、标签栏的背景、文字与主色，以及一组色阶。`header` / `logo` / `tabs` / `side` 四区均独立写全 `bg` / `text`，其中 `bg` 表示该区域背景色；`header` 另写 `hrefText` 表示顶栏链接文字色，缺省沿用 `header.text`；`side` 另写 `menuText` 表示左侧菜单文字色、`hrefText` 表示侧栏链接文字色，缺省时均沿用 `side.text`；`tabs` 另写 `checked` 表示选中标签文字色。四区均再分 `light` / `dark` 两组文字色，分别供亮色与暗色布局预设使用，避免亮底白字或暗底黑字：`header` 提供 `text` / `hrefText`，`logo` 提供 `text`，`tabs` 提供 `text` / `checked`，`side` 提供 `text` / `menuText` / `hrefText`；主色预设仍取区域本身的文字色。四区不再写 `primary`，主色取顶层 `primary`（旧版 `global.primary` / `global.selected` 兼容回退）。当前提供 9 组方案：知予白、高级黑、拂晓蓝、极客蓝、极光绿、酱紫色、火山红、日暮橙、薄暮蓝，默认方案为「知予白」；配色方案完整作用于后台外壳，并继续联动 iframe 的强调色。中国传统色参考页继续使用独立的 `api/chinese-colors.json`。

色值参考 `src/theme/admin/css/light.css` 的“基础主题色”：知予白对应 gray，高级黑对应 black，拂晓蓝对应 lightblue，极客蓝对应 blue，极光绿对应 layuigreen，酱紫色对应 purple，火山红对应 red，日暮橙对应 orange，薄暮蓝对应 cyan。每套方案在顶层提供 `first` ~ `tenth` 十个具名色，依次取对应色阶族的第 1 ~ 10 档，运行时写入 `--global-color-1` ~ `--global-color-10`（`first` 对应 `-1`、`tenth` 对应 `-10`）；`primary` 仍是独立主色，不参与十色取值；顶层另提供 `accent`，取 `primary` 的 RGB 反色（每个通道 `255 - 原值`），写入 `--global-accent-color` 并随强调变量同步到 iframe。旧版 `global.shades`（依次取对应色阶的 1/3/6/7 档与固定深灰 `#1A1A1A`）保留作兼容回退：未配置具名十色时仍按 `shades` 顺序写入。`tabs.text` / `tabs.checked` 按主色 RGB 的 0.5 / 0.7 透明度生成。

配色方案按使用区域分组：

| 分组            | 字段                               | CSS 变量                                                                                                            | 说明                                                                                           |
| --------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 顶层            | `primary`                          | `--global-selected-color`                                                                                           | 统一主色（旧版 `global.selected` 兼容回退）                                                    |
| 顶层            | `accent`                           | `--global-accent-color`                                                                                             | 强调色（primary 的 RGB 反色，随强调变量同步 iframe）                                           |
| `global`        | `bg` / `text`                      | 设置面板配色方案色块内联 `background` / `color`                                                                     | 色块背景与文字色（缺省取主色与白字）                                                           |
| 顶层            | `first` ~ `tenth`                  | `--global-color-1` ~ `10`                                                                                           | 具名十色（由浅到深，优先写入；`global.shades` 作兼容回退）                                     |
| `global`        | `shades`                           | `--global-color-1` ~ `5`（回退）                                                                                    | 旧版色阶（由浅到深，仅未配置具名十色时生效）                                                   |
| `header`        | `bg`                               | `--tsa-header`                                                                                                      | 顶栏背景色                                                                                     |
| `header`        | `text`                             | `--tsa-header-text`                                                                                                 | 顶栏文字色（缺省按背景色自动计算）                                                             |
| `header`        | `hrefText`                         | `--tsa-header-href-text`                                                                                            | 顶栏链接文字色（缺省沿用 `header.text`）                                                       |
| `header.switch` | `fg` / `border` / `thumb` / `onBg` | `--tsa-header-switch-fg` / `--tsa-header-switch-border` / `--tsa-header-switch-thumb` / `--tsa-header-switch-on-bg` | 顶栏明暗模式开关的文字、边框、滑块与开态背景色（按顶栏表面解析，声明值不达标时改用顶栏文字色） |
| `header.light`  | `text` / `hrefText`                | `--tsa-header-text` / `--tsa-header-href-text`                                                                      | 亮色顶栏文字色与链接文字色（亮底深字）                                                         |
| `header.dark`   | `text` / `hrefText`                | 同上                                                                                                                | 暗色顶栏文字色与链接文字色（暗底浅字）                                                         |
| `tabs`          | `bg`                               | `--global-tab-color`                                                                                                | 标签栏背景色（主色标签栏预设沿用）                                                             |
| `tabs`          | `text`                             | `--tsa-tab-text`                                                                                                    | 标签栏文字色                                                                                   |
| `tabs`          | `checked`                          | `--tsa-tab-checked`                                                                                                 | 选中标签文字色（缺省沿用 `tabs.text`）                                                         |
| `tabs.light`    | `text` / `checked`                 | `--tsa-tab-text` / `--tsa-tab-checked`                                                                              | 亮色标签文字色与选中文字色（亮底深字）                                                         |
| `tabs.dark`     | `text` / `checked`                 | 同上                                                                                                                | 暗色标签文字色与选中文字色（暗底浅字）                                                         |
| `side`          | `bg`                               | `--tsa-side`                                                                                                        | 侧栏背景色                                                                                     |
| `side`          | `text`                             | `--tsa-side-text`                                                                                                   | 侧栏文字色                                                                                     |
| `side`          | `menuText`                         | `--tsa-side-menu-text`                                                                                              | 左侧菜单文字色（缺省沿用 `side.text`）                                                         |
| `side`          | `hrefText`                         | `--tsa-side-href-text`                                                                                              | 侧栏链接文字色（缺省沿用 `side.text`）                                                         |
| `side.light`    | `text` / `menuText` / `hrefText`   | `--tsa-side-text` / `--tsa-side-menu-text` / `--tsa-side-href-text`                                                 | 亮色侧栏文字色（亮底深字）                                                                     |
| `side.dark`     | `text` / `menuText` / `hrefText`   | 同上                                                                                                                | 暗色侧栏文字色（暗底浅字）                                                                     |
| `logo`          | `bg`                               | `--tsa-logo`                                                                                                        | LOGO 背景色（主色深一档）                                                                      |
| `logo`          | `text`                             | `--tsa-logo-text`                                                                                                   | LOGO 文字色                                                                                    |
| `logo.light`    | `text`                             | `--tsa-logo-text`                                                                                                   | 亮色 LOGO 文字色（亮底深字）                                                                   |
| `logo.dark`     | `text`                             | 同上                                                                                                                | 暗色 LOGO 文字色（暗底浅字）                                                                   |
| `body`          | `bg`                               | `--tsa-body-bg`                                                                                                     | 内容区背景色                                                                                   |

所有主题角色均由 `colors.json` 逐项写死，运行时不再按对比度改写声明值；例如五套亮主色方案显式保留 `rgba(255, 255, 255, 0.7)` 白字声明，不再自动切换为深色档。顶栏文字、链接分别取 `header.text` / `header.hrefText`，写入 `--tsa-header-text` / `--tsa-header-href-text`。顶栏明暗模式开关的四色由 `header.switch` 的 `fg` / `border` / `thumb` / `onBg` 提供，写入 `--tsa-header-switch-*` 后由 `admin.css` 的 `--header-switch-*` 别名读取；选择亮色/暗色/主色顶栏预设时，分别改取 `header.switch.light` / `header.switch.dark` / `header.switch` 的同名字段，避免浅底顶栏沿用白字开关。顶栏背景取 `header.bg`，启用背景皮肤后按右侧顶栏透明度滑块透出背景图，切换布局预设不会改写该底色。侧栏背景取 `side.bg`，文字、菜单与链接分别取 `side.text` / `side.menuText` / `side.hrefText`；启用背景皮肤后按左侧菜单透明度滑块透出背景图，切换布局预设不会改写该底色。切换侧栏布局预设时，亮色侧栏改取 `side.light.*`，暗色侧栏改取 `side.dark.*`，主色侧栏仍取当前方案的 `side.*`；切换顶栏预设时分别取 `header.light.*` / `header.dark.*` / `header.*`；切换标签栏预设时分别取 `tabs.light.*` / `tabs.dark.*` / `tabs.*`，均直接使用配置值。
LOGO 文字色优先级：亮色 LOGO 取 `colors.json[].logo.light.text`，暗色 LOGO 取 `logo.dark.text`，主色 LOGO 取 `logo.text`，写入 `--tsa-logo-text`。
右侧设置面板的配色方案色块背景与文字色分别取 `global.bg` / `global.text`，写入色块内联 `background` / `color`，缺省沿用顶层 `primary` 与白字；例如「知予白」配置为白底深字，便于与深色方案区分。主色取顶层 `primary`（旧配置回退 `global.primary` / `global.selected`），四区 `bg` 只表示各区域背景色、不参与主色取值；统一主色展开为 `--tsa-side-selected` / `--tsa-header-selected` / `--tsa-logo-selected` / `--tsa-tab-selected`，菜单激活色取侧栏主色。
`layouts.json` 的预设按分组键提供作用区域，不再重复写 `target`；每项写全与 `colors.json` 区域一致的 `bg` / `text` 两个字段。主色预设的 `bg` 使用 `tsa-side` / `tsa-header` / `tsa-tabs` / `tsa-logo` 语义 token，`text` 使用 `tsa-{area}-text` 引用当前配色方案对应区域的文字色，旧值 `primary` 仍兼容。亮色与暗色预设的背景分别取 `light.css` 的 `--global-color-white`（`#FAFAFA`）与 `--global-color-bg-1`（`#17171A`），文字色仍沿用 `tsa-*` token；`side` 预设另写 `text` / `menuText` / `hrefText`：主色预设取 `tsa-side-text` / `tsa-side-menu-text` / `tsa-side-href-text`，沿用 `colors.json` 的 `side.text` / `side.menuText` / `side.hrefText`；亮色预设取 `tsa-side-light-*`、暗色预设取 `tsa-side-dark-*`，分别解析到 `colors.json` 的 `side.light.*` / `side.dark.*`（旧值 `tsa-menu-text` / `tsa-href-text` 仍兼容）；`header` 预设另写 `text` / `hrefText`：主色取 `tsa-header-text` / `tsa-header-href-text`，亮色取 `tsa-header-light-text` / `tsa-header-light-href-text`，暗色取 `tsa-header-dark-text` / `tsa-header-dark-href-text`；`tabs` 预设另写 `text` / `checked`：主色取 `tsa-tabs-text` / `tsa-tabs-checked`，亮色取 `tsa-tabs-light-text` / `tsa-tabs-light-checked`，暗色取 `tsa-tabs-dark-text` / `tsa-tabs-dark-checked`；`logo` 预设的 `text` 主色取 `tsa-logo-text`，亮色取 `tsa-logo-light-text`，暗色取 `tsa-logo-dark-text`。这些 token 分别解析到 `colors.json` 对应区域的主色字段与 `light` / `dark` 分组。`side` / `header` / `tabs` 预设还包含 `indicator` 字段（主色取 `tsa-{area}-indicator`，亮色取 `tsa-{area}-light-indicator`，暗色取 `tsa-{area}-dark-indicator`），`header` 预设另含 `switch` 字段（`tsa-header-switch` / `tsa-header-switch-light` / `tsa-header-switch-dark`），分别解析到 `colors.json` 的对应角色分组。
标签栏底色与文字色取当前方案的 `tabs.bg` / `tabs.text`，选中标签文字取 `tabs.checked`（缺省沿用 `tabs.text`），分别写入 `--tsa-tab`、`--tsa-tab-text` 与 `--tsa-tab-checked`；“主色标签栏”预设同样取底色、文字色与选中标签文字色（`tsa-tabs-checked`），保证与配色方案配置一致。该预设色块使用独立的 `--tsa-tab-source` / `--tsa-tab-source-text`，点击“亮色标签栏”或“暗色标签栏”时不会跟着改变。未显式选择标签栏预设时，暗黑模式默认“暗色标签栏”，浅色模式默认“主色标签栏”，切换主题模式会同步面板选中态。

## 配色角色与承载面

`primary` 只表示品牌表面色，不直接充当文字色；`accent` 为 `primary` 的 RGB 反色，用于右侧面板标题与勾选角标；`indicator` 表示承载面上的可读指示/操作前景。所有角色变量由 `applyTsa()` 与 `applyLayoutPreset()` 共用 `applyConfiguredRoles()` 写入，值全部来自 `colors.json` 与 `layouts.json` 的 token 映射，不做运行时对比度归一化或派生。

| 承载面              | 前景 / 指示变量                                                                                                                    | 用途                                                | 配置来源                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 品牌表面            | `--global-selected-color`、`--global-accent-color`、`--tsa-surface`、`--tsa-indicator`、`--tsa-selected-text`、`--tsa-selected-fg` | 品牌底色、反色强调、主按钮文字、iframe/登录页强调色 | `primary`、`accent`、`indicator`、`roles.selectedText` / `selectedFg`                |
| 正文内容            | `--tsa-text`、`--tsa-text-strong`（`--tsa-text-muted` / `disabled` / `--tsa-dropdown-text` 为透明度层级）                          | 主框架正文与弱化文字                                | `roles.contentText`；透明度变体仅做 alpha 格式化                                     |
| 侧栏 `--tsa-side`   | `--tsa-side-text`、`--tsa-side-menu-text`、`--tsa-side-href-text`、`--tsa-indicator-side`                                          | 侧栏正文、菜单、链接与色条/激活态                   | `side.*`、`side.light.*` / `side.dark.*` 的 `text`/`menuText`/`hrefText`/`indicator` |
| 顶栏 `--tsa-header` | `--tsa-header-text`、`--tsa-header-href-text`、`--tsa-indicator-header`                                                            | 顶栏文字、链接与导航条/设置图标                     | `header.*`、`header.light.*` / `header.dark.*` 的 `text`/`hrefText`/`indicator`      |
| 标签栏 `--tsa-tab`  | `--tsa-tab-text`、`--tsa-tab-checked`、`--tsa-indicator-tabs`                                                                      | 普通/选中标签文字与标签滑动色条                     | `tabs.*`、`tabs.light.*` / `tabs.dark.*` 的 `text`/`checked`/`indicator`             |
| LOGO `--tsa-logo`   | `--tsa-logo-text`                                                                                                                  | LOGO 文字                                           | `logo.text` / `logo.light.text` / `logo.dark.text`                                   |
| 右侧面板 `#f2f2f2`  | `--tsa-indicator-panel`                                                                                                            | 面板关闭按钮与 hover 淡底                           | `roles.indicatorPanel`                                                               |
| 顶栏开关            | `--tsa-header-switch-fg` / `border` / `thumb` / `on-bg`                                                                            | 明暗开关关态与开态                                  | `header.switch` / `header.switch.light` / `header.switch.dark`                       |

`layouts.json` 为四区预设新增 `indicator` token（`tsa-{area}-{variant}-indicator`），`header` 预设新增 `switch` token（`tsa-header-switch` / `-light` / `-dark`），与 `colors.json` 的角色分组一一对应。`themeColor.js` 仅保留纯颜色解析工具（hex/rgb/rgba、WCAG 相对亮度、透明度合成等），不再导出角色对比度兜底函数。

构建校验（`validateColorList()` / `validateLayouts()`）检查全部角色字段完整、颜色合法与 token 对齐；`validateColorContrast()` 的中性亮/暗表面从 `layouts.json` 的 `side` 预设读取，阻断亮底白字、暗底黑字与近白主色误作指示色等配置错误。品牌表面上的文字与指示色由配置自行决定，不在运行时纠正。

## 背景皮肤

背景皮肤独立于主题模式与配色方案，**默认不加载**（`--skin-image: none`）。

### 皮肤配置

皮肤清单位于 `src/api/skins.json`，由 `mytsa.config.json` 的 `theme.skins.data` 引用；每项字段如下：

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
		"body": 15,
		"iframe": 15
	},
	"mask": "rgba(0, 0, 0, 0.15)"
}
```

| 字段      | 说明                                             |
| --------- | ------------------------------------------------ |
| `src`     | 全尺寸原图，作为页面背景                         |
| `thumb`   | 缩略图，仅用于设置面板列表，缺省回退到 `src`     |
| `opacity` | 六区默认透明度对象；旧版数字写法会同时应用到六区 |
| `mask`    | 默认整页蒙层颜色                                 |

`opacity` 对象支持六个独立字段：`logo`（左侧标识）、`side`（侧栏）、`header`（顶栏）、`tabs`（标签）、`body`（框架主题）、`iframe`（内容组件），取值均为 0-100。旧配置缺少 `tabs` 时沿用 `header`，缺少 `logo` 时沿用 `side`。

### 透明度

设置面板提供六个独立滑块：

- **左侧标识**（`skin-logo-opacity`）— 控制 LOGO 背景的不透明度，位于第一项
- **左侧菜单**（`skin-menu-opacity`）— 控制 `.layui-side-scroll` 菜单区背景的不透明度，外层 `.layui-side` 不设底色，由标识与菜单区分别控制
- **右侧顶栏**（`skin-header-opacity`）— 控制右侧顶栏背景的不透明度
- **右上标签**（`skin-tabs-opacity`）— 控制右上标签栏背景的不透明度
- **框架主题**（`skin-body-opacity`）— 控制 `layui-body` 背景的不透明度
- **内容组件**（`skin-iframe-opacity`）— 控制 iframe 背景的不透明度

透明度取值 0% 表示完全不透明（不透出皮肤），100% 表示完全透明。选中皮肤后分别按 `--skin-logo-alpha`、`--skin-menu-alpha`、`--skin-header-alpha`、`--skin-tabs-alpha`、`--skin-body-alpha`、`--iframe-skin-alpha` 半透明，背景图透出。`--skin-header-tab-alpha` 保留为旧版兼容变量，继续跟随右侧顶栏透明度。未选皮肤时 `#tsa_app_body.layui-body` 保持浅色 `#f2f2f2` 实底；选中皮肤后该区域以同一固定默认色为基色，仅按 `--skin-body-alpha` 变透明，不随配色方案改变。标签栏左右滚动箭头使用 `--tsa-tab` 实底并置于 tab 列表之上，不随右上标签透明度透出下方内容；标签页操作仅保留右键菜单（关闭当前/其它/全部）。

选中皮肤时按配置中的六个 `opacity` 字段分别初始化对应滑块；旧版数字写法会同时初始化六区，旧版四区对象缺少的 `tabs` 沿用 `header`、`logo` 沿用 `side`。滑块拖拽期间按帧（requestAnimationFrame）合并更新，只同步可见 iframe；松手后全量同步所有 iframe。

切换配色方案时背景皮肤自动还原为「无背景」：清除皮肤选择并重新应用皮肤状态，面板同步切到「无背景」选中态并禁用透明度滑块；各区透明度偏好保留，下次选中皮肤时继续沿用。

### 整页蒙层

由 `body::after` 实现，蒙层取色器开启 `alpha` 通道。存于 `skin-mask-color`。未设置时取当前内容区背景色派生默认蒙层。

## iframe 主题同步

主框架通过 `postMessage` 向 iframe 推送主题变化，消息类型 `mytsa-theme`。

### 同步范围

主框架维护三组 CSS 变量：

**背景变量**（`full` / `reset` 同步）：

- `--tsa-body-bg`、`--tsa-card-bg`、`--tsa-text`、`--tsa-border-muted`

**强调变量**（每次都同步）：

- `--skin-alpha`（取 iframe 专用的 `--iframe-skin-alpha`）、`--tsa-side-border`、`--tsa-selected-text`
- `--global-selected-color`、`--global-accent-color`、`--global-tab-color`、`--global-header-color`
- `--global-color-1` ~ `--global-color-10`

### 同步模式

| 模式      | 触发场景          | 行为                               |
| --------- | ----------------- | ---------------------------------- |
| `full`    | 切换主题模式      | 推送模式意图 + 强调变量，写缓存    |
| `accent`  | 配色 / 透明度变化 | 只推强调变量，合并缓存             |
| `reset`   | 重置主题偏好      | 清除 iframe 主题缓存并恢复默认模式 |
| `visible` | 滑块拖拽          | 只推可见 iframe，不写缓存          |

### 子页首屏

iframe 子页加载时同步读取同源 localStorage 中的 `theme-iframe-vars` 缓存，避免等待 `postMessage` 造成的明暗闪烁。皮肤透明度则直接读取父页面的 `--iframe-skin-alpha`。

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
| `skin-background`     | 当前皮肤 id       |
| `skin-logo-opacity`   | 左侧标识透明度    |
| `skin-menu-opacity`   | 左侧菜单透明度    |
| `skin-header-opacity` | 右侧顶栏透明度    |
| `skin-tabs-opacity`   | 右上标签透明度    |
| `skin-body-opacity`   | 框架主题透明度    |
| `skin-iframe-opacity` | 内容组件透明度    |
| `skin-mask-color`     | 整页蒙层颜色      |

面板底部的“主题重置”会清除以上全部键并刷新页面，恢复配置中的默认模式、配色与皮肤；iframe 主题缓存会一并清除。
