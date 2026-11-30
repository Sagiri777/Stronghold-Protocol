(() => {
  const name = document.querySelector('meta[name="qq-player"]')?.content;
  if (name) {
    try {
      localStorage.setItem('sp.name', name);
      sessionStorage.setItem('sp.entered', '1');
    } catch { /* game can still prompt for nickname */ }
  }
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  async function request(path, data) {
    const response = await fetch('/_qq/' + path, data === undefined ? { cache: 'no-store' } : {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-QQ-Game': '1' }, body: JSON.stringify(data),
    });
    const value = await response.json();
    if (!response.ok) throw new Error(value.error || '操作失败，请稍后再试。');
    return value;
  }
  async function copy(text, status) {
    try { await navigator.clipboard.writeText(text); status.textContent = '已复制。'; }
    catch { status.textContent = '请手动复制上面的内容。'; }
  }
  async function start() {
    const login = document.querySelector('#qq-login');
    if (login) {
      const status = document.querySelector('#qq-status'), check = document.querySelector('#qq-check');
      const command = document.querySelector('#qq-command'), submit = login.querySelector('button[type="submit"]');
      const nickname = login.elements.namedItem('name');
      try { if (!nickname.value) nickname.value = (localStorage.getItem('sp.name') ?? '').slice(0, nickname.maxLength); }
      catch { /* storage may be unavailable */ }
      function enter() {
        if (location.pathname === '/_qq/login') location.replace('/');
        else location.reload();
      }
      let checking = false;
      async function watch(expires) {
        if (checking) return;
        checking = true;
        try {
          while (Date.now() < expires) {
            const state = await request('state');
            if (state.name) return enter();
            if (state.verified) {
              await request('finish', {});
              return enter();
            }
            await pause(1800);
          }
          status.textContent = '验证指令已过期，请重新获取。';
        } catch (error) { status.textContent = error.message; }
        finally { checking = false; submit.disabled = false; }
      }
      document.querySelector('#qq-copy').addEventListener('click', () => copy(command.textContent, status));
      login.addEventListener('submit', async (event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
          const data = await request('start', { name: new FormData(login).get('name') });
          command.textContent = '/卫戍验证 ' + data.code;
          check.hidden = false;
          check.querySelector('h2').focus();
          status.textContent = '请在指定 QQ 群发送这条指令。';
          await watch(data.expires);
        } catch (error) {
          status.textContent = error.message;
          submit.disabled = false;
        }
      });
      try {
        const state = await request('state');
        if (state.name) return enter();
        if (state.pending) {
          if (state.code) {
            command.textContent = '/卫戍验证 ' + state.code;
            check.hidden = false;
          }
          submit.disabled = true;
          await watch(state.pending);
        }
        else if (!state.ready) status.textContent = 'QQ 群验证尚未就绪，请联系群管理员。';
      } catch { status.textContent = '暂时无法连接验证服务。'; }
      return;
    }
    if (!name) return;
    function gameButton(label, className, onClick) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn--secondary btn--sm qq-game-action ' + className;
      button.textContent = label;
      button.lang = 'zh-CN';
      button.setAttribute('aria-haspopup', 'dialog');
      button.addEventListener('click', onClick);
      return button;
    }
    const modal = document.createElement('dialog');
    modal.className = 'qq-invite';
    modal.lang = 'zh-CN';
    modal.setAttribute('aria-labelledby', 'qq-invite-title');
    modal.innerHTML = `
      <h1 id="qq-invite-title"></h1>
      <p class="qq-own-row"><span>我的玩家码：<code id="qq-own"></code></span><button type="button" id="qq-own-copy">复制</button></p>
      <form method="post" action="/_qq/invite">
        <label for="qq-target">对方的玩家码</label>
        <input id="qq-target" name="player" required minlength="12" maxlength="12" pattern="[0-9A-Fa-f]{12}" spellcheck="false" autocomplete="off">
        <button type="submit">发送群邀请</button>
      </form>
      <output id="qq-invite-status" role="status"></output>
      <code id="qq-fallback" hidden></code>
      <button id="qq-fallback-copy" type="button" hidden>复制群内邀请指令</button>
      <form method="dialog"><button type="submit">关闭</button></form>`;
    document.body.append(modal);
    const form = modal.querySelector('form[action]'), status = modal.querySelector('output'), submit = form.querySelector('button[type="submit"]');
    const title = modal.querySelector('h1'), target = form.querySelector('input'), close = modal.querySelector('form[method="dialog"] button');
    const cmd = modal.querySelector('#qq-fallback'), copyCmd = modal.querySelector('#qq-fallback-copy'), own = modal.querySelector('#qq-own');
    const copyOwn = modal.querySelector('#qq-own-copy');
    copyOwn.onclick = () => copy(own.textContent, status);
    copyCmd.onclick = () => copy(cmd.textContent, status);
    let current;
    let revision = 0;
    async function open(canInvite) {
      const nonce = ++revision;
      current = null;
      title.textContent = canInvite ? '邀请 QQ 群友' : 'QQ 玩家码';
      own.textContent = '';
      copyOwn.disabled = true;
      form.hidden = !canInvite;
      target.autofocus = canInvite;
      close.autofocus = !canInvite;
      submit.disabled = true;
      status.textContent = '';
      cmd.hidden = copyCmd.hidden = true;
      modal.showModal();
      try {
        const state = await request('state');
        if (revision !== nonce) return;
        if (!state.player) return location.reload();
        own.textContent = state.player;
        copyOwn.disabled = false;
        current = state;
        submit.disabled = !state.room;
        if (canInvite && !state.room) status.textContent = '仅同盟房主可以发送邀请。';
      } catch (error) { if (revision === nonce) status.textContent = error.message; }
    }
    const playerButton = gameButton('QQ 玩家码', 'qq-player-action', () => open(false));
    const inviteButton = gameButton('QQ 群邀请', 'qq-invite-action', () => open(true));
    // The game hides the tips column at this breakpoint.
    const shortLobby = matchMedia('(max-height: 520px)');
    function syncButtons() {
      const roomKey = document.querySelector('.rs-key__code')?.closest('.rs-key');
      const hub = !roomKey && document.querySelector('.lobby-hub');
      const tips = hub && !shortLobby.matches && hub.querySelector('.hub-side > .tips');
      const tools = hub && !tips && hub.querySelector('.hub-right');
      if (tips) {
        if (tips.nextElementSibling !== playerButton) tips.after(playerButton);
      } else if (tools) {
        if (playerButton.parentElement !== tools) tools.append(playerButton);
      } else if (playerButton.isConnected) {
        playerButton.remove();
      }
      if (roomKey) {
        if (roomKey.nextElementSibling !== inviteButton) roomKey.after(inviteButton);
      } else if (inviteButton.isConnected) {
        inviteButton.remove();
      }
    }
    syncButtons();
    shortLobby.addEventListener('change', syncButtons);
    let scheduled = false;
    new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; syncButtons(); });
    }).observe(document.body, { childList: true, subtree: true });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!current?.room) return;
      submit.disabled = true;
      cmd.hidden = copyCmd.hidden = true;
      status.textContent = '正在向 QQ 群发送…';
      try {
        const { csrf, room } = current;
        const player = new FormData(form).get('player').trim().toUpperCase();
        const { code } = await request('invite', { csrf, room, player });
        for (let attempt = 0; attempt < 16; attempt++) {
          await pause(1100);
          const result = await request('invite-status', { csrf, code });
          if (result.delivery === 'sent') { status.textContent = 'QQ 已接收群邀请。'; return; }
          if (result.delivery === 'fallback') {
            status.textContent = 'QQ 拒绝了主动发送。请在指定群里 @阿罗娜 发送：';
            cmd.textContent = result.command;
            cmd.hidden = copyCmd.hidden = false;
            return;
          }
          if (result.delivery === 'unknown') break;
        }
        status.textContent = '暂未收到 QQ 的发送确认，请先查看群消息。';
      } catch (error) { status.textContent = error.message; }
      finally { submit.disabled = false; }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else void start();
})();
