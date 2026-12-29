import { withRequestDeadline, type ApiRequestOptions } from './network'
export type { ApiRequestOptions } from './network'

export interface ApiError extends Error {
  status: number
  data?: unknown
}

type UnauthorizedHandler = () => void
let unauthorizedHandler: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(fn: UnauthorizedHandler | null) {
  unauthorizedHandler = fn
}

export function getStoredToken(): string {
  try {
    return localStorage.getItem('qz_token') || ''
  } catch {
    return ''
  }
}

export function setStoredToken(token: string) {
  try {
    if (token) localStorage.setItem('qz_token', token)
    else localStorage.removeItem('qz_token')
  } catch {}
}

async function request<T = any>(
  path: string,
  opts: RequestInit & ApiRequestOptions = {},
  raw = false,
): Promise<T> {
  return withRequestDeadline(opts, async (signal) => {
    const { timeoutMs: _timeoutMs, ...init } = opts
    const token = getStoredToken()
    const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData
    const headers: Record<string, string> = {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...((opts.headers as Record<string, string>) || {}),
    }
    if (token) {
      headers['Authorization'] = 'Bearer ' + token
    }

    const res = await fetch(path, {
      ...init,
      signal,
      headers,
      credentials: 'include',
    })

    let body: any = null
    try {
      body = await res.json()
    } catch (err) {
      if (signal.aborted) throw signal.reason
      if (res.ok) throw err
    }

    if (!res.ok) {
      if (res.status === 401) {
        setStoredToken('')
        unauthorizedHandler?.()
        // 品牌定制：会话失效 → 独立登录页，带上当前路径登录后回来（上游是弹窗
        // 方案 → ?login=1，我们已改为 /login 路由）。已在登录页则跳过（登录
        // 接口密码错也回 401，不能引发重复跳转）；保留上游对 OAuth2 回调页
        // 与 /api/auth/me 探测的豁免。
        const h = window.location.hash
        if (
          path !== '/api/auth/me' &&
          !h.startsWith('#/oauth2/callback') &&
          !h.startsWith('#/login')
        ) {
          const cur = h.startsWith('#') ? h.slice(1) : '/'
          const safe = cur.startsWith('/') && !cur.startsWith('//') ? cur.split('?')[0] : '/'
          window.location.hash = '/login?redirect=' + encodeURIComponent(safe)
        }
      }
      const err = new Error((body && body.msg) || `请求失败 ${res.status}`) as ApiError
      err.status = res.status
      err.data = body?.data
      throw err
    }
    return raw ? (body as T) : (body?.data ?? null)
  })
}

export async function apiList<T = any>(path: string, options: ApiRequestOptions = {}): Promise<T[]> {
  const data = await request<T[]>(path, options)
  return Array.isArray(data) ? data : []
}

export function apiGet<T = any>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return request<T>(path, options)
}

export function apiGetRaw<T = any>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return request<T>(path, options, true)
}

export function apiPost<T = any>(path: string, body?: any, options: ApiRequestOptions = {}): Promise<T> {
  return request<T>(path, {
    ...options,
    method: 'POST',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

export function apiPut<T = any>(path: string, body?: any, options: ApiRequestOptions = {}): Promise<T> {
  return request<T>(path, {
    ...options,
    method: 'PUT',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
}

export function apiDelete<T = any>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  return request<T>(path, { ...options, method: 'DELETE' })
}

export function apiUpload<T = any>(path: string, formData: FormData, options: ApiRequestOptions = {}): Promise<T> {
  return request<T>(path, {
    ...options,
    method: 'POST',
    body: formData,
  })
}

export async function apiDownload(
  path: string,
  fallbackName: string,
  options: ApiRequestOptions = {},
): Promise<void> {
  return withRequestDeadline(options, async (signal) => {
    const token = getStoredToken()
    const res = await fetch(path, {
      signal,
      headers: token ? { Authorization: 'Bearer ' + token } : {},
      credentials: 'include',
    })
    if (!res.ok) {
      let msg = `请求失败 ${res.status}`
      try {
        const b = await res.json()
        if (b?.msg) msg = b.msg
      } catch {}
      const err = new Error(msg) as ApiError
      err.status = res.status
      throw err
    }
    let name = fallbackName
    const cd = res.headers.get('Content-Disposition') || ''
    const m = /filename="?([^"';]+)"?/.exec(cd)
    if (m) name = m[1]

    saveBlob(await res.blob(), name)
  })
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
