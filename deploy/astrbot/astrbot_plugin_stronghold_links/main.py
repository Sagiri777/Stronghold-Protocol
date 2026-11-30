import asyncio
import hashlib
import hmac
import json
import os
import re
import time
from pathlib import Path

import aiohttp

from astrbot.api.event import AstrMessageEvent, filter
from astrbot.api.star import Context, Star, StarTools

PLUGIN = "astrbot_plugin_stronghold_links"
PLATFORM = os.environ.get("STRONGHOLD_QQ_PLATFORM_ID")
GROUP_ID = re.compile(r"[A-Za-z0-9_-]{1,128}")
PAIR_CODE = re.compile(r"SG-[A-F0-9]{16}")
VERIFY_CODE = re.compile(r"SH-[A-F0-9]{20}")
INVITE_CODE = re.compile(r"SI-[A-F0-9]{16}")
MEMBER_ID = re.compile(r"[A-Za-z0-9_-]{16,128}")
BRIDGE_KEY = Path("/etc/stronghold-qq-bridge.key")
DEFINITE_REJECTION = re.compile(r"^错误代码: 4[0-9]{2},")
GUIDE = Path(os.environ.get("STRONGHOLD_QQ_GUIDE") or Path(__file__).with_name("guide.txt"))


class Main(Star):
    def __init__(self, context: Context):
        super().__init__(context)
        self.state = StarTools.get_data_dir(PLUGIN)
        self.last_reply = float("-inf")
        self.bridge = None
        self.worker = None

    @staticmethod
    def _group(event: AstrMessageEvent) -> str | None:
        if (
            not PLATFORM
            or event.is_private_chat()
            or event.get_platform_id() != PLATFORM
            or event.get_platform_name() not in {"qq_official", "qq_official_webhook"}
        ):
            return None
        group = event.get_group_id()
        return group if GROUP_ID.fullmatch(group or "") else None

    def _can_pair(self, code: str) -> bool:
        if not PAIR_CODE.fullmatch(code):
            return False
        try:
            pairing = json.loads((self.state / "pairing.json").read_text())
            return time.time() < pairing["expires"] and hmac.compare_digest(
                pairing["digest"], hashlib.sha256(code.encode()).hexdigest()
            )
        except (OSError, ValueError, TypeError, KeyError):
            return False

    def _paired(self) -> str:
        try:
            return (self.state / "group_openid").read_text().strip()
        except FileNotFoundError:
            return ""

    async def initialize(self):
        if PLATFORM and BRIDGE_KEY.is_file():
            self.bridge = aiohttp.ClientSession(
                timeout=aiohttp.ClientTimeout(total=3),
                headers={"Authorization": "Bearer " + BRIDGE_KEY.read_text().strip()},
            )
            self.worker = asyncio.create_task(self._heartbeat())

    async def terminate(self):
        if self.worker:
            self.worker.cancel()
            await asyncio.gather(self.worker, return_exceptions=True)
        if self.bridge:
            await self.bridge.close()

    async def _control(self, action, **data):
        if not self.bridge:
            return None
        try:
            async with self.bridge.post("http://127.0.0.1:13103/" + action, json=data) as response:
                return await response.json() if response.ok else None
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError):
            return None

    async def _send(self, group, job, msg_id=None):
        if not MEMBER_ID.fullmatch(job.get("member", "")):
            return "fallback"
        instance = self.context.get_platform_inst(PLATFORM)
        api = getattr(getattr(instance, "client", None), "api", None)
        if api is None:
            return "fallback"
        line = f'<@{job["member"]}> 有人邀请你加入{job["game"]}，同盟密钥：{job["room"]}。\n'
        kwargs = {"msg_id": msg_id, "msg_seq": 1} if msg_id else {}
        try:
            result = await asyncio.wait_for(api.post_group_message(
                group_openid=group, content=line + job["url"], msg_type=0, **kwargs
            ), timeout=6)
        except asyncio.TimeoutError:
            return "unknown"
        except Exception as exc:
            # The official console can reject URLs independently of message delivery.
            # Retry without the link only after a definite platform rejection.
            if not DEFINITE_REJECTION.match(str(exc)):
                return "unknown"
            try:
                result = await asyncio.wait_for(api.post_group_message(
                    group_openid=group, content=line.strip(), msg_type=0, **kwargs
                ), timeout=6)
            except asyncio.TimeoutError:
                return "unknown"
            except Exception as retry_error:
                return "fallback" if DEFINITE_REJECTION.match(str(retry_error)) else "unknown"
        return "sent" if isinstance(result, dict) and result.get("id") else "unknown"

    async def _heartbeat(self):
        while True:
            group = self._paired()
            status = await self._control("heartbeat", group=group)
            if status and (job := status.get("job")):
                result = await self._send(group, job)
                await self._control("delivery", group=group, code=job["code"], result=result)
            await asyncio.sleep(1.5)

    @filter.command("卫戍绑定", priority=100)
    async def pair(self, event: AstrMessageEvent, code: str):
        group = self._group(event)
        if not group:
            return
        event.stop_event()
        if self._paired() == group:
            yield event.plain_result("本群已经绑定卫戍协议，可以打开网页验证。")
            return
        if not self._can_pair(code):
            yield event.plain_result("绑定码无效或已过期，请联系服务器管理员。")
            return
        try:
            fd = os.open(self.state / "group_openid", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except FileExistsError:
            return
        with os.fdopen(fd, "w") as handle:
            handle.write(group + "\n")
        (self.state / "pairing.json").unlink(missing_ok=True)
        yield event.plain_result("本群已绑定。群友可以直接 @我 并发送 /卫戍 查看新手教程和游戏入口。")

    @filter.command("卫戍", alias={"卫戍教程"}, priority=100)
    async def links(self, event: AstrMessageEvent):
        group = self._group(event)
        if not group:
            return
        try:
            allowed = (self.state / "group_openid").read_text().strip()
        except FileNotFoundError:
            return
        if group != allowed:
            return
        now = time.monotonic()
        if now - self.last_reply < 8:
            return
        self.last_reply = now
        yield event.plain_result(GUIDE.read_text(encoding="utf-8").strip())
        event.stop_event()

    @filter.command("卫戍验证", priority=100)
    async def verify(self, event: AstrMessageEvent, code: str):
        group = self._group(event)
        if not group or group != self._paired() or not VERIFY_CODE.fullmatch(code):
            return
        accepted = await self._control("verify", group=group, member=event.get_sender_id(), code=code)
        yield event.plain_result("QQ 身份已确认，请返回游戏网页。" if accepted else "验证指令无效或已过期，请回网页重新获取。")
        event.stop_event()

    @filter.command("卫戍邀请", priority=100)
    async def invite(self, event: AstrMessageEvent, code: str):
        group = self._group(event)
        if not group or group != self._paired() or not INVITE_CODE.fullmatch(code):
            return
        msg_id = event.message_obj.message_id
        job = await self._control("invite", group=group, member=event.get_sender_id(), code=code)
        if not job:
            yield event.plain_result("这条邀请已失效，请回游戏网页重新发送。")
        elif not msg_id or await self._send(group, job, msg_id) != "sent":
            yield event.plain_result(f'QQ 未确认送达。也可以把同盟密钥 {job["room"]} 发给队友。')
        event.stop_event()
