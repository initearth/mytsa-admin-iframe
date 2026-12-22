# 核心模块

MyTSA 的后台模块通过 Layui 模块系统注册，入口为 `src/component/mytsa/mytsa.js`。

## 模块注册

```js
layui.extend({
	admin: '{/}module/admin',
	tabPage: '{/}module/tabPage',
	menu: '{/}module/menu',
	scope: '{/}module/scope',
	storage: '{/}module/storage',
	frame: '{/}module/frame',
	themeColor: '{/}module/themeColor',
	theme: '{/}module/theme',
});
```

## admin（后台主控制器）

模块名：`admin`，路径：`src/component/mytsa/module/admin.js`

负责整体初始化流程：加载配置 → 渲染 LOGO、菜单、标签页、主题 → 首屏 loading 收尾。

### 主要方法

| 方法                                 | 说明                                                      |
| ------------------------------------ | --------------------------------------------------------- |
| `render(options?)`                   | 启动初始化；不传参数时从 `api/mytsa.config.json` 加载配置 |
| `apply(configuration)`               | 应用配置对象，依次渲染各部分                              |
| `getConfiguration()`                 | 返回当前已加载的 `mytsa.config` 配置（未加载时为空对象）  |
| `setConfigurationPath(path)`         | 设置配置文件路径                                          |
| `setConfigurationProvider(provider)` | 替换配置加载实现（返回 Promise）                          |
| `changeTheme()`                      | 切换主题（委托给 theme 模块）                             |
| `refresh()`                          | 刷新当前标签页 iframe                                     |
| `changePage(data)`                   | 切换或新增标签页                                          |
| `logout(callback)`                   | 设置注销逻辑，callback 可返回 `Promise<boolean>`          |

### 初始化流程

1. `startLoaderGuard()` 启动首屏兜底定时器（默认 10 秒强制结束 loading）
2. 加载配置（`configurationProvider`），失败时 `reportError` 弹出可重试的错误面板
3. `apply()` 依次执行：
    - `logoRender` — 渲染 LOGO 与标题
    - `menuRender` — 加载并渲染侧边菜单
    - `bodyRender` — 初始化标签页、绑定菜单点击
    - `themeRender` — 应用主题、配色与皮肤
4. `keepLoad()` 竞速：菜单就绪 + 首页 iframe 加载完成 vs `other.keepLoad` 超时，先到者结束 loading

## menu（侧边菜单）

模块名：`menu`，路径：`src/component/mytsa/module/menu.js`

### 主要方法

| 方法              | 说明                                         |
| ----------------- | -------------------------------------------- |
| `render(opt)`     | 渲染菜单，返回实例                           |
| `click(callback)` | 绑定菜单项点击回调，回调接收 `(dom, data)`   |
| `selectItem(id)`  | 按 id 选中菜单项并展开父级                   |
| `collapse()`      | 折叠 / 展开侧栏                              |
| `skin(skin)`      | 切换菜单主题（`dark-theme` / `light-theme`） |

### 渲染选项

| 选项            | 类型       | 默认         | 说明                              |
| --------------- | ---------- | ------------ | --------------------------------- |
| `elem`          | `string`   | —            | 容器 id                           |
| `async`         | `boolean`  | `true`       | 是否异步加载数据                  |
| `url`           | `string`   | —            | 数据接口地址                      |
| `method`        | `string`   | `GET`        | 请求方法                          |
| `accordion`     | `boolean`  | —            | 是否手风琴模式                    |
| `data`          | `Array`    | `[]`         | 同步数据（`async: false` 时使用） |
| `defaultOpen`   | `number`   | —            | 默认展开的根菜单索引              |
| `defaultSelect` | `string`   | —            | 默认选中的菜单 id                 |
| `theme`         | `string`   | `dark-theme` | 菜单主题                          |
| `change`        | `function` | —            | 菜单项变化回调                    |
| `error`         | `function` | —            | 加载失败回调                      |
| `done`          | `function` | —            | 渲染完成回调                      |

菜单数据通过 `layui.request` 加载；折叠侧栏时子菜单以悬浮形式展示。

## tabPage（多标签页）

模块名：`tabPage`，路径：`src/component/mytsa/module/tabPage.js`

### 主要方法

