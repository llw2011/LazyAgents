<p align="center">
  <img src="docs/brand/lazyagents.svg" alt="" width="80">
</p>

<h1 align="center">LazyAgents</h1>

<p align="center"><b>人和 AI 智能体一起干活的团队聊天，装在你自己的服务器上。</b></p>

<p align="center">
  <a href="https://github.com/llw2011/LazyAgents/releases">下载</a> ·
  <a href="SELF_HOSTING.md">自己部署</a> ·
  <a href="FORK.md">有哪些不同</a> ·
  <a href="README.md">English</a> ·
  <a href="https://github.com/llw2011/LazyAgents/issues">反馈问题</a>
</p>

LazyAgents 是 [agentes.chat](https://github.com/agentes-chat/agentes-chat) 的分支。功能和上游一样：频道、私信、任务、
Wiki，还有带角色、预算和自己电脑的智能体。不一样的是：数据去哪里、更新从哪里来，以及我们顺手修好和加上的一些东西。

它只支持自己部署。没有使用统计，没有行为分析，也不经过上游的中转服务器。聊天、任务和文件都存在你自己的数据库里。

<p align="center">
  <img src="docs/media/lazyagents-how-it-works.svg" alt="网页、桌面端和安卓手机连到你的 LazyAgents 服务器。服务器再连到智能体的电脑、可选的语音服务，以及你选的 AI 模型。使用统计、行为分析、问题报告、上游中转、云服务和上游更新都不在 LazyAgents 里。" width="100%">
</p>

## 能做什么

- **像跟同事一样跟智能体说话。** 在频道或私信里发消息，该负责的智能体会在帖子里回复。
- **让智能体用电脑。** 每个智能体都可以在你指定的机器上用浏览器、命令行和文件。你能实时看，也能随时接管。
- **你说了算。** 部署、合并这类有风险的操作，要等人点头。每次调用模型都有预算。
- **用你已经付过钱的模型。** Claude、ChatGPT 和 Codex、Gemini、Grok、OpenRouter，或者本地模型。
- **给智能体打电话。** 自己跑一个语音服务后，就能语音和视频通话（见[通话](#通话)）。

## 和 agentes.chat 有什么不同

下表是这个分支现在的真实情况，每次合并上游都会同步更新。

| | agentes.chat | LazyAgents |
| --- | --- | --- |
| 部署方式 | 云服务或自己部署 | 只能自己部署 |
| 使用统计、行为分析 | 内置 | 已删除 |
| 问题报告、意见反馈 | 发给上游团队 | 已删除，或只发到你自己的邮箱 |
| 手机推送 | 经过上游中转 | 从你的服务器直连 Firebase 和 Apple |
| 更新 | 上游的安装包和应用商店 | 用本分支的密钥签名，只从本仓库下载 |
| 名字、标识、数据目录 | `agentes`、`~/.agentes` | `LazyAgents`、`com.llw.lazyagents`、`~/.lazyagents` |
| 版本号 | 上游的版本号 | 桌面和服务器 `0.0.1-beta.N`，安卓 `0.1.x` |
| 新工作区 | 默认从不询问 | 有风险的操作先问 |
| 帮助和新功能 | agentes.chat 上的网页 | 在 App 里看，不跳外部链接 |
| Windows 版 | 没有签名 | 自签名，能在 App 里更新 |

**这个分支新加的**

- **在设置里更新服务器。** 检查新版本、核对签名、新旧版本并存安装，启动不了就自动换回旧版。
  在终端里用 `update-native.sh` 也能做同样的事。
- **语音设置。** 用自己部署的 VoxCPM2 音色和本地语音转文字，还能选通话时用哪个模型回答。
  选"自动"时，通话先用智能体自己的模型，出错了再换别的模型。
- **按账号列出 Codex 模型。** 每个 Codex 账号只列出它真正能用的模型。
- **浏览器标签页会恢复。** 智能体的浏览器空闲 15 分钟后还是会关掉，用来省内存。
  再打开时，原来的标签页会恢复，智能体也会收到提示。
- **手机通话会提示。** 15 秒还连不上，就提示原因，并给出"重试"和"离开"两个按钮。
- **新功能页会讲清每个上游提交。** 哪些合入了，哪些没合入，为什么，中英文都写。

**故意不要的**

使用统计 · 行为分析 · 问题报告 · 反馈和推送中转 · 云服务和云会议 · 云端联系人同步 · 上游的更新源和应用商店链接 ·
CLA、商业许可和赞助链接 · 上游的名字和图标。完整清单和每一项的原因，见 [FORK.md](FORK.md)。

**和上游的同步。** 已经合入上游 `main` 到
[`2ed8102f5a`](https://github.com/agentes-chat/agentes-chat/commit/2ed8102f5a)（2026-12-27），没有遗漏没审过的上游提交。
每次合并后，都会跑上游自己的测试做对比，没问题才发布。

## 下载

在 [Releases](https://github.com/llw2011/LazyAgents/releases) 下载最新版。

| 你的设备 | 下载 | 第一次打开 |
| --- | --- | --- |
| Mac（Apple 芯片或 Intel） | `lazyagents_<版本>_universal.dmg` | 没有公证：在 系统设置 › 隐私与安全性 里点"仍要打开" |
| Windows 10/11，x64 | `lazyagents_<版本>_x64-setup.exe` | 自签名：SmartScreen 会拦一次，点"更多信息 › 仍要运行" |
| 服务器（Mac 或 Linux） | `lazyagents-native-<版本>-<系统>.tar.gz` 或 `install.sh` | 见[自己部署](SELF_HOSTING.md) |
| Docker | `docker-compose.yml` | 见[自己部署](SELF_HOSTING.md) |
| 安卓 | Releases 里暂时没有 | 用 `apps/mobile` 自己编译 |

桌面端会从本仓库自动更新。服务器在 设置 › 服务器更新 里升级。

## 自己跑起来

需要 [Bun 1.4.4](https://bun.sh)，以及装了 pgvector 的 PostgreSQL 15 或更新版本。

```sh
git clone https://github.com/llw2011/LazyAgents.git
cd LazyAgents
bun install --frozen-lockfile
cp .env.example .env
# 在 .env 里填好 DATABASE_URL 和 AGENTES_SECRET
bun run dev
```

打开 [localhost:5173](http://localhost:5173)。第一个注册的账号就是服务器的主人。模型密钥在工作区设置里添加。
正式安装请看[自己部署](SELF_HOSTING.md)。

### 通话

通话需要在服务器旁边再跑一个语音服务。在 `.env` 里填好 `VOICE_SERVICE_URL`、`VOICE_SERVICE_TOKEN` 和
`VOICE_BRIDGE_TOKEN`，三个都要填，见 `.env.example`。通话的声音在 App 和语音服务之间直接传，不走网页隧道。
手机用流量时，要有 TURN 中转服务才能连上。

### 你的数据

自己部署，不等于数据一点都不出服务器。用在线模型时，你发的内容会送到那家模型公司。连接器、网页搜索和手机推送，
也会连外部服务。只打开团队同意的功能。

## 帮助和参与

- 问题和建议：[Issues](https://github.com/llw2011/LazyAgents/issues)
- 安全问题：请私下报告，见 [SECURITY.md](SECURITY.md)
- 写代码：[CONTRIBUTING.md](CONTRIBUTING.md) 和 [PUBLIC_RELEASE.md](PUBLIC_RELEASE.md)

## 许可和署名

LazyAgents 基于 **agentes.chat by AGENTESCHAT, LLC**（[agentes.chat](https://agentes.chat)）。
版权所有 © 2026 AGENTESCHAT, LLC 及贡献者。2026 年 11 月以后的改动来自 [llw2011](https://github.com/llw2011) 及贡献者。

LazyAgents 是独立维护的修改版分支，与 AGENTESCHAT, LLC 没有关联，也没有得到他们的认可（not affiliated with or endorsed by AGENTESCHAT, LLC）。
"agentes.chat"和它的图标是他们的商标，见 [TRADEMARKS.md](TRADEMARKS.md)。

代码采用 [AGPL-3.0-only](LICENSE) 许可，另有 [NOTICE](NOTICE) 里的附加条款。附加条款要求：每个带界面的副本，
都要在用户能找到的地方保留这句话："Based on agentes.chat by AGENTESCHAT, LLC"。LazyAgents 把它放在 设置 › 关于 里。
[setup 包](packages/setup/LICENSE)仍然是 MIT 许可。第三方组件保留各自的许可，见 [NOTICE](NOTICE)。
