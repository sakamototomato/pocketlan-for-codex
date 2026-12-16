# PocketLAN for Codex

**简体中文** · [English](README.en.md) · [日本語](README.ja.md)

PocketLAN for Codex 让你从同一局域网内任何带浏览器的设备访问 Windows PC 上的 Codex 会话。用手机、平板或另一台电脑打开网页，就能查看任务输出、发送消息和截图，或批准待确认的操作。Codex 在 Windows PC 上运行，项目文件也保存在那里。

## 使用条件

- **网络**：访问设备和运行 Codex 的 PC 连接到同一个局域网，可以使用有线网络或 Wi-Fi。
- **PC**：64 位 Windows 10/11（x64 或 ARM64）、Node.js 20 或以上，以及已安装并登录的 Codex CLI。先在 PC 上打开要访问的 Codex 会话。
- **访问设备**：能访问该 PC 的设备和现代浏览器。

## 首次启动

1. 在 PC 上完整解压 [`pocketlan-for-codex-windows-online.zip`](https://github.com/sakamototomato/pocketlan-for-codex/releases/latest/download/pocketlan-for-codex-windows-online.zip)，双击 `start.cmd`。启动器会先查找本机 Codex，找不到就退出。随后它会检查已安装和已缓存的 Node.js，仅在缺少兼容版本时从 Node.js 官网下载对应架构的运行时并校验。网页和服务依赖已随 ZIP 提供。
2. 在 PC 窗口中设置本次访问密码，输入时字符会隐藏。密码只需非空，可以只用一位数字。按回车，等窗口显示 `Service started` 和访问地址。
3. 按启动窗口提示，将公开证书 `codex-lan-ca.cer` 传到要访问服务的设备。也可以从窗口显示的 HTTP 地址下载，安装前要和 **PC 窗口**核对证书的 SHA-256 指纹。iPhone 安装描述文件后，在「设置 → 通用 → 关于本机 → 证书信任设置」开启对该证书的信任。Android 可在设置里搜索「安装 CA 证书」。
4. 在访问设备的浏览器中打开窗口显示的 HTTPS 地址（默认为 `https://codex.local`），输入刚设的密码。服务运行期间保持 PC 启动窗口打开。

服务使用 TCP 80、443 和 mDNS。遇到名称冲突，可在终端设置 `CODEX_LAN_NAME` 为其他主机名后重新启动，并安装该名称对应的证书。

## 密码与访问权限

PC 启动窗口使用英语。网页支持简体中文、English 和日本語，首次打开时跟随浏览器语言，可在顶部语言菜单中切换。

本次密码的校验值和已登录会话仅保存在服务进程内存中。更改或忘记密码时，在 PC 上停止服务，重新双击 `start.cmd` 设置密码。所有设备都需要用本次密码重新登录。旧版留下的 `password.json` 和通行密钥登记文件可以删除。

登录者可以查看当前用户已加载的会话、命令输出和文件差异，还可以发送指令并批准 PC 上的操作。把密码仅交给有权操作这台 PC 的人，Windows 防火墙仅向受信任的专用网络开放服务，避免将端口转发到公网。退出浏览器前可点「退出登录」撤销当前会话。

发布时只分发项目文件。数据目录默认为 `%LOCALAPPDATA%\HomePcAgent`，也可以用 `CODEX_LAN_DATA` 指定。它包含本机的 HTTPS 私钥，应保存在当前 Windows 用户的私有目录。站点证书有效期为 397 天。到期时，停止服务，将数据目录内以站点域名命名的证书子目录移到私有备份位置，重新启动并让设备信任新证书，再从设备中移除旧证书。

[MIT LICENSE](LICENSE) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)
