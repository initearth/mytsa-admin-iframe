# MyTSA 文档

MyTSA 是基于 [Layui](https://layui.dev/) 的 iframe 后台管理系统前端模板，使用原生 HTML、CSS 与 JavaScript 开发。

**在线预览**：<https://initearth.github.io/mytsa-admin-iframe/>

## 文档导航

| 文档                               | 说明                                                                  |
| ---------------------------------- | --------------------------------------------------------------------- |
| [快速开始](./getting-started.md)   | 环境要求、安装、启动与目录结构                                        |
| [配置说明](./configuration.md)     | `mytsa.config.json` 与 `menu.json` 的字段说明                         |
| [核心模块](./modules.md)           | admin、menu、tabPage、theme、scope、storage、frame、iframe、watermark |
| [主题与皮肤](./theme.md)           | 主题模式、配色方案、背景皮肤与 iframe 同步机制                        |
| [请求模块](./request.md)           | `createHttp` 实例、拦截器、取消、上传下载与鉴权插件                   |
| [构建与部署](./build-deploy.md)    | 构建流程、产物校验、静态服务器部署示例                                |
| [开发与质量保障](./development.md) | 脚本、测试、Lint、CI 与提交规范                                       |

## 特性速览

- 左侧菜单 + 顶部导航 + 多标签页的后台布局，支持侧栏折叠与移动端适配
- 标签页按需创建，支持会话恢复、状态保留与数量上限；恢复会话时只加载当前标签
- 主题模式（light / dark）与 14 组配色方案（香奈儿黑、蒂芙尼蓝、爱马仕橙、克莱因蓝、法拉利红、星巴克绿、卡地亚红、摩卡慕斯、莫兰迪、小米橙、微信绿、小红书红、B站、抖音），支持自定义取色
- 背景皮肤独立于主题与配色，可选图片、透明度与整页蒙层，默认不加载
- iframe 子页主题同步（`postMessage`），按 `site.scope` 隔离本地存储
- iframe 水印组件，仅在存在 `.watermark` 容器时绘制
- 请求模块：实例隔离、拦截器、统一响应与错误、上传下载、取消和可选鉴权插件
- 构建产物内容哈希、首屏 loading 兜底、打印样式与 404 页面
