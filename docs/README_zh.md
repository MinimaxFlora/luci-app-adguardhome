<div align="center">

<img src="assets/logo.svg" alt="luci-app-adguardhome logo" width="160">

# luci-app-adguardhome

**在 OpenWrt 上跑 AdGuard Home，不用碰命令行。**

AdGuard Home 的完整 LuCI 界面：装内核、改 DNS、更新规则、编辑 YAML，
全部在路由器网页里完成。

[![Release](https://img.shields.io/github/v/release/MinimaxFlora/luci-app-adguardhome?style=flat-square&logo=github)](https://github.com/MinimaxFlora/luci-app-adguardhome/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/MinimaxFlora/luci-app-adguardhome/build.yml?style=flat-square&label=build)](https://github.com/MinimaxFlora/luci-app-adguardhome/actions)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](../LICENSE)
[![Architecture](https://img.shields.io/badge/architecture-all-brightgreen?style=flat-square)](#)

<sub>[English](../README.md) · **简体中文** · [繁體中文](README_zh-TW.md) · [日本語](README_ja.md) · [한국어](README_ko.md) · [Deutsch](README_de.md) · [Español](README_es.md) · [Français](README_fr.md) · [Italiano](README_it.md) · [Português (Brasil)](README_pt-BR.md) · [Nederlands](README_nl.md) · [Polski](README_pl.md) · [Română](README_ro.md) · [Русский](README_ru.md) · [Українська](README_uk.md) · [Български](README_bg.md) · [Ελληνικά](README_el.md) · [Türkçe](README_tr.md) · [العربية](README_ar.md) · [فارسی](README_fa.md) · [हिन्दी](README_hi.md) · [বাংলা](README_bn.md) · [മലയാളം](README_ml.md) · [ไทย](README_th.md) · [Tiếng Việt](README_vi.md) · [Bahasa Indonesia](README_id.md) · [Roman Urdu](README_ur-Latn.md)</sub>

<a href="#快速开始"><img alt="Get started" src="https://img.shields.io/badge/Get%20started-4493F8?style=for-the-badge" height="40"></a> <a href="https://github.com/MinimaxFlora/luci-app-adguardhome/releases"><img alt="Download" src="https://img.shields.io/badge/Download-2ea44f?style=for-the-badge" height="40"></a> <a href="../README.md"><img alt="English docs" src="https://img.shields.io/badge/English%20docs-8957e5?style=for-the-badge" height="40"></a>

<br />

<img src="assets/screenshot.png" alt="LuCI 中的 AdGuard Home 页面：状态栏、设置页签和更新核心" width="900" />

<sub>在 LuCI 里查看状态、修改设置、更新内核，不需要 SSH。</sub>

</div>

## 它能做什么

`luci-app-adguardhome` 把 AdGuard Home 变成标准的 OpenWrt 服务，并提供 LuCI 前端：
下载与更新内核、通过 procd 启动、按需重定向 DNS，并让 YAML 配置可以直接在浏览器里编辑。

本项目由 [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome) 重写而来：
Lua 控制器、CBI 模型与模板替换为现代 LuCI 客户端 JS 框架，服务脚本、更新器和 Shell 工具保留并修复。

## 快速开始

从 [Releases](https://github.com/MinimaxFlora/luci-app-adguardhome/releases) 下载对应固件的包，然后打开 **服务 → AdGuard Home**。

```bash
# opkg / ipk
opkg install luci-app-adguardhome_*.ipk luci-i18n-adguardhome-zh-cn_*.ipk

# apk
apk add --allow-untrusted ./luci-app-adguardhome-*.apk ./luci-i18n-adguardhome-zh-cn-*.apk
```

在 **主要设置** 中启用服务。如果还没有内核，点 **更新核心版本**——GitHub 不可达时会自动走加速站。
内核启动后打开 AdGuard Home 页面（默认 `http://<路由器IP>:3000`）。

从源码编译：

```bash
./scripts/feeds update -a
./scripts/feeds install -a
make menuconfig        # LuCI -> Applications -> luci-app-adguardhome
make package/luci-app-adguardhome/compile V=s
```

## 功能特性

- **内核管理**：安装、更新或强制更新 AdGuard Home，实时输出日志；归档校验通过后才替换二进制。
- **加速站回退**：直连 GitHub 失败后依次尝试内置加速站（`gh-proxy.com`、`ghfast.top`、`gh-proxy.net`）或自定义前缀，界面上可选择首选站点。
- **DNS 重定向**：无 / dnsmasq 上游 / 53 端口 DNAT / 53 端口替换，保存并应用即可切换。
- **GFW 列表模式**：无 / 上游 DNS 分流 / IPSET 分流，带状态显示与一键同步；每次写入都执行 `--check-config`，失败自动回滚。
- **YAML 编辑器**：CodeMirror + 保存前校验，非法配置不会写入磁盘。
- **日志查看**：正序/逆序、UTC/本地时间、下载与清空；大日志只读末尾，页面不会卡住。
- **密码工具**：在浏览器里计算管理员 bcrypt 密码。
- **多语言**：16 种语言，分别打包为 `luci-i18n-adguardhome-<lang>`。

## 工作原理

1. **在 LuCI 中启用服务**，init 脚本读取 UCI 配置。
2. **更新器**解析版本号，按加速站链路下载对应归档并校验，然后替换二进制。
3. **procd** 按配置里的工作目录与 YAML 路径启动内核。
4. **重定向模式**在启动和重载时生效，由 dnsmasq 或防火墙把 DNS 转给 AdGuard Home。
5. **前端**通过 rpcd 与路由器交互：配置文件与日志走文件接口，特权操作走固定的 helper 子命令。

## 可配置项

主要选项存放在 `/etc/config/AdGuardHome`：

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `enabled` | `0` | 开机启动服务 |
| `binpath` | `/usr/bin/AdGuardHome` | 存放内核二进制的目录 |
| `configpath` | `/etc/AdGuardHome.yaml` | AdGuard Home 配置文件 |
| `workdir` | `/etc/AdGuardHome` | 数据文件工作目录 |
| `httpport` | `3000` | Web 界面端口，会同步到 `http.address` |
| `redirect` | `dnsmasq-upstream` | DNS 重定向模式 |
| `core_version` | `latest` | 内核通道：`latest` 或 `beta` |
| `gfwmode` | `none` | GFW 列表模式 |
| `update_mirror` | 空 | 自定义加速站前缀 |

## 还有这些

- **加速链路自检**：`AGH_DL_SKIP_DIRECT=1 sh /usr/share/AdGuardHome/update_core.sh force`
  会跳过直连，只验证加速站。
- **升级迁移**：`uci-defaults` 与安装后脚本会自动补齐旧 conffile 缺少的选项。
- **最小权限**：前端不执行 shell 命令，也不申请 `/bin/sh` 的 `exec`；特权操作走固定 helper 子命令和受限的 rpcd ACL。

## 常见问题

- **界面仍是英文**：安装对应语言的 `luci-i18n-adguardhome-<lang>` 包。
- **更新时提示“无法获取版本号”**：GitHub API 被限流或 DNS 被污染；脚本会回退到加速站，也可以在界面里换一个。
- **升级后界面还是旧样子**：LuCI 静态资源带主题版本号，按一次 `Ctrl+F5`。

## 文档

- [English README](../README.md) 及其他语言版本都在 [`docs/`](.) 下。
- [CONTRIBUTING.md](../CONTRIBUTING.md)：开发环境、检查项与 PR 规范。
- [SECURITY.md](../SECURITY.md)：如何私密报告安全问题。
- [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md)：社区行为准则。

## 社区

- **[GitHub Issues](https://github.com/MinimaxFlora/luci-app-adguardhome/issues)**：问题反馈与功能建议。
- **[Pull requests](https://github.com/MinimaxFlora/luci-app-adguardhome/pulls)**：代码、文档与翻译改进。
- **[Releases](https://github.com/MinimaxFlora/luci-app-adguardhome/releases)**：每个 tag 的 ipk 与 apk 构建。

## 参与贡献

欢迎提交 Issue 和 PR。提交前请按 [CONTRIBUTING.md](../CONTRIBUTING.md) 跑一遍检查：Shell 语法、JS 语法、JSON 合法性。翻译文件位于 `po/<语言>/adguardhome.po`。

## 许可

[Apache License 2.0](../LICENSE)。

本项目基于 [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome)，
感谢 AdGuard Home 团队与 OpenWrt/LuCI 社区。
