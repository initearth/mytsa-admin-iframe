# 构建与部署

## 构建说明

Layui 的模块加载依赖 `document.currentScript` 与动态模块路径，因此构建流程采用**静态拷贝、合并与压缩**，而不是将源码打入单个 bundle。Vite 仅用于本地开发服务。

### 构建流程

构建入口：`scripts/build.mjs`，产物输出到 `dist/`。

1. **拷贝** — 将 `src/` 拷贝到临时目录 `dist.tmp/`
2. **构建标记** — `stampMytsaBuild` 注入构建时间戳到 Layui 配置，刷新模块缓存
3. **合并 CSS** — `bundleMytsaCss` / `bundleAdminCss` / `bundleIframeCss` 合并项目样式，减少请求
4. **裁剪图标字体** — `trimIconFont` 删除 eot / svg / ttf，只保留 woff2 / woff（产物减少约 430KB）
5. **压缩** — `minify` 压缩 HTML、CSS 与项目脚本（terser / clean-css / html-minifier-terser）
6. **iframe 样式哈希** — `stampIframeStyles` 为动态加载的 `dark.css` 注入内容哈希
7. **资源哈希** — `hashTree` 计算每文件内容哈希，`stampHtmlAssets` 给 HTML 引用的资源加戳
8. **菜单与配置哈希** — `hashHtmlPages` 重算页面哈希，`stampMenuData` / `stampConfiguration` 给菜单 href 与配置中的本地页面地址加戳
9. **原子替换** — `replaceDirectory` 将临时目录替换为 `dist/`，失败时自动回滚

`src/component/layui/` 保持与 Layui 上游一致，便于后续整目录升级。

### 构建命令

```bash
npm run build
```

## 产物校验

构建完成后运行校验：

```bash
npm run check
```

`scripts/check.mjs` 校验内容：

| 校验项   | 说明                                                                                                |
| -------- | --------------------------------------------------------------------------------------------------- |
| 必要文件 | 11 个 HTML、主题与请求模块、配置、示例页面等 43 个必要文件必须存在                                  |
| 图标字体 | 只保留 woff2 / woff，CSS 不得引用已裁剪格式                                                         |
| 资源引用 | HTML / CSS 中引用的本地资源必须存在                                                                 |
| 主题配置 | `mytsa.config.json`、`colors.json`、`layouts.json`、`skins.json` 字段合法性、token 对齐与对比度校验 |
| 构建标记 | `mytsa.js` 必须注入构建戳                                                                           |
| 页面规范 | 每个 HTML 必须有带戳资源引用、`robots noindex`、`referrer no-referrer`                              |
| 菜单戳   | 菜单中指向本地页面的地址必须带构建戳                                                                |
| 体积预算 | 单文件 ≤ 500KB，分类预算见下表                                                                      |

体积预算：

| 类型                                  | 预算   |
| ------------------------------------- | ------ |
| HTML                                  | ≤ 9KB  |
| 项目脚本（非 layui / axios / plugin） | ≤ 48KB |
| 项目 CSS（非 layui / plugin）         | ≤ 30KB |
| 皮肤图片                              | ≤ 80KB |
| 图片（admin/images）                  | ≤ 40KB |
| 配色配置（api/colors.json）           | ≤ 32KB |
| 中国传统色数据                        | ≤ 80KB |
| 其他 JSON                             | ≤ 20KB |

`component/layui/`、`component/axios/` 与 `theme/plugin/` 为第三方原样拷贝目录，不参与预算。

### 包体校验

```bash
npm run check:package
```

校验 npm 包名、版本、文件清单（`files` 字段）与包体上限。

### 端到端检查

```bash
npm run e2e
```

在临时静态服务上执行 356 项页面、配置与资源链路检查，验证构建产物可正常访问。

## 部署

将 `dist/` 部署到任意静态服务器，默认首页指向 `panel.html`，404 指向 `404.html`。

### 缓存策略建议

- HTML 使用 `no-cache` 或较短缓存
- 带哈希的静态资源使用长期缓存
- 开启 gzip 或 Brotli 压缩
- 将 404 错误页指向 `404.html`

### Nginx 示例

```nginx
root /path/to/dist;
index panel.html;

location ~* \.(js|css|webp|png|svg|gif|ico|woff|woff2|ttf|eot|jpg)$ {
  add_header Cache-Control "public, max-age=31536000, immutable";
}

location ~* \.html$ {
  add_header Cache-Control "no-cache";
}

error_page 404 /404.html;
location = /404.html {
  internal;
}
```

### GitHub Pages

在线预览部署在 GitHub Pages（项目站点），工作流见 `.github/workflows/deploy.yml`。资源路径使用相对路径（`base: './'`），皮肤清单中的 `src` / `thumb` 在 `src/api/skins.json` 中写为 `/theme/skins/<id>/...` 站点根路径；部署到子路径时按实际部署根路径调整皮肤图片前缀。

### 静态托管注意事项

- 后台入口为 `panel.html`，需配置服务器默认首页
- iframe 子页通过 `postMessage` 同步主题，需确保主框架与子页同源
- 菜单、配色、布局预设与皮肤数据默认从 `api/menu.json`、`api/colors.json`、`api/layouts.json`、`api/skins.json` 加载，可在 `mytsa.config.json` 中改为后端接口地址
- 静态部署使用浏览器端 Mock；接入真实后端时在加载 `mock-adapter.js` 前设置 `window.MYTSA_MOCK_API = false`
