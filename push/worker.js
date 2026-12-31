/* Sends Planning Calendar's reminders at the right moment, and turns speech into words for phones that can't.
   Recordings are written down by Cloudflare's own Whisper and never kept.
   It holds, for each device: where to send, when to send, and text it can't read. Each reminder is
   encrypted on the group's own device for the device that will show it, and only passes through here. */
import { DurableObject } from 'cloudflare:workers';

const SITE = 'https://raulito360.github.io/planning-calendar/';
const HOSTS = /^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)*notify\.windows\.com)$/;
const MIN = 60000, DAY = 1440 * MIN, MOST = 100;

const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export class Device extends DurableObject {
  /* Seconds of listening used today, so it always stays inside Cloudflare's free daily amount. */
  async tally(secs) { const s = this.ctx.storage, day = new Date().toISOString().slice(0, 10), u = await s.get('heard'), used = u && u.day === day ? u.secs : 0; if (used + secs > 9000) return false; await s.put('heard', { day, secs: used + secs }); return true; }
  async put({ endpoint, key, rev, now, items }) {
    const s = this.ctx.storage, dev = await s.get('dev'), t = Date.now();
    if (endpoint) {
      if (endpoint === await s.get('gone')) return 410;
      if (!dev || dev.endpoint !== endpoint || dev.key.x !== key.x) { await s.put('dev', { endpoint, key }); await s.delete(['gone', 'jwt']); }
    } else if (!dev) return 404;
    if (rev < (await s.get('rev') || 0)) return 200; // made from an older copy of the calendar
    const sent = await this.sent(), old = await s.get('items') || [], ids = new Set(items.map(i => i.id));
    const due = old.filter(i => i.at <= Math.max(t, now) && i.at > t - 60 * MIN && !ids.has(i.id)); // about to go out: keep
    const all = [...due, ...items.filter(i => !sent[i.id])].sort((a, b) => a.at - b.at);
    await s.put({ items: all, rev }); await this.wake(all); return 200;
  }
  async now(body) {
    const dev = await this.ctx.storage.get('dev'); if (!dev) return 404;
    return this.send(dev, body);
  }
  async forget() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); return 200; }

  async sent() { const x = await this.ctx.storage.get('sent') || {}, t = Date.now(); return Object.fromEntries(Object.entries(x).filter(([, at]) => at > t - 2 * DAY)); }
  async wake(items) {
    if (!items.length) return this.ctx.storage.deleteAlarm();
    await this.ctx.storage.setAlarm(Math.max(Date.now(), Math.min(...items.map(i => i.next || i.at))));
  }
  async alarm() {
    const s = this.ctx.storage, dev = await s.get('dev'); if (!dev) return;
    const t = Date.now(), done = new Map();
    for (const i of (await s.get('items') || []).filter(i => (i.next || i.at) <= t)) {
      const code = t - i.at > 60 * MIN ? 0 : await this.send(dev, i.body);
      if (code === 404 || code === 410) { await s.deleteAll(); await s.put('gone', dev.endpoint); return; } // turned off on the device
      done.set(i.id, code === 429 || code >= 500 ? 'later' : 'done');
    }
    // the list may have been replaced while sending
    const sent = await this.sent(), left = [];
    for (const i of await s.get('items') || []) {
      const r = done.get(i.id), n = (i.tries || 0) + 1;
      if (!r) left.push(i); else if (r === 'later' && n < 8) left.push({ ...i, tries: n, next: Date.now() + n * MIN });
    }
    for (const [id, r] of done) if (r === 'done') sent[id] = t;
    await s.put({ items: left, sent }); await this.wake(left);
  }
  async send(dev, body) {
    try {
      const r = await fetch(dev.endpoint, { method: 'POST', body: un64(body), headers: { Authorization: await this.vapid(dev), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '3600', Urgency: 'high' } });
      if (!r.ok) console.log('push service said', r.status, (await r.text()).slice(0, 200)); else await r.body?.cancel();
      return r.status;
    } catch (e) { console.log('push service unreachable', String(e)); return 503; }
  }
  /* Proof of who is sending. Reused for half a day: Apple asks for no more than one an hour. */
  async vapid(dev) {
    const old = await this.ctx.storage.get('jwt'); if (old && old.exp > Date.now() + 60 * MIN) return old.v;
    const exp = Date.now() + DAY / 2, enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
    const text = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(dev.endpoint).origin, exp: Math.floor(exp / 1000), sub: SITE });
    const { kty, crv, x, y, d } = dev.key, k = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, new TextEncoder().encode(text));
    const v = `vapid t=${text}.${b64u(sig)}, k=${b64u(new Uint8Array([4, ...un64(x), ...un64(y)]))}`;
    await this.ctx.storage.put('jwt', { v, exp }); return v;
  }
}

