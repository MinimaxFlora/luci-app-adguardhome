<div align="center">

<img src="docs/assets/logo.svg" alt="luci-app-adguardhome logo" width="160">

# luci-app-adguardhome

**Run AdGuard Home on OpenWrt without touching a terminal.**

A complete LuCI interface for [AdGuard Home](https://github.com/AdguardTeam/AdGuardHome):
install the core, point DNS at it, keep the blocklists fresh and edit the YAML —
all from the router's web UI.

[![Release](https://img.shields.io/github/v/release/MinimaxFlora/luci-app-adguardhome?style=flat-square&logo=github)](https://github.com/MinimaxFlora/luci-app-adguardhome/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/MinimaxFlora/luci-app-adguardhome/build.yml?style=flat-square&label=build)](https://github.com/MinimaxFlora/luci-app-adguardhome/actions)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](LICENSE)
[![Architecture](https://img.shields.io/badge/architecture-all-brightgreen?style=flat-square)](#)

<sub>**English** · [简体中文](docs/README_zh.md) · [繁體中文](docs/README_zh-TW.md) · [日本語](docs/README_ja.md) · [한국어](docs/README_ko.md) · [Deutsch](docs/README_de.md) · [Español](docs/README_es.md) · [Français](docs/README_fr.md) · [Italiano](docs/README_it.md) · [Português (Brasil)](docs/README_pt-BR.md) · [Nederlands](docs/README_nl.md) · [Polski](docs/README_pl.md) · [Română](docs/README_ro.md) · [Русский](docs/README_ru.md) · [Українська](docs/README_uk.md) · [Български](docs/README_bg.md) · [Ελληνικά](docs/README_el.md) · [Türkçe](docs/README_tr.md) · [العربية](docs/README_ar.md) · [فارسی](docs/README_fa.md) · [हिन्दी](docs/README_hi.md) · [বাংলা](docs/README_bn.md) · [മലയാളം](docs/README_ml.md) · [ไทย](docs/README_th.md) · [Tiếng Việt](docs/README_vi.md) · [Bahasa Indonesia](docs/README_id.md) · [Roman Urdu](docs/README_ur-Latn.md)</sub>

<a href="#get-started"><img alt="Get started" src="https://img.shields.io/badge/Get%20started-4493F8?style=for-the-badge" height="40"></a> <a href="https://github.com/MinimaxFlora/luci-app-adguardhome/releases"><img alt="Download" src="https://img.shields.io/badge/Download-2ea44f?style=for-the-badge" height="40"></a> <a href="docs/README_zh.md"><img alt="中文文档" src="https://img.shields.io/badge/%E4%B8%AD%E6%96%87%E6%96%87%E6%A1%A3-8957e5?style=for-the-badge" height="40"></a>

<br />

<img src="docs/assets/screenshot.png" alt="AdGuard Home page in LuCI: status banner, settings tabs and the update core row" width="900" />

<sub>The service status, settings and core updater in LuCI — no SSH required.</sub>

</div>

## What it does

`luci-app-adguardhome` turns AdGuard Home into a regular OpenWrt service with a
LuCI front end. It downloads and updates the core, starts it through procd,
redirects DNS at your choice, and keeps the YAML configuration editable from the
browser.

It is a rewrite of [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome):
the Lua controller, CBI models and templates were replaced with the modern LuCI
client-side JS framework, while the service script, updater and shell tooling
were kept and fixed.

## Get started

Install the package for your firmware from
[Releases](https://github.com/MinimaxFlora/luci-app-adguardhome/releases), then
open **Services → AdGuard Home**.

```bash
# opkg / ipk
opkg install luci-app-adguardhome_*.ipk luci-i18n-adguardhome-zh-cn_*.ipk

# apk
apk add --allow-untrusted ./luci-app-adguardhome-*.apk ./luci-i18n-adguardhome-zh-cn-*.apk
```

Enable the service in **Basic settings**. If the core is not installed yet, click
**Update core** — the download falls back to mirrors when GitHub is unreachable.
When the core is running, open the AdGuard Home web UI (default
`http://<router-ip>:3000`).

To build from source:

```bash
./scripts/feeds update -a
./scripts/feeds install -a
make menuconfig        # LuCI -> Applications -> luci-app-adguardhome
make package/luci-app-adguardhome/compile V=s
```

## Features

- **Core management.** Install, update or force-update AdGuard Home with live
  log output; the updater validates the archive and replaces the binary atomically.
- **Mirror fallback.** Direct GitHub first, then the built-in accelerators
  (`gh-proxy.com`, `ghfast.top`, `gh-proxy.net`) or your own prefixes; a preferred
  mirror can be selected in the UI.
- **DNS redirection.** None, dnsmasq upstream, port 53 DNAT or port 53 exchange —
  switch modes with Save & Apply.
- **GFW list modes.** None, upstream DNS split or IPSET split, with status and a
  one-click sync; every write is checked with `--check-config` and rolled back on
  failure.
- **YAML editor.** CodeMirror with validation before saving; an invalid
  configuration is never written to disk.
- **Log viewer.** Ascending or descending, UTC or local time, download, clear —
  large logs are read from the tail so the page stays responsive.
- **Password tool.** Compute the administrator bcrypt hash in the browser.
- **Translations.** 16 languages, each shipped as a separate
  `luci-i18n-adguardhome-<lang>` package.

## How it works

1. **You enable the service** in LuCI and the init script reads the UCI config.
2. **The updater** resolves the version, downloads the matching archive through
   the mirror chain and verifies it before replacing the binary.
3. **procd** starts the core with the workdir and YAML path from the config.
4. **The redirect mode** is applied at start and on reload; dnsmasq or the
   firewall forwards DNS to AdGuard Home.
5. **The UI** talks to the router through rpcd: file operations for the config
   and log, and fixed helper subcommands for privileged actions.

## What you can configure

The main options are stored in `/etc/config/AdGuardHome`:

| Option | Default | Description |
| --- | --- | --- |
| `enabled` | `0` | Start the service at boot |
| `binpath` | `/usr/bin/AdGuardHome` | Directory containing the core binary |
| `configpath` | `/etc/AdGuardHome.yaml` | AdGuard Home configuration file |
| `workdir` | `/etc/AdGuardHome` | Working directory for data files |
| `httpport` | `3000` | Web UI port, synchronized into `http.address` |
| `redirect` | `dnsmasq-upstream` | DNS redirection mode |
| `core_version` | `latest` | Core channel: `latest` or `beta` |
| `gfwmode` | `none` | GFW list mode |
| `update_mirror` | empty | Custom mirror prefixes |

## Also in the box

- **Self-test for mirrors.** `AGH_DL_SKIP_DIRECT=1 sh /usr/share/AdGuardHome/update_core.sh force`
  skips direct access and exercises the mirror chain only.
- **Upgrade migration.** `uci-defaults` and the post-install script add options
  that older conffiles do not have.
- **Least privilege.** The frontend does not execute shell commands and does not
  request `exec` on `/bin/sh`; privileged actions go through fixed helper
  subcommands and a scoped rpcd ACL.

## Questions

- **The UI is still in English** — install the matching
  `luci-i18n-adguardhome-<lang>` package.
- **“Cannot get version” when updating** — the GitHub API is rate limited or
  poisoned; the updater falls back to mirrors, or pick another one in the UI.
- **The UI looks old after an upgrade** — LuCI resource URLs carry the theme
  version; press `Ctrl+F5` once.

## Documentation

- [Chinese README](docs/README_zh.md) and the other languages under [`docs/`](docs/).
- [CONTRIBUTING.md](CONTRIBUTING.md) — development setup, checks and PR rules.
- [SECURITY.md](SECURITY.md) — how to report vulnerabilities privately.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community expectations.

## Community

- **[GitHub issues](https://github.com/MinimaxFlora/luci-app-adguardhome/issues)** —
  bug reports and feature requests.
- **[Pull requests](https://github.com/MinimaxFlora/luci-app-adguardhome/pulls)** —
  code, documentation and translation improvements.
- **[Releases](https://github.com/MinimaxFlora/luci-app-adguardhome/releases)** —
  ipk and apk builds for every tag.

## Contributing

Issues and pull requests are welcome. Before submitting, run the checks described
in [CONTRIBUTING.md](CONTRIBUTING.md): shell syntax, JS syntax and JSON validity.
Translation updates live in `po/<language>/adguardhome.po`.

## License

[Apache License 2.0](LICENSE).

This project is based on [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome).
Thanks to the AdGuard Home team and the OpenWrt/LuCI community.