| 方法                            | 说明                                     |
| ------------------------------- | ---------------------------------------- |
| `render(opt)`                   | 渲染标签页容器，返回实例                 |
| `click(callback)`               | 绑定标签切换回调，回调接收 `(id)`        |
| `changePage(opt)`               | 切换或新增标签页                         |
| `refresh(time)`                 | 刷新当前标签页 iframe                    |
| `positionTab()`                 | 滚动到当前激活标签                       |
| `removeTab(id?)`                | 删除指定标签（不传则删除全部可关闭标签） |
| `removeOtherTab()`              | 关闭其他标签                             |
| `removeCurrentTab()`            | 关闭当前标签                             |
| `changeTabTitleById(id, title)` | 动态修改标签标题                         |
| `clear()`                       | 清空标签会话缓存                         |

### 渲染选项

| 选项         | 类型       | 默认    | 说明                          |
| ------------ | ---------- | ------- | ----------------------------- |
| `elem`       | `string`   | —       | 容器 id                       |
| `data`       | `Array`    | —       | 初始标签列表                  |
| `index`      | `number`   | `0`     | 默认激活的标签索引            |
| `session`    | `boolean`  | `false` | 是否保存会话到 sessionStorage |
| `tabMax`     | `number`   | —       | 标签数量上限                  |
| `scope`      | `string`   | —       | 站点标识，传递给 iframe URL   |
| `closeEvent` | `function` | —       | 关闭标签后的回调              |
| `success`    | `function` | —       | 渲染成功回调                  |

### 关键特性

- **按需创建 iframe**：标签首次激活时才写入 iframe，会话恢复时只加载当前页，其余保持空容器
- **加载守卫**：每个 iframe 有 15 秒超时，失败时显示带「重新加载」按钮的错误遮罩
- **会话恢复**：`session: true` 时，标签列表与当前激活 id 存于 sessionStorage
- **官方 tabs API**：由 `layui.tabs` 的 `render` / `add` / `change` / `refresh` 驱动，监听 `afterChange` / `afterClose` 同步状态与会话
- **关闭操作**：支持关闭按钮、鼠标中键、键盘 Enter / Space，以及右键菜单（关闭当前 / 其他 / 全部）
- **标签滚动**：支持鼠标滚轮与触摸滑动滚动标签栏

## theme（主题与皮肤）

模块名：`theme`，路径：`src/component/mytsa/module/theme.js`

`render(option, options)` 加载配色、布局预设与皮肤数据并应用主题；`options.styleTarget = 'stylesheet'` 时将变量写入独立 `#mytsa-theme-vars` 样式节点。详见 [主题与皮肤](./theme.md)。

## themeColor（配色纯函数）

模块名：`themeColor`，路径：`src/component/mytsa/module/themeColor.js`

不依赖 DOM 的颜色解析工具，便于独立测试与复用：

| 方法                                                | 说明                                                          |
| --------------------------------------------------- | ------------------------------------------------------------- |
| `parseRgb(color)`                                   | 解析十六进制或 `rgb()/rgba()` 为 `[r, g, b]`，失败返回 `null` |
| `parseColorValue(color)`                            | 解析为 `{ rgb, alpha }`，无法识别时返回 `null`                |
| `formatColorValue(rgb, alpha)`                      | 将 rgb 与不透明度格式化为 CSS 颜色值                          |
| `hslToHex(h, s, l)` / `rgbToHsl(rgb)`               | HSL 与十六进制 / RGB 互转                                     |
| `relativeLuminance(color)`                          | WCAG 相对亮度                                                 |
| `luminanceOn(color, backdrop)`                      | 半透明前景合成到背景后的相对亮度                              |
| `contrastRatio(first, second)`                      | 前景在背景上的 WCAG 对比度                                    |
| `contrastOnValue(foreground, background)`           | 按合成后的颜色计算对比度                                      |
| `isLightColor(color)` / `isLightSurface(color)`     | 按相对亮度判断表面明暗（阈值 0.179）                          |
| `isDarkHeaderText(value)`                           | 判断文字色是否为白色系                                        |
| `getReadableTextColor(color)`                       | 按对比度返回黑或白文字                                        |
| `withAlpha(color, alpha)`                           | 替换颜色 alpha 通道                                           |
| `getThemeTextColor(background, shades, forceLight)` | 从色阶派生满足 4.5 对比度的同色相文字色                       |
| `getContrastText(color, shades, forceLight)`        | 有 shades 时取同色相文字色，否则返回黑 / 白                   |
| `normalizeDarkText(value, background, shades)`      | 归一化暗底上的纯白文字                                        |

