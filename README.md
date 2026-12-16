<p align="center">
  <img src="apps/web/public/favicon.svg" alt="" width="76">
</p>

# LazyAgents

**把团队聊天、AI 助手和运行任务的电脑放进自己的工作区。**

比如，你在项目频道贴出一个报错，负责排查的助手可以在指定电脑上复现问题，把测试结果贴回原帖。
同事能接着提问、查看改动，在需要审批时决定是否继续。对话、任务和文件都保留在团队自己的服务器上。

[部署指南](SELF_HOSTING.md) · [版本与下载](https://github.com/llw2011/LazyAgents/releases) · [English](#english) · [报告问题](https://github.com/llw2011/LazyAgents/issues)

## 为什么会有这个分支

LazyAgents 基于 [agentes.chat](https://github.com/agentes-chat/agentes-chat)，由 [llw2011](https://github.com/llw2011) 独立维护。
频道、私信、任务、Wiki、MCP 工具、预算和审批来自上游。这个分支主要关注自托管时的数据去向、电脑上的后台活动和升级渠道。

| 你关心的事 | 上游项目的做法¹ | LazyAgents 的选择 |
| --- | --- | --- |
| 使用统计和反馈 | 提供使用统计和反馈中继 | 移除使用统计和反馈中继。只有配置自己的 `FEEDBACK_EMAIL` 后才显示反馈入口 |
| 手机推送 | 支持通过中继转发 | 由自己的服务器直连 Firebase 或 APNs，需要自行配置凭据，也可以关闭 |
| 本机数据 | 使用 `~/.agentes` 和 `~/.agentes-runner` | 使用 `~/.lazyagents` 和 `~/.lazyagents-runner`，不自动迁移原有数据 |
| 安装和更新 | 使用上游应用标识和发行渠道 | 独立应用标识、版本和签名。桌面端和原生服务从本项目的公开发行页检查更新 |
| 连接服务器 | 提供官方服务入口 | 连接你指定的实例。Mac 桌面端会查找已有服务，避免覆盖手动部署 |

¹ 比较基于本项目分叉并吸收的上游代码。更多差异和外部请求见 [FORK.md](FORK.md)。

**运行助手的电脑**会按需查询工具版本和模型列表，工具副本仍会定时维护。这两类操作分开处理，减少空闲时启动命令行程序的次数。

**自托管仍可能访问外部服务。** 选择在线模型时，请求内容会发送给相应提供商。启用连接器、网页搜索或手机推送前，请确认团队允许发送哪些数据。

## 从哪里开始

- **部署到自己的服务器**　按[自托管指南](SELF_HOSTING.md#install)从源码构建本地镜像，准备 Docker 和 Compose。切换项目时，建议通过设置中的导出、导入功能迁移数据。
- **下载桌面端或原生服务**　查看[带版本号的 Release](https://github.com/llw2011/LazyAgents/releases)。没有对应附件时，请使用源码。仓库里的版本号不代表安装包已经发布。旧版私有渠道用户首次切换需要手动安装公开版。
- **手机端**　仓库包含 Expo 客户端源码。手机构建和更新使用独立渠道，桌面 OTA 不会更新手机。
- **参与开发**　准备 Bun 1.4.4 和安装了 pgvector 的 PostgreSQL 15 或更高版本。

```sh
git clone https://github.com/llw2011/LazyAgents.git
cd LazyAgents
bun install --frozen-lockfile
cp .env.example .env
# 在 .env 设置 DATABASE_URL 和 AGENTES_SECRET，再启动开发环境
bun run dev
```

打开 [localhost:5173](http://localhost:5173)。首个注册账号会成为实例所有者。模型密钥在工作区设置中添加。
详见[贡献指南](CONTRIBUTING.md)和[发布流程](PUBLIC_RELEASE.md)。发现安全问题请通过[私密渠道](SECURITY.md)报告。

## English

LazyAgents is a self-hosted workspace where people and AI agents share channels, tasks, files and approvals.
This fork removes usage reporting and the upstream feedback and push relays. It uses separate data directories
and a separate update key. Configured models and integrations can still receive data.
Start with [self-hosting](SELF_HOSTING.md), [the fork comparison](FORK.md) or [local development](CONTRIBUTING.md).

## License and attribution

Based on agentes.chat by AGENTESCHAT, LLC. LazyAgents is a modified fork maintained independently by
llw2011 since November 2026. It is not affiliated with or endorsed by AGENTESCHAT, LLC.

[AGPL-3.0-only](LICENSE) applies with the additional permission and attribution terms in [NOTICE](NOTICE).
The [setup package](packages/setup/LICENSE) remains MIT. See [trademarks](TRADEMARKS.md) and [modifications](FORK.md).