const str = (s, re, n) => typeof s === 'string' && s.length <= n && re.test(s), B64 = /^[\w-]+$/;
function check(x, env) {
  if (!x || !Array.isArray(x.items) || x.items.length > MOST || !Number.isFinite(x.rev) || !Number.isFinite(x.now)) return null;
  const far = Date.now() + 100 * DAY, items = x.items.filter(i => i && Number.isFinite(i.at) && i.at < far && str(i.id, /^[\w@.-]+$/, 120) && str(i.body, B64, 5500)).map(({ id, at, body }) => ({ id, at, body }));
  if (items.length !== x.items.length) return null;
  if (x.endpoint == null) return { items, rev: x.rev, now: x.now };
  let u; try { u = new URL(x.endpoint); } catch { return null; }
  if (u.href.length > 2000 || !(u.protocol === 'https:' && !u.port && HOSTS.test(u.hostname) || env.TEST_HOST && u.host === env.TEST_HOST)) return null;
  const k = x.key; if (!k || k.kty !== 'EC' || k.crv !== 'P-256' || ![k.x, k.y, k.d].every(v => str(v, B64, 60))) return null;
  return { items, rev: x.rev, now: x.now, endpoint: u.href, key: { kty: 'EC', crv: 'P-256', x: k.x, y: k.y, d: k.d } };
}

export default {
  async fetch(q, env) {
    const cors = { 'Access-Control-Allow-Origin': env.TEST_ORIGIN || new URL(SITE).origin, 'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Cache-Control': 'no-store' };
    const say = (status, o = {}) => Response.json(o, { status, headers: cors });
    if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const path = new URL(q.url).pathname; if (path === '/' && q.method === 'GET') return say(200, { app: 'planning-calendar-reminders', v: 1, hear: !!env.AI });
    if (path === '/hear') {
      if (q.method !== 'POST') return say(405); if (!env.AI) return say(501); if (q.headers.get('Origin') !== cors['Access-Control-Allow-Origin']) return say(403);
      if (+q.headers.get('Content-Length') > 2000000) return say(413); const b = new Uint8Array(await q.arrayBuffer()); if (b.length > 2000000) return say(413); if (b.length < 3200 || String.fromCharCode(...b.subarray(0, 4)) !== 'RIFF') return say(400);
      if (!await env.DEVICE.get(env.DEVICE.idFromName('hear')).tally(Math.ceil(b.length / 32000))) return say(429);
      let audio = ''; for (let i = 0; i < b.length; i += 8190) audio += btoa(String.fromCharCode(...b.subarray(i, i + 8190))); // 8190 divides by 3, so the pieces join up
      const names = (new URL(q.url).searchParams.get('names') || '').replace(/[^\p{L}\p{N} ,'’-]/gu, '').slice(0, 200);
      try { const r = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio, language: 'en', vad_filter: true, initial_prompt: 'Calendar notes, to-dos and shopping.' + (names ? ' People: ' + names + '.' : '') }); return say(200, { text: String(r && r.text || '').trim() }); } catch (e) { console.log('listening failed', String(e)); return say(/neurons|limit|quota/i.test(String(e)) ? 429 : 502); }
    }
    const m = /^\/d\/([\da-f]{48})$/.exec(path); if (!m) return say(404);
    const dev = env.DEVICE.get(env.DEVICE.idFromName(m[1]));
    if (q.method === 'DELETE') return say(await dev.forget());
    if (q.method !== 'PUT' && q.method !== 'POST') return say(405);
    const text = await q.text(); if (text.length > 600000) return say(413);
    let x; try { x = JSON.parse(text); } catch { return say(400); }
    if (q.method === 'POST') return str(x && x.body, B64, 5500) ? say(200, { status: await dev.now(x.body) }) : say(400);
    const c = check(x, env); return c ? say(await dev.put(c)) : say(400);
  }
};
