import { ApiErrorSchema } from '@xianxia/shared';
import { useAuthStore } from '../stores/authStore';
import { useToastStore } from '../stores/toastStore';

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export interface ApiClientOptions {
  body?: unknown;
  signal?: AbortSignal;
}

/** 简易节流：30 秒内同一类型 toast 只推一次，避免大量并发请求把屏幕刷满。 */
let lastNetworkToastAt = 0;
let lastAuthToastAt = 0;

function maybeToast(kind: 'network' | 'auth', text: string): void {
  const now = Date.now();
  if (kind === 'network') {
    if (now - lastNetworkToastAt < 30_000) return;
    lastNetworkToastAt = now;
  } else {
    if (now - lastAuthToastAt < 30_000) return;
    lastAuthToastAt = now;
  }
  useToastStore.getState().push(text, 'warn');
}

export async function apiRequest<T>(
  method: string,
  path: string,
  options: ApiClientOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  // fastify 在 content-type=json 时强制要求非空 body —— 空 body 时不发该 header
  if (options.body != null) headers['content-type'] = 'application/json';
  const token = useAuthStore.getState().token;
  if (token) headers.authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body: options.body == null ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (err) {
    maybeToast('network', '网络异常，无法连接服务器。');
    throw new ApiError('NETWORK', '网络异常，请稍后再试', 0);
  }

  const text = await res.text();
  const data: unknown = text ? safeJsonParse(text) : null;

  if (!res.ok) {
    const parsed = ApiErrorSchema.safeParse(data);
    if (parsed.success) {
      if (res.status === 401) {
        // 仅在原本登录过的会话才提示「过期」，避免登录页填错密码也被提示「过期」
        if (token) {
          maybeToast('auth', '登录已过期，请重新登录。');
        }
        useAuthStore.getState().logout();
      }
      throw new ApiError(parsed.data.error.code, parsed.data.error.message, res.status);
    }
    if (res.status >= 500) {
      maybeToast('network', '服务器开小差了，请稍后再试。');
    }
    throw new ApiError('UNKNOWN', '请求失败', res.status);
  }

  return data as T;
}

function safeJsonParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
