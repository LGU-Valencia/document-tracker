// Small client for the VALENCIA DMS API (cookie login + CSRF), used by the MCP tools.
export class DmsClient {
  constructor({ baseUrl, username, password }) {
    this.api = `${baseUrl.replace(/\/+$/, '')}/api/v2`;
    this.username = username;
    this.password = password;
    this.jar = new Map();
    this.loginPromise = null;
  }

  storeCookies(res) {
    const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const [pair, ...attrs] = line.split(';');
      const eq = pair.indexOf('=');
      if (eq < 1) continue;
      const name = pair.slice(0, eq).trim();
      const value = pair.slice(eq + 1).trim();
      const expired = attrs.some((a) => /^\s*max-age=0/i.test(a)) || value === '';
      if (expired) this.jar.delete(name);
      else this.jar.set(name, value);
    }
  }

  cookieHeader() {
    return [...this.jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async login() {
    if (!this.username || !this.password) {
      throw new Error('DMS_USERNAME and DMS_PASSWORD are not set for the MCP server.');
    }
    this.loginPromise ??= (async () => {
      this.jar.clear();
      const res = await fetch(`${this.api}/auth/login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ emailOrUsername: this.username, password: this.password }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`DMS login failed (${res.status}): ${text.slice(0, 200)}`);
      }
      this.storeCookies(res);
    })().finally(() => {
      this.loginPromise = null;
    });
    return this.loginPromise;
  }

  async request(method, path, { query, body, auth = true } = {}, retry = true) {
    if (auth && !this.jar.has('dms_at')) await this.login();
    const url = new URL(`${this.api}${path}`);
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const headers = { accept: 'application/json' };
    if (auth) {
      headers.cookie = this.cookieHeader();
      if (method !== 'GET') headers['x-xsrf-token'] = this.jar.get('dms_csrf') ?? '';
    }
    if (body !== undefined) headers['content-type'] = 'application/json';
    const res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    if (auth) this.storeCookies(res);
    if (res.status === 401 && auth && retry) {
      this.jar.clear();
      return this.request(method, path, { query, body, auth }, false);
    }
    const text = await res.text();
    let json;
    try { json = text ? JSON.parse(text) : null; } catch { json = text; }
    if (!res.ok) {
      const msg = (json && (json.message || json.error)) || text || res.statusText;
      throw new Error(`DMS API ${res.status}: ${Array.isArray(msg) ? msg.join(', ') : msg}`);
    }
    return json && typeof json === 'object' && 'data' in json ? json.data : json;
  }

  get(path, query, opts) { return this.request('GET', path, { query, ...opts }); }
  post(path, body) { return this.request('POST', path, { body: body ?? {} }); }
}
