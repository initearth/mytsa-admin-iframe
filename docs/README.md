# MyTSA 文档

MyTSA 是基于 [Layui](https://layui.dev/) 的 iframe 后台管理系统前端模板，使用原生 HTML、CSS 与 JavaScript 开发。

**在线预览**：<https://initearth.github.io/mytsa-admin-iframe/>

## 文档导航

| 文档                               | 说明                                                                              |
| ---------------------------------- | --------------------------------------------------------------------------------- |
| [快速开始](./getting-started.md)   | 环境要求、安装、启动与目录结构                                                    |
| [配置说明](./configuration.md)     | `mytsa.config.json`、`colors.json`、`layouts.json`、`skins.json` 等               |
| [核心模块](./modules.md)           | admin、menu、tabPage、theme、themeColor、scope、storage、frame、iframe、watermark |
| [主题与皮肤](./theme.md)           | 主题模式、配色方案、布局预设、背景皮肤与 iframe 同步机制                          |
| [请求模块](./request.md)           | 自有 axios 实例、双凭据认证策略、拦截器、取消与静态 Mock                          |
| [构建与部署](./build-deploy.md)    | 构建流程、产物校验、静态服务器部署示例                                            |
| [开发与质量保障](./development.md) | 脚本、测试、Lint、CI 与提交规范                                                   |

## 特性速览

- 左侧菜单 + 顶部导航 + 多标签页的后台布局，支持侧栏折叠与移动端适配
- 标签页按需创建 iframe，支持会话恢复、状态保留与数量上限；恢复会话时只加载当前标签
- 主题模式（`light` / `dark`）与 9 组配色方案（知予白、高级黑、拂晓蓝、极客蓝、极光绿、酱紫色、火山红、日暮橙、薄暮蓝），角色全部由 `colors.json` 显式声明
- 四区布局预设（侧栏、顶栏、标签栏、LOGO）与配色方案通过 `tsa-*` token 对齐
- 背景皮肤独立于主题与配色，提供六区独立透明度与整页蒙层，默认不加载
- iframe 子页主题同步（`postMessage`），按 `site.scope` 隔离本地存储
- iframe 水印组件，仅在存在 `.watermark` 容器时绘制
- 请求模块：自有 axios 实例、token / session 双凭据策略、受控 API 注入、响应信封解包、取消与静态 Mock
- 构建产物内容哈希、首屏 loading 收尾、打印样式与 404 页面
