# 主题与皮肤

主题系统由三个独立维度组成：**主题模式**（明暗）、**配色方案**（六处颜色）与**背景皮肤**（图片 + 透明度 + 蒙层）。皮肤始终独立；主题模式决定配色方案是否参与着色。

## 主题模式

| id      | 名称     | 说明                                                                                                                    |
| ------- | -------- | ----------------------------------------------------------------------------------------------------------------------- |
| `light` | 浅色模式 | 默认；左栏、顶栏、标签栏随配色方案变化，右侧弹出面板固定 `#ffffff`；iframe 底色与文字固定为浅色，仅强调色随配色方案变化 |
| `dark`  | 深色模式 | 背景固定暗色；左侧菜单、顶栏、标签栏文字与选中色跟随所选配色                                                            |

深色模式下：

- 左栏/LOGO 为 `#23292e`、顶栏为 `#141414`、标签栏为 `#1e1e1e`、`layui-body` 背景为 `#1c1b22`，均来自 `dark.json` 全局暗色基线
- 右侧弹出面板固定 `#1f1f1f` 背景；左侧菜单、顶栏与标签栏文字及选中色跟随所选配色
- 仅调整文字色、边框、选中态，以及 Layui 组件的必要暗色样式
- iframe 子页浅色样式由 `light.css` 提供并并入首屏样式，暗色样式由 `dark.css` 按需加载；样式就绪后再挂 `.dark` 类并移除 `.light`，避免闪烁
- 配色方案（包括默认的「默认青绿」）不改写入 iframe 的底色与文字，所有方案在 iframe 内保持一致；仅主色、按钮、进度等强调色继续联动

暗色基线配置位于 `src/api/dark.json`，由 `theme.dark.data` 引用；每个配色方案的 `dark` 分组可按需覆盖其中的背景与强调色。

## 配色方案

配色方案决定侧栏、主色、LOGO、顶栏、顶栏文字、标签栏六处颜色，以及一组色阶。当前提供 8 组方案：高级黑、拂晓蓝、极客蓝、极光绿、酱紫、火山、日暮、薄暮，默认方案为「高级黑」；浅色模式完整生效，深色模式下文字与强调色继续联动。中国传统色参考页继续使用独立的 `api/chinese-colors.json`。

配色方案按使用区域分组：

| 分组     | 字段                 | CSS 变量                  | 说明                               |
| -------- | -------------------- | ------------------------- | ---------------------------------- |
| `global` | `selected`           | `--global-selected-color` | 主色（选中色）                     |
| `global` | `shades`             | `--global-color-1` ~ `5`  | 色阶（由浅到深）                   |
| `header` | `bg`                 | `--scheme-header`         | 顶栏背景色                         |
| `header` | `text`               | `--scheme-header-text`    | 顶栏文字色（缺省按背景色自动计算） |
| `tabs`   | `bg`                 | `--scheme-tab`            | 标签栏背景色                       |
| `side`   | `bg`                 | `--scheme-side`           | 侧栏背景色                         |
| `side`   | `logo`               | `--scheme-logo`           | LOGO 背景色                        |
| `body`   | `bg`                 | `--scheme-body-bg`        | 内容区背景色                       |
| `dark`   | `color/headerBg/...` | —                         | 深色模式下按方案覆盖               |

顶栏文字色优先级：`colors.json[].header.text` > 深色配置中的 `headerText` > 按背景色自动计算（WCAG 相对亮度）。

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
| `opacity` | 四区默认透明度对象；旧版数字写法会同时应用到四区 |
| `mask`    | 默认整页蒙层颜色                                 |

`opacity` 对象支持四个独立字段：`side`（侧栏）、`header`（顶栏标签）、`body`（框架主题）、`iframe`（内容组件），取值均为 0-100。

### 透明度

设置面板提供四个独立滑块：

