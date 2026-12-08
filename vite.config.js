import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// On Vercel, every file in /api becomes a serverless function automatically.
// This plugin does the same thing for `npm run dev`, so the same code runs locally.
function devApi() {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const route = new URL(req.url, 'http://localhost').pathname.replace(/\/$/, '')
        if (!route.startsWith('/api/')) return next()

        const file = path.join(server.config.root, route + '.js')
        if (route.includes('/_') || !fs.existsSync(file)) {
          res.statusCode = 404
          res.setHeader('Content-Type', 'application/json')
          return res.end('{"message":"Not found"}')
        }

        // Add the same conveniences Vercel gives its functions: req.cookies, req.body, res.status().json()
        req.cookies = Object.fromEntries(
          (req.headers.cookie || '')
            .split(';')
            .filter(Boolean)
            .map((c) => {
              const i = c.indexOf('=')
              return [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1).trim())]
            }),
        )
        let raw = ''
        for await (const chunk of req) raw += chunk
        try {
          req.body = raw ? JSON.parse(raw) : {}
        } catch {
          req.body = {}
        }
        res.status = (code) => {
          res.statusCode = code
          return res
        }
        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(data))
        }

        try {
          const mod = await server.ssrLoadModule(route + '.js')
          await mod.default(req, res)
        } catch (err) {
          console.error(err)
          if (!res.headersSent) res.status(500).json({ message: 'Server error' })
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), devApi()],
})