主题角色文字色、指示色与开关配色全部由 `colors.json` 显式配置，运行时不调用对比度改写逻辑。

## scope（站点标识）

模块名：`scope`，路径：`src/component/mytsa/module/scope.js`

| 方法                      | 说明                               |
| ------------------------- | ---------------------------------- |
| `appendScope(url, scope)` | 给 URL 追加 `mytsa_scope` 查询参数 |

`appendScope` 会跳过绝对 URL 与已含 `mytsa_scope` 的地址，保留 hash 片段。

## storage（安全存储）

模块名：`storage`，路径：`src/component/mytsa/module/storage.js`

同时作为 Layui 模块与 iframe 子页全局（`window.MytsaStorage`）提供。

| 方法                        | 说明                             |
| --------------------------- | -------------------------------- |
| `local(prefix?)`            | 创建带前缀的 localStorage 包装   |
| `session(prefix?)`          | 创建带前缀的 sessionStorage 包装 |
| `createStore(type, prefix)` | 通用创建方法                     |

返回的 store 对象提供：`get(key)`、`set(key, value)`、`setMany(values)`、`remove(key)`、`getJSON(key)`、`setJSON(key, value)`。

所有读写方法均做 try/catch，存储不可用时静默降级。方法不依赖 `this`，可安全解构使用。

## frame（iframe 加载状态）

模块名：`frame`，路径：`src/component/mytsa/module/frame.js`

| 方法                   | 说明                                                               |
| ---------------------- | ------------------------------------------------------------------ |
| `isFrameLoaded(frame)` | 判断 iframe 是否已完成导航（排除 `about:blank`，跨域按已加载处理） |
| `waitFrameLoad(frame)` | 返回 Promise，iframe 加载完成时 resolve                            |

## iframe（子页入口）

入口文件：`src/component/iframe/iframe.js`，首屏预置：`src/component/iframe/theme-bootstrap.js`

iframe 子页引入后自动完成：

1. 判断是否嵌入主框架（`window.self !== window.top`），是则添加 `mytsa-embedded` 类使背景透明
2. 同步读取父页面的 iframe 专用皮肤透明度（`--iframe-skin-alpha`）
3. 同步读取同源 localStorage 中的主题缓存（`theme-iframe-vars`），首屏无闪烁
4. 监听 `message` 事件，仅接受**父窗口**下发的同源 `mytsa-theme` 消息
5. 按需加载 `dark.css`（深色模式才下载），样式就绪后再挂 `.dark` 类

### postMessage 协议

主框架 `theme.js` 向 iframe 发送的消息格式：

```js
{
  type: 'mytsa-theme',
  mode?: 'dark',          // full 同步时携带
  vars?: { '--skin-alpha': '0.85', ... },  // CSS 变量键值对
  reset?: true,           // 重置时为 true
  names?: string[]        // reset 时要清除的变量名列表
}
```

子页校验：`event.origin === window.location.origin` 且 `event.source === window.parent`。

## watermark（水印）

模块名：`watermark`，路径：`src/component/iframe/module/watermark.js`

仅在页面存在 `.watermark` 容器时绘制，未放置容器的页面不执行任何逻辑。

### 使用

```js
layui.use(['watermark'], function () {
	layui.watermark.render({
		text: '13888888888',
		fontSize: 11,
		color: '#cccccc',
		opacity: 0.2,
		rotate: -15,
	});
});
```

### 选项

| 选项         | 类型     | 默认          | 说明           |
| ------------ | -------- | ------------- | -------------- |
| `text`       | `string` | `13888888888` | 水印文字       |
| `fontSize`   | `number` | `11`          | 字号           |
| `fontFamily` | `string` | —             | 字体           |
| `color`      | `string` | `#cccccc`     | 文字颜色       |
| `opacity`    | `number` | `0.2`         | 透明度         |
| `tileWidth`  | `number` | `100`         | 平铺宽度       |
| `tileHeight` | `number` | `100`         | 平铺高度       |
| `offsetX`    | `number` | `50`          | 水平偏移       |
| `offsetY`    | `number` | `50`          | 垂直偏移       |
| `rotate`     | `number` | `-15`         | 旋转角度       |
| `zIndex`     | `number` | `10`          | 层级           |
| `target`     | `string` | `.watermark`  | 目标容器选择器 |

水印以 canvas 生成平铺背景图，在每个 `.watermark` 容器内追加 `.mytsa-watermark-layer` 覆盖层，不影响业务内容交互。
