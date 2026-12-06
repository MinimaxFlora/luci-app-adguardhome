<div align="center">

# 🛡️ luci-app-adguardhome

**AdGuard Home 的 LuCI 管理界面 —— 基于新版客户端 JS 框架完整重写**

[![Release](https://img.shields.io/github/v/release/MinimaxFlora/luci-app-adguardhome?style=flat-square&label=Release&color=2f81f7)](https://github.com/MinimaxFlora/luci-app-adguardhome/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/MinimaxFlora/luci-app-adguardhome/build.yml?style=flat-square&label=Build)](https://github.com/MinimaxFlora/luci-app-adguardhome/actions)
[![License](https://img.shields.io/badge/License-Apache--2.0-blue?style=flat-square)](../LICENSE)
[![Arch](https://img.shields.io/badge/Architecture-all-brightgreen?style=flat-square)](#)

</div>

[English](../README.md) | **简体中文** | [繁體中文](README_zh-TW.md) | [日本語](README_ja.md) | [한국어](README_ko.md) | [العربية](README_ar.md) | [Български](README_bg.md) | [বাংলা](README_bn.md) | [Deutsch](README_de.md) | [Ελληνικά](README_el.md) | [Español](README_es.md) | [فارسی](README_fa.md) | [Français](README_fr.md) | [हिन्दी](README_hi.md) | [Bahasa Indonesia](README_id.md) | [Italiano](README_it.md) | [മലയാളം](README_ml.md) | [Nederlands](README_nl.md) | [Polski](README_pl.md) | [Português (BR)](README_pt-BR.md) | [Română](README_ro.md) | [Русский](README_ru.md) | [ไทย](README_th.md) | [Türkçe](README_tr.md) | [Українська](README_uk.md) | [اردو](README_ur-Latn.md) | [Tiếng Việt](README_vi.md)

---

`luci-app-adguardhome` 为 [AdGuard Home](https://github.com/AdguardTeam/AdGuardHome) 提供完整的 LuCI 图形化管理界面。

本项目由 [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome) 移植而来：Lua 控制器、CBI 模型与模板视图全部改为新版 LuCI **客户端 JS 框架**（`form` / `view`）；procd 守护脚本、内核更新、防火墙联动等 Shell 工具链保留并修复了已知问题。

> **适用固件**：OpenWrt 23.05+ / ImmortalWrt 24.10+（需要带客户端 JS 框架的 LuCI）
> **适用架构**：全部（`PKGARCH:=all`）

## 目录

- [功能特性](#功能特性)
- [安装](#安装)
- [快速开始](#快速开始)
- [下载加速](#下载加速)
- [GFW 列表模式](#gfw-列表模式)
- [项目结构](#项目结构)
- [配置项说明](#配置项说明)
- [权限与安全](#权限与安全)
- [常见问题](#常见问题)
- [参与贡献](#参与贡献)
- [致谢与许可](#致谢与许可)

## 功能特性

| 模块 | 说明 |
| --- | --- |
| 🖥️ **状态总览** | 运行状态、重定向状态、一键打开 AdGuard Home Web 界面 |
| ⚙️ **三页签设置** | 主要设置、内核设置、其它设置，全部基于 UCI |
| 🔄 **内核管理** | 一键更新与强制更新，实时输出日志；GitHub 不可达时自动切换加速站 |
| 🌐 **下载加速** | 可选加速站（自动 / gh-proxy / ghfast / gh-proxy.net / 自定义），失败自动回退 |
| 🔑 **密码管理** | 在浏览器中计算管理员 bcrypt 密码，无需登录 AdGuard Home 后台 |
| 📜 **日志查看** | 正序或逆序、UTC 或本地时间、下载与清空；大日志只读末尾 |
| 📝 **YAML 编辑器** | 内置 CodeMirror，保存前执行 `--check-config` 校验，校验失败不落盘 |
| 🧩 **DNS 重定向** | 无 / dnsmasq 上游 / 53 端口 DNAT / 53 端口替换 |
| 🚦 **GFW 列表** | 模式选择（无 / 上游 DNS 分流 / IPSET 分流）、状态显示与一键同步 |
| 🌏 **多语言** | 16 种语言，分别打包为 `luci-i18n-adguardhome-*` |

## 安装

### 从 Release 安装

从 [GitHub Releases](https://github.com/MinimaxFlora/luci-app-adguardhome/releases) 下载与固件匹配的包：

```bash
# opkg / ipk
opkg install luci-app-adguardhome_*.ipk luci-i18n-adguardhome-zh-cn_*.ipk

# apk
apk add --allow-untrusted ./luci-app-adguardhome-*.apk ./luci-i18n-adguardhome-zh-cn-*.apk
```

语言包是独立安装的，例如 `luci-i18n-adguardhome-zh-cn`、`luci-i18n-adguardhome-de` 等。

### 从源码编译

```bash
./scripts/feeds update -a
./scripts/feeds install -a
make menuconfig        # LuCI -> Applications -> luci-app-adguardhome
make package/luci-app-adguardhome/compile V=s
```

## 快速开始

1. 安装后打开 **服务 → AdGuard Home**。
2. 在 **主要设置** 中勾选启用。首次启动会从 GitHub 下载对应架构的内核。
3. GitHub 不可达时会自动通过已配置的加速站重试。
4. 内核就绪后打开 AdGuard Home Web 界面（默认 `http://<路由器IP>:3000`）。
5. 在 **其它设置** 中切换 GFW 列表模式、配置备份与计划任务。

## 下载加速

更新脚本的尝试顺序：

```text
直连 GitHub -> 内置加速站 1 -> 2 -> 3 -> 自定义加速站
```

- 版本探测同样回退：`api.github.com`（可能被限流）-> `releases/latest` 跳转 -> 各加速站。
- 内置加速站：`https://gh-proxy.com/`、`https://ghfast.top/`、`https://gh-proxy.net/`。
- 在 **内核设置 → 下载加速** 中选择首选加速站；失败时自动尝试其它内置站点。
- 也可以用 `uci set AdGuardHome.AdGuardHome.update_mirror='https://your-mirror/'` 设置自定义前缀（空格分隔）。
- 下载完成后会校验文件体积与 tar 结构，通过后才替换正在运行的内核。
- 跳过直连、只验证加速链路：`AGH_DL_SKIP_DIRECT=1 sh /usr/share/AdGuardHome/update_core.sh force`。

## GFW 列表模式

| 模式 | 作用 | 依赖 |
| --- | --- | --- |
| 无 | 移除已安装的规则 | — |
| 上游 DNS 分流 | 把 gfwlist 域名指向 `gfwupstream` 指定的上游，写入 `upstream_dns` | 可访问 jsdelivr/cdn |
| IPSET 分流 | 生成 `ipset.txt`、设置 `ipset_file`，配合防火墙 ipset 使用 | **需要 `ipset` 包** |

切换模式后点击 **保存并应用**，init 脚本会在后台重新同步规则；**立即应用 GFW 列表** 按钮可随时重新拉取。每次写入都会执行 `--check-config`，失败自动回滚。

## 项目结构

```text
.
├── Makefile
├── docs/              # 多语言 README
├── htdocs/luci-static/resources/view/AdGuardHome/
│   ├── common.js      # 共享的 shell/文件工具
│   ├── base.js        # 主要设置、状态、内核更新、GFW 模式
│   ├── log.js         # 日志
│   └── manual.js      # YAML 编辑器
├── po/                # 16 种语言与翻译模板
└── root/
    ├── etc/
    │   ├── config/AdGuardHome
    │   ├── init.d/AdGuardHome
    │   └── uci-defaults/40_luci-AdGuardHome
    └── usr/share/AdGuardHome/
        ├── update_core.sh    # 内核更新（含加速站回退）
        ├── gfwmode.sh        # GFW 模式统一入口（幂等）
        ├── gfw2adg.sh        # 上游 DNS 分流
        └── gfwipset2adg.sh   # IPSET 分流
```

## 配置项说明

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `enabled` | `0` | 开机启动服务 |
| `binpath` | `/usr/bin/AdGuardHome` | 存放 `AdGuardHome` 可执行文件的目录 |
| `configpath` | `/etc/AdGuardHome.yaml` | AdGuard Home 配置文件 |
| `workdir` | `/etc/AdGuardHome` | 数据文件工作目录 |
| `httpport` | `3000` | AdGuard Home Web 端口，会同步到 `http.address` |
| `redirect` | `dnsmasq-upstream` | DNS 重定向模式 |
| `logfile` | `/tmp/AdGuardHome.log` | 服务日志文件，`syslog` 表示写入系统日志 |
| `core_version` | `latest` | 内核通道：`latest` 或 `beta` |
| `update_mirror` | 空 | 自定义加速站前缀，空格分隔 |
| `gfwmode` | `none` | GFW 列表模式 |
| `gfwupstream` | `tcp://208.67.220.220:5353` | 上游分流模式使用的上游 |
| `upprotect` | 空 | 系统升级时保留的文件 |
| `backupfile` | 空 | 关机时备份的工作目录文件 |
| `crontab` | 空 | 计划任务 |

## 权限与安全

- 前端不执行 shell 命令，也不申请 `/bin/sh` 的 `exec` 权限。
- 需要 root 权限的动作统一走 `/usr/share/AdGuardHome/luci-helper.sh` 的固定子命令（`version`、`check-config`、`log-*`、`gfw-state`、`update-start`、`gfw-sync`、`config-apply`）。
- 文件访问使用 ubus 的 `file.read/stat/list/write`；ACL 只放行 `/etc/AdGuardHome.yaml`、`/etc/AdGuardHome/*`、`/tmp/*`、`/run/*`、`/var/*` 与 helper 脚本。
- **保存并应用** 使用 LuCI 标准实现，服务由 `procd_add_reload_trigger` 注册的 `config.change` 触发重载。

## 常见问题

- **界面仍是英文：** 未安装对应语言的 `luci-i18n-adguardhome-<lang>` 包。
- **更新内核提示“无法获取版本号”：** GitHub API 被限流或 DNS 被污染；脚本会自动尝试加速站，也可以在 **内核设置** 中换一个站点。
- **从旧 Lua 版升级后更新失败：** 旧 conffile 缺少新选项，`uci-defaults` 与安装后脚本会自动补齐。
- **GFW 列表下载失败：** 需要能访问 `cdn.jsdelivr.net`；IPSET 模式还需要 `ipset` 包。
- **日志页空白：** 日志文件为空或未配置；超过 200 KB 的日志只加载末尾部分。
- **升级后界面还是旧样子：** LuCI 静态资源带主题版本号，浏览器可能仍在使用旧 JS，按一次 `Ctrl+F5` 即可。

## 参与贡献

欢迎提交 Issue 和 Pull Request。提交前请先运行：

```bash
for f in root/etc/init.d/AdGuardHome root/etc/uci-defaults/* root/usr/share/AdGuardHome/*.sh; do sh -n "$f"; done
node --check htdocs/luci-static/resources/view/AdGuardHome/*.js
python3 -m json.tool root/usr/share/luci/menu.d/luci-app-adguardhome.json >/dev/null
python3 -m json.tool root/usr/share/rpcd/acl.d/luci-app-adguardhome.json >/dev/null
```

Release 由 GitHub Actions 构建：推送 `v*` tag 后使用 ImmortalWrt SDK 同时生成 ipk 与 apk。

## 致谢与许可

本项目基于 [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome)，遵循 [Apache License 2.0](../LICENSE) 开源协议。
感谢 AdGuard Home 团队以及 OpenWrt/LuCI 社区。
