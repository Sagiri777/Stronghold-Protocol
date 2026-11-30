# 卫戍协议私网联机与 QQ 验证

中转服务将同一主机名下的三个 HTTPS 入口分发给《盟约》和《侵略》。绑定 QQ 群后，玩家在群内验证身份即可进入游戏。登录会话可在中转重启后恢复，有效期为 14 天。玩家可分享 QQ 玩家码，房主可以凭该码在已绑定的群里发邀请。

在同一 Linux 主机运行游戏、中转和 AstrBot。游戏容器端口只监听回环地址：

| 游戏入口 | Tailscale Serve HTTPS 端口 | 中转回环端口 | 游戏回环端口 |
| --- | --- | --- | --- |
| 盟约 | 443 | 13102 | 3102 |
| 侵略大厅及盟约阵营 | 8443 | 13100 | 3100 |
| 侵略阵营 | 10000 | 13101 | 3101 |

1. 在此目录用 Node 24 执行 `npm ci --omit=dev --ignore-scripts`。通过本地环境变量或未跟踪的 `.env` 设置 `STRONGHOLD_RELAY_HOST`（Tailscale HTTPS 主机名，不含端口）。可设置 `QQ_GROUP_NUMBER` 在登录页显示群号；实际鉴权使用机器人绑定的群。
2. 创建中转容器用户（UID 1000）可写的 `qq-state/` 目录，以及该用户可读的 `qq-bridge.key`。桥接密钥可用 `openssl rand -hex 32` 生成。将同一密钥以仅机器人服务用户可读的权限放到 AstrBot 主机的 `/etc/stronghold-qq-bridge.key`。
3. 执行 `docker compose up -d`，然后安装并绑定 [AstrBot 插件](../astrbot/README.md)。首次启动尚未绑定时，中转不要求 QQ 验证；先确认 `qq-state/group` 已生成且 `/_qq/state` 显示 `ready: true`。
4. 通过 Tailscale Serve 将上表三个 HTTPS 端口转发至对应中转端口，只向授权设备开放。用各入口的 `/healthz` 检查游戏状态，再验证网页登录及阵营切换。

控制接口仅监听 `127.0.0.1:13103`。备份和迁移时，将 `qq-state/` 当作私有运行数据，其中包括绑定信息和登录会话。重启游戏或中转会断开现有联机连接，请先结束对局。

在本目录运行 `node --test qq-gate.test.mjs` 可检查登录、会话恢复和邀请流程。
