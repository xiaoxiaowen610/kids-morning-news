import type { IncomingMessage, ServerResponse } from 'node:http'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

function readBodyBuffer(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer | string) => {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

async function handleApiProxy(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.url === '/api/proxy/health') {
    res.statusCode = 200
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ ok: true, mode: 'vite-local-proxy' }))
    return
  }

  const targetRaw = req.headers['x-proxy-target']
  const targetUrl = Array.isArray(targetRaw) ? targetRaw[0] : targetRaw
  if (!targetUrl) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Missing x-proxy-target header' }))
    return
  }

  let parsedUrl: URL
  try {
    parsedUrl = new URL(targetUrl)
    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      throw new Error('Only http/https targets are supported')
    }
  } catch (err) {
    res.statusCode = 400
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Invalid target URL' }))
    return
  }

  const method = (req.method || 'GET').toUpperCase()
  const forwardHeaders = new Headers()
  const rawForwardHeaders = req.headers['x-proxy-headers']
  const forwardHeadersText = Array.isArray(rawForwardHeaders) ? rawForwardHeaders[0] : rawForwardHeaders
  if (forwardHeadersText) {
    try {
      const parsed = JSON.parse(forwardHeadersText) as Record<string, string>
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === 'string' && value.length > 0) {
          forwardHeaders.set(key, value)
        }
      }
    } catch {
      // Ignore malformed custom header JSON
    }
  }

  const contentType = req.headers['content-type']
  if (contentType && !forwardHeaders.has('content-type')) {
    forwardHeaders.set('content-type', Array.isArray(contentType) ? contentType[0] : contentType)
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30000)

  try {
    const body = method === 'GET' || method === 'HEAD' ? undefined : await readBodyBuffer(req)
    const upstream = await fetch(parsedUrl.toString(), {
      method,
      headers: forwardHeaders,
      body: body && body.length > 0 ? new Uint8Array(body) : undefined,
      signal: controller.signal,
    })

    res.statusCode = upstream.status
    const upstreamType = upstream.headers.get('content-type')
    if (upstreamType) {
      res.setHeader('Content-Type', upstreamType)
    }
    res.setHeader('X-Proxied-By', 'kids-morning-news-vite')
    const buf = Buffer.from(await upstream.arrayBuffer())
    res.end(buf)
  } catch (err) {
    res.statusCode = 502
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    const message = err instanceof Error ? err.message : 'Upstream request failed'
    res.end(JSON.stringify({ error: `代理转发失败：${message}` }))
  } finally {
    clearTimeout(timeout)
  }
}

type ConnectRequest = IncomingMessage & { originalUrl?: string }

function localApiProxyPlugin(): Plugin {
  const attach = (middlewares: {
    use: (path: string, fn: (req: ConnectRequest, res: ServerResponse, next: () => void) => void) => void
  }) => {
    middlewares.use('/api/proxy', (req, res, next) => {
      const originalUrl = req.originalUrl || req.url || ''
      if (!originalUrl.startsWith('/api/proxy')) {
        next()
        return
      }
      req.url = originalUrl
      void handleApiProxy(req, res)
    })
  }

  return {
    name: 'kids-morning-news-local-api-proxy',
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiProxyPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5174,
  },
})