- **左侧菜单**（`skin-menu-opacity`）— 控制 logo、侧栏与菜单树背景的不透明度
- **顶栏标签**（`skin-header-tab-opacity`）— 控制顶栏与标签栏背景的不透明度
- **框架主题**（`skin-body-opacity`）— 控制 `layui-body` 背景的不透明度
- **内容组件**（`skin-iframe-opacity`）— 控制 iframe 背景的不透明度

透明度取值 0% 表示完全不透明（不透出皮肤），100% 表示完全透明。选中皮肤后分别按 `--skin-menu-alpha`、`--skin-header-tab-alpha`、`--skin-body-alpha`、`--iframe-skin-alpha` 半透明，背景图透出。未选皮肤时 `#tsa_app_body.layui-body` 保持浅色 `#f2f2f2` / 深色 `#17171a` 实底；选中皮肤后该区域以同一固定默认色为基色，仅按 `--skin-body-alpha` 变透明，不随配色方案改变。标签栏左右滚动箭头使用 `--scheme-tab` 实底并置于 tab 列表之上，不随顶栏标签透明度透出下方内容；标签页操作仅保留右键菜单（关闭当前/其它/全部）。

选中皮肤时按配置中的四个 `opacity` 字段分别初始化对应滑块；旧版数字写法会同时初始化四区。滑块拖拽期间按帧（requestAnimationFrame）合并更新，只同步可见 iframe；松手后全量同步所有 iframe。

### 整页蒙层

由 `body::after` 实现，蒙层取色器开启 `alpha` 通道。存于 `skin-mask-color`。未设置时取当前内容区背景色派生默认蒙层。

## iframe 主题同步

主框架通过 `postMessage` 向 iframe 推送主题变化，消息类型 `mytsa-theme`。

### 同步范围

主框架维护三组 CSS 变量：

**背景变量**（`full` / `reset` 同步）：

- `--scheme-body-bg`、`--scheme-card-bg`、`--scheme-text`、`--scheme-border-muted`

**强调变量**（每次都同步）：

- `--skin-alpha`（取 iframe 专用的 `--iframe-skin-alpha`）、`--scheme-side-border`、`--scheme-selected-text`
- `--global-selected-color`、`--global-tab-color`、`--global-header-color`
- `--global-color-1` ~ `--global-color-5`

### 同步模式

| 模式      | 触发场景          | 行为                                        |
| --------- | ----------------- | ------------------------------------------- |
| `full`    | 切换到暗黑模式    | 推送背景变量 + 强调变量，挂 `.dark`，写缓存 |
| `accent`  | 配色 / 透明度变化 | 只推强调变量，合并缓存                      |
| `reset`   | 切换到浅色模式    | 清除 iframe 暗黑模式与变量，写缓存          |
| `visible` | 滑块拖拽          | 只推可见 iframe，不写缓存                   |

### 子页首屏

iframe 子页加载时同步读取同源 localStorage 中的 `theme-iframe-vars` 缓存，避免等待 `postMessage` 造成的明暗闪烁。皮肤透明度则直接读取父页面的 `--iframe-skin-alpha`。

## 存储键

所有主题与皮肤偏好按 `site.scope` 前缀隔离（`mytsa:<scope>:`）：

| 键                        | 说明              |
| ------------------------- | ----------------- |
| `theme-mode`              | 当前主题模式 id   |
| `theme-color`             | 当前配色方案 id   |
| `theme-color-value`       | 当前配色方案 JSON |
| `theme-color-color`       | 当前主色          |
| `theme-color-second`      | 当前标签栏色      |
| `theme-iframe-vars`       | iframe 主题缓存   |
| `skin-background`         | 当前皮肤 id       |
| `skin-menu-opacity`       | 左侧菜单透明度    |
| `skin-header-tab-opacity` | 顶栏标签透明度    |
| `skin-body-opacity`       | 框架主题透明度    |
| `skin-iframe-opacity`     | 内容组件透明度    |
| `skin-mask-color`         | 整页蒙层颜色      |

面板底部的“主题重置”会清除以上全部键并刷新页面，恢复配置中的默认模式、配色与皮肤；iframe 主题缓存会一并清除。
