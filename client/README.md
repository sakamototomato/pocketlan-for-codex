# 浏览器会话前端

## 修改入口

| 目录 | 职责 |
| --- | --- |
| `app/` | 组合登录页、会话工作区和全局提示 |
| `features/auth/` | 本次启动密码登录和认证状态 |
| `features/session/` | 会话选择、WebSocket 生命周期、历史消息和审批表单 |
| `components/ui/` | 共享按钮、图标按钮、列表选择器和对话框 |

目录参考 Bulletproof React 的按功能组织方式。某项功能专用的组件、Hook 和状态规则放在同一目录。应用层组合各功能，共享 UI 通过 props 接收数据。Biome 会检查共享 UI 对应用层和功能层的反向导入。

## 样式与交互

颜色和圆角统一在根目录的 `tailwind.config.cjs` 中定义。Tailwind 和 daisyUI 提供布局和主题样式。表单使用 Headless UI 的 Input、Textarea、Listbox 和 Combobox。共用选择器支持多行选项说明。图标按钮使用 Lucide SVG，并通过中文标签说明操作。表单提交按钮显式声明 `type="submit"`。弹窗使用原生 `dialog`，会话记录支持键盘聚焦滚动。

会话协议事件在 `useSession.js` 中接收，在 `session.mjs` 中合并状态。调整消息渲染时，保留流式批处理、历史记录与实时消息的合并，以及用户上翻时的滚动位置。

## 开发与验证

在项目根目录运行以下命令。

- `npm start` 构建页面并启动局域网服务。Windows 也可以双击 `start.cmd`。
- 服务运行期间，在第二个终端执行 `npm run dev` 可监听前端源码并重新构建。刷新浏览器即可查看修改。
- `npm run format` 格式化前端源码。提交前运行 `npm run check` 检查格式、导入顺序、Hooks、可访问性规则和生产构建。
- `node scripts/check-password.mjs` 验证每次启动的密码相互独立，以及取消设置时会中止启动。
- 服务运行时，让 Edge 信任本机的站点 CA，并将 `NODE_EXTRA_CA_CERTS` 指向数据目录内该域名下的 `ca.pem`。设置 `WEB_TEST_PASSWORD` 后执行 `node scripts/check-web.mjs`。它会创建临时会话，用 Edge 检查登录、审批、回复、滚动、重连与手机和桌面布局。
