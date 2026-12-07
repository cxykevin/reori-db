const defaultFetch = globalThis.fetch;

function normalizePath(value = '/') {
  if (value === undefined || value === null || value === '') return '/';
  const input = String(value);
  if (input.includes('\0') || input.includes('\\') || input.includes(':')) throw new TypeError('Invalid path');
  const parts = input.split('/');
  if (parts.some((part) => part === '..')) throw new TypeError('Path traversal is not allowed');
  const clean = parts.filter((part) => part && part !== '.').join('/');
  return `/${clean}`;
}

function baseUrl(value) {
  let raw = String(value || '');
  if (raw.startsWith('./') || raw.startsWith('../')) {
    const href = globalThis.location?.href;
    if (!href) throw new TypeError('Relative base requires location.href');
    raw = new URL(raw, href).href;
  } else if (!/^https?:\/\//i.test(raw)) {
    throw new TypeError('base must be an absolute or relative URL');
  }
  const u = new URL(raw);
  let path = u.pathname.replace(/\/+$|\/$/g, '');
  if (path.endsWith('/.db')) return new URL(`${path}/`, u.origin).href;
  if (path.includes('/f/')) return new URL(`${path}/.db/`, u.origin).href;
  return new URL(`${path}/.db/`, u.origin).href;
}

function queryUrl(url, params) {
  const u = new URL(url);
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== undefined && value !== null) u.searchParams.set(key, String(value));
  }
  return u.href;
}

export class ReoriDBError extends Error {
  constructor(message, { status, operation, code, payload, path } = {}) {
    super(message);
    this.name = 'ReoriDBError';
    this.status = status;
    this.operation = operation;
    this.code = code;
    this.payload = payload;
    this.path = path;
  }
}

export class ReoriDB {
  constructor(options) {
    if (!options || !options.base) throw new TypeError('base is required');
    this.base = baseUrl(options.base);
    this.token = options.token;
    this.shareToken = options.shareToken;
    this.password = options.password;
    this.fetch = options.fetch || defaultFetch;
    if (typeof this.fetch !== 'function') throw new TypeError('fetch must be a function');
    this.headers = new Headers(options.headers || {});
  }

  url(operation, params) {
    const result = new URL(String(operation).replace(/^\/+/, ''), this.base);
    if (this.password !== undefined) result.searchParams.set('v', this.password);
    for (const [key, value] of Object.entries(params || {})) {
      if (value !== undefined && value !== null) result.searchParams.set(key, String(value));
    }
    return result.href;
  }

  async request(operation, options = {}) {
    const { method = 'GET', path, query, body, headers, signal } = options;
    const requestHeaders = new Headers(this.headers);
    if (this.token) requestHeaders.set('Authorization', `Bearer ${this.token}`);
    if (this.shareToken) requestHeaders.set('X-Share-Token', this.shareToken);
    for (const [key, value] of new Headers(headers || {})) requestHeaders.set(key, value);
    let url = this.url(operation, query);
    if (path !== undefined) url = queryUrl(url, { path: normalizePath(path) });
    const init = { method, headers: requestHeaders, signal };
    if (body !== undefined) {
      init.body = body;
      if (typeof body === 'string' && !requestHeaders.has('content-type')) requestHeaders.set('content-type', 'application/json');
    }
    const response = await this.fetch(url, init);
    if (operation === 'download') {
      if (!response.ok) throw await this.error(response, operation, path);
      return response;
    }
    if (!response.ok) throw await this.error(response, operation, path);
    if (response.status === 204) return null;
    const text = await response.text();
    if (!text) return null;
    // TODO(confirm): 文档未给出各接口响应 JSON 的具体结构，成功响应按 JSON 原样返回。
    try { return JSON.parse(text); } catch { return text; }
  }

  async error(response, operation, path) {
    const text = await response.text();
    let payload = null;
    try { payload = text ? JSON.parse(text) : null; } catch { payload = text || null; }
    const code = payload && typeof payload === 'object' ? (payload.code || payload.error) : undefined;
    const message = payload && typeof payload === 'object' && payload.message ? payload.message : `Request failed (${response.status})`;
    return new ReoriDBError(message, { status: response.status, operation, code, payload, path: path === undefined ? undefined : normalizePath(path) });
  }

  info(options = {}) { return this.request('info', options); }
  list(path, options = {}) {
    if (path && typeof path === 'object') { options = path; path = undefined; }
    const query = { limit: options.limit, offset: options.offset, recursive: options.recursive === undefined ? undefined : (options.recursive ? 1 : 0) };
    return this.request('list', { ...options, path, query });
  }
  stat(path, options = {}) {
    // TODO(confirm): 文档未给出 stat 的具体 body 字段，当前按 query path 发送。
    return this.request('stat', { ...options, path });
  }
  read(path, options = {}) { return this.request('read', { ...options, path, query: { encoding: options.encoding } }); }
  async readJSON(path, options = {}) {
    const result = await this.read(path, options);
    const content = result && typeof result === 'object' ? result.content : result;
    try { return JSON.parse(content); } catch { return options.fallback; }
  }
  download(path, options = {}) { return this.request('download', { ...options, path, query: { inline: options.inline ? 1 : undefined } }); }
  write(path, content, options = {}) {
    // TODO(confirm): 文档未确认 write 的内容字段名，当前按 content 发送。
    const body = { path: normalizePath(path), content };
    if (options.encoding !== undefined) body.encoding = options.encoding;
    if (options.ifMtime !== undefined) body.if_mtime = options.ifMtime;
    if (options.createDirs !== undefined) body.create_dirs = options.createDirs;
    return this.request('write', { ...options, method: 'POST', body: JSON.stringify(body) });
  }
  writeJSON(path, value, options = {}) { return this.write(path, JSON.stringify(value), options); }
  append(path, content, options = {}) {
    // TODO(confirm): 文档未确认 append 的内容字段名，当前按 content 发送。
    const body = { path: normalizePath(path), content };
    if (options.encoding !== undefined) body.encoding = options.encoding;
    if (options.ifMtime !== undefined) body.if_mtime = options.ifMtime;
    return this.request('append', { ...options, body: JSON.stringify(body) });
  }
  appendLine(path, line, options = {}) { return this.append(path, `${line}\n`, options); }
  upload(path, body, options = {}) { return this.request('upload', { ...options, method: 'POST', path, query: { overwrite: options.overwrite ? 1 : undefined }, body }); }
  delete(path, options = {}) {
    // TODO(confirm): 文档未给出 delete 的具体 body 字段，当前按 query path 发送。
    return this.request('delete', { ...options, method: 'POST', path });
  }
  mkdir(path, options = {}) {
    // TODO(confirm): 文档未给出 mkdir 的具体 body 字段，当前按 query path 发送。
    return this.request('mkdir', { ...options, method: 'POST', path });
  }
  move(from, to, options = {}) {
    // TODO(confirm): 文档未确认 move body 字段，当前按 from/to 发送。
    return this.request('move', { ...options, method: 'POST', body: JSON.stringify({ from: normalizePath(from), to: normalizePath(to) }) });
  }
  acl(options = {}) { return this.request('acl', options); }
  setAcl(value, options = {}) { return this.request('acl', { ...options, method: 'POST', body: JSON.stringify(value) }); }
}

export { ReoriDBError as default };
