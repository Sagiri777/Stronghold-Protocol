# AstrBot 卫戍协议联机插件

此插件适用于 AstrBot 4.28.2 至 4.x 的 QQ 官方机器人，负责回复游戏教程、绑定群、验证玩家并转发房间邀请。AstrBot 和 [QQ 中转](../qq-relay/README.md) 在同一主机运行。

1. 将 `astrbot_plugin_stronghold_links/` 安装到 AstrBot 的 `data/plugins/`，在 AstrBot 服务环境里将 `STRONGHOLD_QQ_PLATFORM_ID` 设为官方 QQ 平台实例的 ID。可将 `STRONGHOLD_QQ_GUIDE` 设为自己的教程文件的绝对路径，以包含私网接入方式和游戏链接。
2. 确认机器人用户可读 `/etc/stronghold-qq-bridge.key`，内容与中转的桥接密钥相同。重启 AstrBot 并启用插件。
3. 以机器人用户运行 `python3 ../qq-relay/issue-pair-code.py <AstrBot 的 data/plugin_data/astrbot_plugin_stronghold_links 目录>`，只在要绑定的群里 @机器人 发送输出的完整指令。
4. 在群内发送 `/卫戍` 检查教程，再从游戏入口完成一次网页验证。

要重新绑定群，先暂停中转与插件，备份并移走插件数据目录的 `group_openid` 与中转的 `qq-state/group`、`qq-state/sessions.json`，再重新启动并签发绑定码。
