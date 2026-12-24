// Covatom Pay SDK: web purchases for play.covatom.com games. Served by the covatom-pay Worker.
//
//   const { CovatomPay } = await import('https://covatom-pay.chalidade.workers.dev/sdk.js');
//   const pay = await CovatomPay.init({ game: 'my-game' });   // slug from games.json
//   pay.supporter            → true when this browser owns the game's pack
//   pay.onChange(() => …)    → re-render when it changes (purchase, redeem, return from QRIS)
//   pay.buyCard()            → Gumroad checkout (card / PayPal) in a new tab
//   await pay.buyQris()      → BorderPay page (QRIS / VA / e-wallet), back to the game afterwards
//   await pay.redeem(key)    → { ok } or { ok: false, error, message }
//   pay.openShop()           → ready-made bottom sheet with all of the above (optional)
//
// The token from the server is an ES256 signature checked here with the public key below, so a
// returning player is recognised offline. Never use this inside store apps (Apple/Google billing).
const PUBLIC_KEY = '__PUBLIC_KEY__';
const API = new URL('.', import.meta.url).origin;

const enc = new TextEncoder();
const dec = new TextDecoder();
const unb64 = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

let keyPromise = null;
function publicKey() {
  const [x, y] = PUBLIC_KEY.split('.');
  keyPromise ??= crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x, y, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  return keyPromise;
}

async function verify(token, game) {
  try {
    const [h, b, s] = String(token).split('.');
    if (!h || !b || !s) return null;
    if (JSON.parse(dec.decode(unb64(h))).alg !== 'ES256') return null;
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await publicKey(), unb64(s), enc.encode(`${h}.${b}`));
    if (!ok) return null;
    const p = JSON.parse(dec.decode(unb64(b)));
    return p.v === 1 && p.app === game && p.ent === 'supporter' ? p : null;
  } catch {
    return null;
  }
}

async function call(path, init) {
  try {
    const res = await fetch(API + path, { ...init, headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(20000) });
    return { status: res.status, data: await res.json().catch(() => null) };
  } catch {
    return { status: 0, data: null };
  }
}

const store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem(k) || 'null');
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      if (v == null) localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* private mode */
    }
  },
};

const MESSAGES = {
  offline: 'No connection. Check your internet and try again.',
  refunded: 'This purchase was refunded.',
  too_many_devices: 'This license is already used on the maximum number of devices.',
  too_many_requests: 'Too many tries. Wait a minute and try again.',
  invalid: 'That key was not recognised. Check it and try again.',
};

class Pay {
  constructor(game, cfg) {
    this.game = game;
    /** Server config: prices, perks, card/qris availability. null when offline. */
    this.config = cfg;
    this.supporter = false;
    this.code = '';
    this._listeners = new Set();
    this._key = `covatom-pay:${game}`;
    this._refKey = `covatom-pay:${game}:ref`;
  }

  get canBuy() {
    return !!(this.config && (this.config.card || this.config.qris));
  }

