export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface ReoriDBOptions {
  base: string | URL;
  token?: string;
  shareToken?: string;
  password?: string;
  fetch?: FetchLike;
  headers?: HeadersInit;
}

export interface RequestOptions {
  method?: string;
  path?: string;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | null;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

export interface ListOptions extends RequestOptions {
  limit?: number;
  offset?: number;
  recursive?: boolean;
}
export interface TextOptions extends RequestOptions {
  encoding?: string;
  ifMtime?: number;
  createDirs?: boolean;
}
export interface ReadOptions extends RequestOptions { encoding?: string; }
export interface DownloadOptions extends RequestOptions { inline?: boolean; }
export interface UploadOptions extends RequestOptions { overwrite?: boolean; }

export class ReoriDBError extends Error {
  status?: number;
  operation?: string;
  code?: string;
  payload?: unknown;
  path?: string;
  constructor(message: string, details?: { status?: number; operation?: string; code?: string; payload?: unknown; path?: string });
}

export class ReoriDB {
  constructor(options: ReoriDBOptions);
  base: string;
  token?: string;
  shareToken?: string;
  password?: string;
  url(operation: string, params?: Record<string, string | number | boolean | undefined>): string;
  request<T = unknown>(operation: string, options?: RequestOptions): Promise<T | null>;
  info<T = unknown>(options?: RequestOptions): Promise<T | null>;
  list<T = unknown>(path?: string, options?: ListOptions): Promise<T | null>;
  stat<T = unknown>(path: string, options?: RequestOptions): Promise<T | null>;
  read<T = unknown>(path: string, options?: ReadOptions): Promise<T | null>;
  readJSON<T = unknown>(path: string, options?: ReadOptions & { fallback?: T }): Promise<T | undefined>;
  download(path: string, options?: DownloadOptions): Promise<Response>;
  write<T = unknown>(path: string, content: string, options?: TextOptions): Promise<T | null>;
  writeJSON<T = unknown>(path: string, value: unknown, options?: TextOptions): Promise<T | null>;
  append<T = unknown>(path: string, content: string, options?: TextOptions): Promise<T | null>;
  appendLine<T = unknown>(path: string, line: string, options?: TextOptions): Promise<T | null>;
  upload<T = unknown>(path: string, body: BodyInit, options?: UploadOptions): Promise<T | null>;
  delete<T = unknown>(path: string, options?: RequestOptions): Promise<T | null>;
  mkdir<T = unknown>(path: string, options?: RequestOptions): Promise<T | null>;
  move<T = unknown>(from: string, to: string, options?: RequestOptions): Promise<T | null>;
  acl<T = unknown>(options?: RequestOptions): Promise<T | null>;
  setAcl<T = unknown>(value: unknown, options?: RequestOptions): Promise<T | null>;
}

export { ReoriDBError as default };
