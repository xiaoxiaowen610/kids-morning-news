export interface ProxyFetchOptions {
  method?: 'GET' | 'POST'
  headers?: Record<string, string>
  body?: string
  signal?: AbortSignal
  useLocalProxy?: boolean
}

let proxyAvailableCache: boolean | null = null

export async function checkLocalProxyHealth(): Promise<boolean> {
  try {
    const res = await fetch('/api/proxy/health', { method: 'GET' })
    if (!res.ok) {
      proxyAvailableCache = false
      return false
    }
    const json = (await res.json()) as { ok?: boolean }
    proxyAvailableCache = Boolean(json?.ok)
    return proxyAvailableCache
  } catch {
    proxyAvailableCache = false
    return false
  }
}

export async function smartFetch(
  targetUrl: string,
  options: ProxyFetchOptions = {},
): Promise<Response> {
  const { method = 'GET', headers = {}, body, signal, useLocalProxy = true } = options

  if (useLocalProxy && proxyAvailableCache !== false) {
    const proxyHeaders: Record<string, string> = {
      'x-proxy-target': targetUrl,
    }
    if (Object.keys(headers).length > 0) {
      proxyHeaders['x-proxy-headers'] = JSON.stringify(headers)
    }
    if (headers['Content-Type']) {
      proxyHeaders['Content-Type'] = headers['Content-Type']
    }

    const res = await fetch('/api/proxy', {
      method,
      headers: proxyHeaders,
      body,
      signal,
    })

    // If running on a pure static host without Vite middleware, fall back cleanly to direct fetch
    if (res.status === 404 && !res.headers.get('x-proxied-by')) {
      proxyAvailableCache = false
    } else {
      proxyAvailableCache = true
      return res
    }
  }

  return fetch(targetUrl, {
    method,
    headers,
    body,
    signal,
  })
}