  onChange(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emit(reason) {
    for (const fn of [...this._listeners]) {
      try {
        fn(this, reason);
      } catch (e) {
        console.error(e);
      }
    }
  }

  async _activate(token, code, reason) {
    if (!(await verify(token, this.game))) return false;
    const was = this.supporter;
    this.supporter = true;
    this.code = code || this.code;
    store.set(this._key, { token, code: this.code });
    if (!was || reason !== 'restore') this._emit(reason);
    return true;
  }

  buyCard() {
    if (!this.config?.gumroadUrl) return false;
    const u = new URL(this.config.gumroadUrl);
    u.searchParams.set('wanted', 'true');
    window.open(u.toString(), '_blank', 'noopener');
    return true;
  }

  async buyQris() {
    const r = await call('/v1/borderpay/create', { method: 'POST', body: JSON.stringify({ game: this.game }) });
    const url = r.data?.payUrl;
    if (!r.data?.reference || !/^https:\/\/([\w-]+\.)*borderpay\.id\//.test(url || '')) return false;
    store.set(this._refKey, r.data.reference);
    window.location.assign(url);
    return true;
  }

  async redeem(key) {
    const r = await call('/v1/license', { method: 'POST', body: JSON.stringify({ game: this.game, key: String(key).trim() }) });
    if (r.data?.token && (await this._activate(r.data.token, r.data.code, 'purchase'))) return { ok: true };
    const error = r.status === 0 ? 'offline' : r.data?.error || 'invalid';
    return { ok: false, error, message: MESSAGES[error] || MESSAGES.invalid };
  }

  /** Finishes a QRIS payment after BorderPay sends the buyer back (?bp=…). Called by init(). */
  async _resumePayment(onWaiting) {
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get('bp');
    if (fromUrl) {
      url.searchParams.delete('bp');
      history.replaceState(null, '', url.toString());
    }
    const ref = fromUrl || store.get(this._refKey);
    if (!ref || !/^[0-9a-f-]{36}$/.test(ref)) return;
    if (this.supporter && this.code) return store.set(this._refKey, null);
    onWaiting?.();
    const until = Date.now() + 90000;
    for (let delay = 1500; ; delay = Math.min(delay * 1.5, 8000)) {
      const r = await call(`/v1/borderpay/status?ref=${encodeURIComponent(ref)}`);
      if (r.data?.status === 'paid' && r.data.token && (await this._activate(r.data.token, r.data.code, 'purchase'))) {
        store.set(this._refKey, null);
        return;
      }
      const timeUp = Date.now() + delay > until;
      // A new payment can be a 404 for a minute (KV lag), so only a 404 that lasts closes it.
      if (r.data?.status === 'expired' || r.data?.status === 'failed' || (r.status === 404 && timeUp)) {
        store.set(this._refKey, null);
        return this._emit('payment_closed');
      }
      if (timeUp) return this._emit('payment_pending');
      await new Promise((res) => setTimeout(res, delay));
    }
  }

  // ------------------------------------------------------------ ready-made shop

  /** A minimal bottom-sheet shop. Games with their own UI can ignore it and call the methods above. */
  openShop(opts = {}) {
    const c = this.config;
    const accent = opts.accent || '#fbbf24';
    const el = document.createElement('div');
    el.setAttribute('role', 'dialog');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(2,6,23,.6);display:flex;align-items:flex-end;justify-content:center;font:15px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
    const btn = (bg, fg) => `display:block;width:100%;height:48px;border:0;border-radius:12px;margin-top:10px;font:600 15px system-ui;background:${bg};color:${fg};cursor:pointer`;
    const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
    const perks = (c?.perks || []).map((p) => `<li style="margin:6px 0">✓ ${esc(p)}</li>`).join('');
    let inner;
    if (this.supporter) {
      inner = `<h2 style="margin:0;font-size:20px">${esc(c?.product || 'Supporter')} active</h2>
        <p style="color:#94a3b8;margin:4px 0 0">Thanks for supporting Covatom.</p><ul style="list-style:none;padding:0;color:#cbd5e1">${perks}</ul>
        ${this.code ? `<div style="background:#0f172a;border-radius:12px;padding:12px;margin-top:8px"><div style="font-size:12px;color:#94a3b8">License code for other devices</div><div style="font:600 16px ui-monospace,monospace;margin-top:4px;user-select:all">${esc(this.code)}</div></div>` : ''}`;
    } else if (!this.canBuy) {
      inner = `<h2 style="margin:0;font-size:20px">Shop</h2><p style="color:#94a3b8">Purchases are not available right now.</p>`;
    } else {
      inner = `<h2 style="margin:0;font-size:20px">${esc(c.product)}</h2><p style="color:#94a3b8;margin:4px 0 0">One payment, yours forever</p>
        <ul style="list-style:none;padding:0;color:#cbd5e1">${perks}</ul>
        ${c.card ? `<button data-a="card" style="${btn(accent, '#0f172a')}">Card or PayPal · ${esc(c.priceUsd)}</button>` : ''}
        ${c.qris ? `<button data-a="qris" style="${btn(c.card ? 'rgba(255,255,255,.1)' : accent, c.card ? '#fff' : '#0f172a')}">QRIS / e-wallet · ${esc(c.priceIdr)}</button>` : ''}
        <div style="margin-top:18px;font-weight:600">Have a license key?</div>
        <div style="display:flex;gap:8px;margin-top:8px"><input data-k maxlength="80" placeholder="Paste key or CV- code" autocomplete="off" spellcheck="false"
          style="flex:1;min-width:0;height:44px;border-radius:12px;border:1px solid #334155;background:#0f172a;color:#fff;padding:0 12px;font-size:15px">
          <button data-a="redeem" style="height:44px;padding:0 16px;border:0;border-radius:12px;background:rgba(255,255,255,.1);color:#fff;font-weight:600">Activate</button></div>
        <p data-err style="color:#fda4af;font-size:13px;min-height:18px;margin:8px 0 0"></p>`;
    }
    el.innerHTML = `<div style="width:100%;max-width:440px;background:#111a2e;color:#fff;border-radius:20px 20px 0 0;padding:20px 20px calc(20px + env(safe-area-inset-bottom))">
      <div style="display:flex;justify-content:flex-end"><button data-a="close" aria-label="Close" style="border:0;background:none;color:#94a3b8;font-size:22px;cursor:pointer">×</button></div>${inner}</div>`;
    const close = (reopening) => {
      el.remove();
      off();
      if (reopening !== true) opts.onClose?.();
    };
    const off = this.onChange(() => {
      close(true);
      setTimeout(() => this.openShop(opts), 0);
    });
    el.addEventListener('click', async (e) => {
      if (e.target === el) return close();
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'close') close();
      else if (a === 'card') this.buyCard();
      else if (a === 'qris') {
        e.target.disabled = true;
        if (!(await this.buyQris())) {
          e.target.disabled = false;
          el.querySelector('[data-err]').textContent = 'Payment is not available right now.';
        }
      } else if (a === 'redeem') {
        const key = el.querySelector('[data-k]').value;
        if (!key.trim()) return;
        e.target.disabled = true;
        const r = await this.redeem(key);
        if (!r.ok && el.isConnected) {
          e.target.disabled = false;
          el.querySelector('[data-err]').textContent = r.message;
        }
      }
    });
    document.body.appendChild(el);
    return close;
  }
}

export const CovatomPay = {
  /**
   * Loads the game's config, restores a saved purchase and finishes a QRIS return.
   * Resolves quickly: the QRIS check continues in the background and fires onChange.
   * @param {{ game: string, onPaymentWaiting?: () => void }} opts
   */
  async init({ game, onPaymentWaiting }) {
    const r = await call(`/v1/config?game=${encodeURIComponent(game)}`);
    const pay = new Pay(game, r.data && !r.data.error ? r.data : null);
    const saved = store.get(pay._key);
    if (saved?.token) {
      if (await verify(saved.token, game)) {
        pay.supporter = true;
        pay.code = saved.code || '';
      } else store.set(pay._key, null);
    }
    void pay._resumePayment(onPaymentWaiting);
    return pay;
  },
  verify,
  errorMessage: (code) => MESSAGES[code] || MESSAGES.invalid,
};
