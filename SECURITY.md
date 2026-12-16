# Reporting a security issue

Use [GitHub private vulnerability reporting](https://github.com/sakamototomato/pocketlan-for-codex/security/advisories/new) to contact the maintainer. Include the release or commit, the affected component, the impact, and the observations needed to investigate. Remove passwords, session cookies, private keys, and Codex conversation content from attachments.

PocketLAN is designed for a trusted local network. A signed-in browser can send instructions to Codex and approve operations on the host PC. Compare the certificate fingerprint on the connecting device with the one displayed on the PC before trusting the certificate.
