<div align="center">

# 🛡️ luci-app-adguardhome

**AdGuard Home 的 LuCI 管理界面 —— 基于新版客户端 JS 框架完整重写**

![Release](https://img.shields.io/github/v/release/MinimaxFlora/luci-app-adguardhome?style=flat-square&label=Release&color=2f81f7)
![Build](https://img.shields.io/github/actions/workflow/status/MinimaxFlora/luci-app-adguardhome/build.yml?style=flat-square&label=Build)
![License](https://img.shields.io/badge/License-Apache--2.0-blue?style=flat-square)
![Arch](https://img.shields.io/badge/Architecture-all-brightgreen?style=flat-square)

</div>

---

## 📖 项目简介

`luci-app-adguardhome` 为 [AdGuard Home](https://github.com/AdguardTeam/AdGuardHome) 提供完整的 LuCI 图形化管理界面。

本项目由 [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome)（Lua 版）移植而来：

- **前端**（Lua controller / CBI / 模板视图）全部转换为新版 LuCI **客户端 JS 框架**（`form` / `view`），不再依赖 Lua 运行时；
- **后端**（procd 守护脚本、内核更新、防火墙联动等 Shell 工具链）保留并修复了已知问题。

> **适用版本**：OpenWrt 23.05+ / ImmortalWrt 24.10+（需要 LuCI ≥ 22.03 的客户端 JS 框架）
> **适用架构**：全部（`PKGARCH:=all`）

---

## ✨ 功能特性

| 模块 | 说明 |
| --- | --- |
| 🖥️ **状态总览** | 运行状态 / 重定向状态 / 一键打开 AdGuard Home Web 界面 |
| ⚙️ **三页签设置** | 主要设置 / 内核设置 / 其它设置，全量 UCI 化 |
| 🔄 **内核管理** | 一键更新 / 强制更新，实时输出日志；**GitHub 不可达时自动切换加速站** |
| 🌐 **下载加速** | 可选加速站（自动 / gh-proxy / ghfast / gh-proxy.net / 自定义），失败自动回退 |
| 🔑 **密码管理** | 网页内 bcrypt 计算管理员密码，无需登录 AGH 后台 |
| 📜 **日志查看** | 正序/逆序、UTC/本地时间、下载与清空；大日志只读末尾，不会卡死 |
| 📝 **YAML 编辑器** | 内置 CodeMirror，保存前自动 `--check-config` 校验，校验失败不落盘 |
| 🧩 **DNS 重定向** | 无 / dnsmasq 上游 / 53 端口 DNAT / 53 端口替换，四种模式可切换 |
| 🚦 **GFW 列表** | 一个模式选择（无 / 上游 DNS 分流 / IPSET 分流）+ 状态显示 + 一键同步 |
| 🌏 **简体中文** | `po/zh_Hans` 完整翻译 |

---

## 📥 安装

### 方式一：Release 直接安装（推荐）

从 [GitHub Releases](https://github.com/MinimaxFlora/luci-app-adguardhome/releases) 下载对应格式：

```bash
# opkg / ipk
opkg install luci-app-adguardhome_*.ipk luci-i18n-adguardhome-zh-cn_*.ipk

# apk
apk add --allow-untrusted ./luci-app-adguardhome-*.apk ./luci-i18n-adguardhome-zh-cn-*.apk
```

> 简体中文翻译在独立的 `luci-i18n-adguardhome-zh-cn` 包里，需要一起安装。

### 方式二：源码编译

```bash
./scripts/feeds update -a
./scripts/feeds install -a
make menuconfig        # LuCI → Applications → luci-app-adguardhome
make package/luci-app-adguardhome/compile V=s
```

---

## 🚀 快速开始

1. 安装后进入 **服务 → AdGuard Home**；
2. 「主要设置」里勾选启用。首次启用会从 GitHub 下载对应架构的内核；
3. 下载失败时会自动尝试加速站（见下节），全部失败时界面会显示明确原因；
4. 内核就绪后即可打开 AdGuard Home Web 界面（默认 `http://<路由器IP>:3000`）；
5. 「其它设置」里可以切换 GFW 列表模式、备份策略和计划任务。

### 🌐 下载加速

`update_core.sh` 的下载顺序是：

```
直连 GitHub → 内置加速站 1 → 2 → 3 → 自定义加速站
```

- 版本号探测同样会回退：`api.github.com`（可能被匿名限流 403）→ `releases/latest` 跳转地址 → 各加速站；
- 内置加速站：`https://gh-proxy.com/`、`https://ghfast.top/`、`https://gh-proxy.net/`；
- 界面「内核设置 → 下载加速」可选：自动（内置列表）/ gh-proxy.com / ghfast.top / gh-proxy.net / 自定义；
  选中站点优先使用，失败会自动回退到其它内置站点；
- 自定义前缀也可直接 `uci set AdGuardHome.AdGuardHome.update_mirror='https://你的镜像/'`（空格分隔多个）；

- 下载后会校验文件体积与 tar 结构，错误页不会当成内核写入；
- 自检（跳过直连，只验证加速链路）：`AGH_DL_SKIP_DIRECT=1 sh /usr/share/AdGuardHome/update_core.sh force`。

### 🚦 GFW 列表模式

| 模式 | 作用 | 依赖 |
| --- | --- | --- |
| 无 | 移除已有规则 | — |
| 上游 DNS 分流 | 把 gfwlist 域名指向 `gfwupstream` 指定的上游，写入 `upstream_dns` | 可访问 jsdelivr/cdn |
| IPSET 分流 | 生成 `ipset.txt` 并设置 `ipset_file`，配合防火墙 ipset 使用 | **需要安装 `ipset`** |

切换模式后点「保存并应用」，init 脚本会在后台按新模式同步规则；也可以随时点「立即应用 GFW 列表」重新拉取。
写入后会执行 `--check-config`，校验失败自动回滚，不会把正在运行的服务写挂。

---

## 🗂️ 项目结构

```
luci-app-adguardhome/
├── Makefile
├── LICENSE
├── htdocs/luci-static/resources/view/AdGuardHome/
│   ├── common.js      # 三个视图共享的 shell/文件工具
│   ├── base.js        # 主要设置 / 状态 / 内核更新 / GFW 模式
│   ├── log.js         # 日志
│   └── manual.js      # YAML 编辑器
├── po/{templates,zh_Hans}/
└── root/
    ├── etc/
    │   ├── config/AdGuardHome
    │   ├── init.d/AdGuardHome
    │   └── uci-defaults/40_luci-AdGuardHome   # 升级迁移
    └── usr/share/AdGuardHome/
        ├── update_core.sh    # 内核更新（含加速站回退）
        ├── gfwmode.sh        # GFW 模式统一入口（幂等）
        ├── gfw2adg.sh        # 上游 DNS 分流
        ├── gfwipset2adg.sh   # IPSET 分流
        └── ...
```

---

## 🔧 维护 / 质量检查

### 权限模型（已按 LuCI 规范收敛）

- 前端 **不执行 shell 命令**，也不申请 `/bin/sh` 的 `exec` 权限；
- 需要 root 权限的动作统一走 `/usr/share/AdGuardHome/luci-helper.sh` 的固定子命令
  （`version` / `check-config` / `log-*` / `gfw-state` / `update-start` / `gfw-sync` / `config-apply`）；
- 读写文件走 ubus 的 `file.read/stat/list/write`，ACL 只放行
  `/etc/AdGuardHome.yaml`、`/etc/AdGuardHome/*`、`/tmp/*`、`/run/*`、`/var/*` 与几个脚本路径。

### 配置生效方式

「保存并应用」使用 LuCI 的默认实现（`handleSave` + `ui.changes.apply`），
服务重载由 init 脚本里 `procd_add_reload_trigger` 注册的 `config.change` 触发，
前端不再轮询 UCI、也不再额外调用 `/etc/init.d/AdGuardHome reload`。

提交前建议跑一遍：

```bash
# Shell 语法
for f in root/etc/init.d/AdGuardHome root/etc/uci-defaults/* root/usr/share/AdGuardHome/*.sh; do sh -n "$f"; done

# JS 语法
node --check htdocs/luci-static/resources/view/AdGuardHome/*.js

# JSON 合法性
python3 -m json.tool root/usr/share/luci/menu.d/luci-app-adguardhome.json >/dev/null
python3 -m json.tool root/usr/share/rpcd/acl.d/luci-app-adguardhome.json >/dev/null

# 翻译覆盖率（可选）
msgfmt --check -o /dev/null po/zh_Hans/adguardhome.po
```

发布：推 `v*` tag 后，`.github/workflows/build.yml` 会用 ImmortalWrt SDK 同时构建 ipk 与 apk，
版本号取自 tag（Makefile 中的 `PKG_VERSION` / `PKG_RELEASE` 会被替换）。

---

## ❓ 常见问题

- **界面显示英文？** 未安装 `luci-i18n-adguardhome-zh-cn`。
- **更新内核提示“无法获取版本号”？** GitHub API 被限流或 DNS 被污染；脚本会自动尝试加速站。
  仍失败时可在「内核设置 → 下载加速」换一个站点，或设置 `update_mirror` / `update_url`。
- **从旧版（Lua 版）升级后“更新内核”失败？** 旧 `/etc/config/AdGuardHome` 是 conffile，
  新版选项（`update_url` 等）不会自动出现。现在的 `uci-defaults` 和 postinst 会自动补齐缺失项。
- **GFW 列表添加失败？** 需要能访问 `cdn.jsdelivr.net`；IPSET 模式还需要 `ipset` 包。
- **日志页空白？** 日志文件为空或路径未配置；日志超过 200KB 时页面只加载末尾部分。
- **升级后界面还是旧样子 / 报“没有配置文件 没有核心”？** LuCI 的静态资源版本号来自主题
  （`?v=1.4.1`），本包更新不会改变它，浏览器可能仍在用缓存的旧 JS。按 `Ctrl+F5` 强制刷新
  一次即可；标签页里一直开着的旧页面也需要刷新。

---

## 📄 致谢与许可

本项目基于 [sirpdboy/luci-app-adguardhome](https://github.com/sirpdboy/luci-app-adguardhome) 移植，
遵循 [Apache License 2.0](LICENSE) 开源协议。
