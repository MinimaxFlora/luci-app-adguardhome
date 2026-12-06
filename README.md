<div align="center">

# 🛡️ luci-app-adguardhome

**LuCI web interface for AdGuard Home — rewritten on the modern client-side JS framework**

[![Release](https://img.shields.io/github/v/release/MinimaxFlora/luci-app-adguardhome?style=flat-square&label=Release&color=2f81f7)](https://github.com/MinimaxFlora/luci-app-adguardhome/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/MinimaxFlora/luci-app-adguardhome/build.yml?style=flat-square&label=Build)](https://github.com/MinimaxFlora/luci-app-adguardhome/actions)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue?style=flat-square)](../LICENSE)
[![Arch](https://img.shields.io/badge/Architecture-all-brightgreen?style=flat-square)](#)

</div>

**English** | [简体中文](docs/README_zh.md) | [繁體中文](docs/README_zh-TW.md) | [日本語](docs/README_ja.md) | [한국어](docs/README_ko.md) | [العربية](docs/README_ar.md) | [Български](docs/README_bg.md) | [বাংলা](docs/README_bn.md) | [Deutsch](docs/README_de.md) | [Ελληνικά](docs/README_el.md) | [Español](docs/README_es.md) | [فارسی](docs/README_fa.md) | [Français](docs/README_fr.md) | [हिन्दी](docs/README_hi.md) | [Bahasa Indonesia](docs/README_id.md) | [Italiano](docs/README_it.md) | [മലയാളം](docs/README_ml.md) | [Nederlands](docs/README_nl.md) | [Polski](docs/README_pl.md) | [Português (BR)](docs/README_pt-BR.md) | [Română](docs/README_ro.md) | [Русский](docs/README_ru.md) | [ไทย](docs/README_th.md) | [Türkçe](docs/README_tr.md) | [Українська](docs/README_uk.md) | [اردو](docs/README_ur-Latn.md) | [Tiếng Việt](docs/README_vi.md)

---

`luci-app-adguardhome` provides a complete LuCI web interface for [AdGuard Home](https://github.com/AdguardTeam/AdGuardHome).
It is a rewrite of [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome): the Lua controller, CBI models and templates were replaced with the modern LuCI client-side JS framework (`form` / `view`), while the procd service, core updater, firewall integration and shell tooling were kept and fixed.

> **Supported firmware:** OpenWrt 23.05+ / ImmortalWrt 24.10+ (LuCI with the client-side JS framework)
> **Architecture:** all (`PKGARCH:=all`)

## Contents

- [Features](#features)
- [Installation](#installation)
- [Getting started](#getting-started)
- [Download acceleration](#download-acceleration)
- [GFW list modes](#gfw-list-modes)
- [Project structure](#project-structure)
- [Configuration reference](#configuration-reference)
- [Permissions and security](#permissions-and-security)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License and acknowledgments](#license-and-acknowledgments)

## Features

| Module | Description |
| --- | --- |
| 🖥️ **Status overview** | Service status, redirection status, one-click access to the AdGuard Home web UI |
| ⚙️ **Three settings tabs** | Basic settings, core settings and other settings, fully backed by UCI |
| 🔄 **Core management** | One-click update and force update with live log output; automatic mirror fallback when GitHub is unreachable |
| 🌐 **Download acceleration** | Selectable mirror (auto / gh-proxy / ghfast / gh-proxy.net / custom) with automatic fallback |
| 🔑 **Password management** | Compute the administrator bcrypt password in the browser |
| 📜 **Log viewer** | Ascending or descending order, UTC or local time, download and clear; large logs only read the tail |
| 📝 **YAML editor** | Built-in CodeMirror with `--check-config` validation before saving; invalid configs are never applied |
| 🧩 **DNS redirection** | None / dnsmasq upstream / port 53 DNAT / port 53 exchange |
| 🚦 **GFW list** | Mode selection (none / upstream DNS split / IPSET split), live status and one-click sync |
| 🌏 **Translations** | 16 languages shipped in separate `luci-i18n-adguardhome-*` packages |

## Installation

### From releases

Download the package matching your firmware from [GitHub Releases](https://github.com/MinimaxFlora/luci-app-adguardhome/releases):

```bash
# opkg / ipk
opkg install luci-app-adguardhome_*.ipk luci-i18n-adguardhome-zh-cn_*.ipk

# apk
apk add --allow-untrusted ./luci-app-adguardhome-*.apk ./luci-i18n-adguardhome-zh-cn-*.apk
```

Language packs are shipped separately, e.g. `luci-i18n-adguardhome-zh-cn`, `luci-i18n-adguardhome-de`, and so on.

### From source

```bash
./scripts/feeds update -a
./scripts/feeds install -a
make menuconfig        # LuCI -> Applications -> luci-app-adguardhome
make package/luci-app-adguardhome/compile V=s
```

## Getting started

1. Open **Services → AdGuard Home** after installation.
2. Enable the service in **Basic settings**. On first start the matching core is downloaded from GitHub.
3. When GitHub is unreachable the updater automatically retries through the configured mirrors.
4. Once the core is ready, open the AdGuard Home web UI (default `http://<router-ip>:3000`).
5. In **Other settings** you can switch the GFW list mode, configure backups and manage cron tasks.

## Download acceleration

The updater tries, in order:

```text
direct GitHub -> built-in mirror 1 -> 2 -> 3 -> custom mirrors
```

- Version detection falls back as well: `api.github.com` (may be rate limited) -> `releases/latest` redirect -> mirrors.
- Built-in mirrors: `https://gh-proxy.com/`, `https://ghfast.top/`, `https://gh-proxy.net/`.
- Select a preferred mirror in **Core settings → Download acceleration**; when it fails the other built-in mirrors are tried automatically.
- Custom prefixes can also be set with `uci set AdGuardHome.AdGuardHome.update_mirror='https://your-mirror/'` (space separated).
- Downloaded archives are validated by size and tar structure before they replace the running core.
- Self-test without direct access: `AGH_DL_SKIP_DIRECT=1 sh /usr/share/AdGuardHome/update_core.sh force`.

## GFW list modes

| Mode | Effect | Requirement |
| --- | --- | --- |
| None | Remove previously installed rules | — |
| Upstream DNS split | Point gfwlist domains to the upstream configured in `gfwupstream`, written to `upstream_dns` | Access to jsdelivr/cdn |
| IPSET split | Generate `ipset.txt`, set `ipset_file` and use it with firewall ipset | **`ipset` package** |

After switching the mode, click **Save & Apply**; the init script re-synchronizes rules in the background. The **Apply GFW list now** button re-downloads at any time. Every write is validated with `--check-config` and rolled back on failure.

## Project structure

```text
.
├── Makefile
├── htdocs/luci-static/resources/view/AdGuardHome/
│   ├── common.js      # shared shell/file helpers
│   ├── base.js        # basic settings, status, core update, GFW mode
│   ├── log.js         # log viewer
│   └── manual.js      # YAML editor
├── po/                # 16 languages and the translation template
└── root/
    ├── etc/
    │   ├── config/AdGuardHome
    │   ├── init.d/AdGuardHome
    │   └── uci-defaults/40_luci-AdGuardHome
    └── usr/share/AdGuardHome/
        ├── update_core.sh    # core updater with mirror fallback
        ├── gfwmode.sh        # GFW mode entry point (idempotent)
        ├── gfw2adg.sh        # upstream DNS split
        └── gfwipset2adg.sh   # IPSET split
```

## Configuration reference

| Option | Default | Description |
| --- | --- | --- |
| `enabled` | `0` | Start the service at boot |
| `binpath` | `/usr/bin/AdGuardHome` | Directory containing the `AdGuardHome` binary |
| `configpath` | `/etc/AdGuardHome.yaml` | AdGuard Home configuration file |
| `workdir` | `/etc/AdGuardHome` | Working directory for data files |
| `httpport` | `3000` | AdGuard Home web UI port, synchronized into `http.address` |
| `redirect` | `dnsmasq-upstream` | DNS redirection mode |
| `logfile` | `/tmp/AdGuardHome.log` | Service log file, `syslog` writes to the system log |
| `core_version` | `latest` | Core channel: `latest` or `beta` |
| `update_mirror` | empty | Custom mirror prefixes, space separated |
| `gfwmode` | `none` | GFW list mode |
| `gfwupstream` | `tcp://208.67.220.220:5353` | Upstream used by the upstream split mode |
| `upprotect` | empty | Files preserved on sysupgrade |
| `backupfile` | empty | Workdir files backed up on shutdown |
| `crontab` | empty | Scheduled tasks |

## Permissions and security

- The frontend never executes shell commands and does not request `exec` permission on `/bin/sh`.
- Privileged actions go through fixed subcommands of `/usr/share/AdGuardHome/luci-helper.sh` (`version`, `check-config`, `log-*`, `gfw-state`, `update-start`, `gfw-sync`, `config-apply`).
- File access uses ubus `file.read/stat/list/write`; the ACL only allows `/etc/AdGuardHome.yaml`, `/etc/AdGuardHome/*`, `/tmp/*`, `/run/*`, `/var/*` and the helper scripts.
- **Save & Apply** uses the standard LuCI implementation; the service is reloaded through the `config.change` trigger registered with `procd_add_reload_trigger`.

## Troubleshooting

- **The UI is still in English:** install the matching `luci-i18n-adguardhome-<lang>` package.
- **“Cannot get version” when updating:** the GitHub API is rate limited or poisoned by DNS; the updater falls back to mirrors. You can also pick another mirror in **Core settings**.
- **Core update fails after upgrading from the old Lua version:** old conffiles lack the new options; `uci-defaults` and the post-install script add them automatically.
- **GFW list download fails:** `cdn.jsdelivr.net` must be reachable; IPSET mode also needs the `ipset` package.
- **Empty log page:** the log file is empty or not configured; logs larger than 200 KB are only loaded from the tail.
- **The UI still looks old after an upgrade:** LuCI resource URLs carry the theme version, so the browser may keep old JS. Press `Ctrl+F5` once.

## Contributing

Issues and pull requests are welcome. Before submitting:

```bash
for f in root/etc/init.d/AdGuardHome root/etc/uci-defaults/* root/usr/share/AdGuardHome/*.sh; do sh -n "$f"; done
node --check htdocs/luci-static/resources/view/AdGuardHome/*.js
python3 -m json.tool root/usr/share/luci/menu.d/luci-app-adguardhome.json >/dev/null
python3 -m json.tool root/usr/share/rpcd/acl.d/luci-app-adguardhome.json >/dev/null
```

Releases are built by GitHub Actions: pushing a `v*` tag builds both ipk and apk packages with the ImmortalWrt SDK.

## License and acknowledgments

This project is based on [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome) and is released under the [Apache License 2.0](../LICENSE).
Thanks to the AdGuard Home team and the OpenWrt/LuCI community.
