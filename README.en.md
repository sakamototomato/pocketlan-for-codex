# PocketLAN for Codex

[简体中文](README.md) · **English** · [日本語](README.ja.md)

Access Codex sessions on your Windows PC from any device with a browser on the same local network. Use a phone, tablet, or another computer to read task output, send messages and screenshots, or approve pending actions. Codex and your project files stay on the Windows PC.

## What you need

- A device with a modern browser that can reach the Windows PC over the same local network, using Wi-Fi or Ethernet.
- A 64-bit Windows 10 or 11 PC (x64 or ARM64) with Node.js 20 or later and the Codex CLI. Sign in to Codex on the PC and open the session you want to access.

## Connect from another device

1. Extract the entire [`pocketlan-for-codex-windows-online.zip`](https://github.com/sakamototomato/pocketlan-for-codex/releases/latest/download/pocketlan-for-codex-windows-online.zip) archive on the PC and double-click `start.cmd`. The launcher exits if it cannot find Codex. It checks for an installed or cached copy of Node.js first. If needed, it downloads the matching runtime from the official Node.js site and verifies its checksum. The ZIP includes the web interface and service dependencies.
2. Set a password for this run and press Enter. Typing is hidden. Any nonempty password works, including a single digit. Wait for `Service started` and the HTTPS address. Keep the window open while using the service.
3. On first use, transfer the public certificate `codex-lan-ca.cer` from the PC to the device you want to use, or download it from the HTTP address shown in the window. Compare its SHA-256 fingerprint with the one on the **PC** before installing it. On Android, search Settings for “CA certificate” and install the file. On iPhone, install the profile and enable trust under Settings → General → About → Certificate Trust Settings.
4. Open the HTTPS address shown on the PC (usually `https://codex.local`) in that device's browser. Enter the same password and select your Codex session.

The startup window uses English. The web interface follows your browser language and lets you switch between English, Japanese, and Simplified Chinese.

## Access and local data

Anyone who signs in can read loaded sessions, command output, and file changes, send instructions, and approve actions on the PC. Share the password only with people you trust to operate the PC. Allow the service through the Windows firewall only on trusted private networks and keep the ports off the public internet.

The service uses TCP ports 80 and 443 and mDNS. If the name is already in use, set `CODEX_LAN_NAME` to a different hostname, restart the service, and install the certificate for the new name.

The password verifier and signed-in sessions live in memory. To change a forgotten password, stop the service and run `start.cmd` again. All devices must sign in again. Signing out in the browser revokes that browser session.

The data directory defaults to `%LOCALAPPDATA%\HomePcAgent`. Set `CODEX_LAN_DATA` to change it. It contains the PC's HTTPS private key. Keep it private and distribute only the project files. The site certificate is valid for 397 days. When it expires, stop the service, move the hostname's certificate directory to a private backup, and restart. Trust the new certificate on your devices and remove the old one.

[MIT LICENSE](LICENSE) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)
