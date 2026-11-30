# 卫戍协议：盟约 v0.4.0 私网部署

服务使用本仓库的 Dockerfile 从修复后的源码构建。素材使用上游 v0.4.0 完整包，只提取并挂载图像、音频、字体和素材清单。

```sh
docker build -t stronghold-protocol:0.4.0-hardened .
curl -fLO 'https://github.com/sganggs/Stronghold-Protocol/releases/download/v0.4.0/Stronghold-Protocol-v0.4.0.zip'
printf '%s\n' 'aded7ef95d8494e377154a4e0db55cb317866518497ff3cab2d8b280e63a0b45  Stronghold-Protocol-v0.4.0.zip' | sha256sum -c -
unzip -q Stronghold-Protocol-v0.4.0.zip \
  'Stronghold-Protocol/public/assets/*' 'Stronghold-Protocol/public/fonts/*' \
  'Stronghold-Protocol/data/local-assets.json' 'Stronghold-Protocol/data/local-fx.json' \
  -d assets-v0.4.0
export STRONGHOLD_ASSETS_DIR="$PWD/assets-v0.4.0/Stronghold-Protocol"
docker compose -p stronghold-protocol -f deploy/private.compose.yaml up -d --wait
```

端口 `3102` 只监听服务器回环地址。已授权的设备连上私网后，用自己的 SSH 账号建立转发：

```sh
ssh -NT -o ExitOnForwardFailure=yes -L 127.0.0.1:3102:127.0.0.1:3102 '<服务器>'
```

打开 `http://localhost:3102/` 输入博士代号。可以单人游玩，或建立同盟并将同盟密钥交给可访问服务器的队友。`/healthz` 用于检查服务状态。停止、重启或更新容器前，先结束正在进行的游戏；房间和对局状态保存在进程内存中。

此配置关闭插件工作台和插件脚本，使用非 root 容器用户及只读素材。通过上游 Dockerfile 构建的发行镜像不会启用外部 AI。

需要让授权玩家直接从私网 HTTPS 打开网页时，可配置[共用中转](qq-relay/README.md)；[AstrBot 插件](astrbot/README.md)负责 QQ 群验证和联机邀请。
