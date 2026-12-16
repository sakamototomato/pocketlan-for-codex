# Contributing to PocketLAN for Codex

For a bug report, include your Windows version, Node.js and Codex CLI versions, client device and browser, and the steps that led to the problem. For security reports, use the [private reporting instructions](SECURITY.md).

## Develop on Windows

1. Clone the repository and run `npm ci` with Node.js 22.
2. Run `npm start` to build the web client and launch the local service. To test a session from another device, first open a Codex session on the PC under the same Windows account.
3. Run `npm run check` and `node scripts/check-password.mjs` before opening a pull request. For changes to the launcher or distribution, run `npm run package:windows` and test the extracted ZIP.

Describe the user-visible change and how you tested it. Keep the Chinese, English, and Japanese instructions in sync when changing setup or sign-in.
