import { ACCESS_MINUTES, allow, clearAuthCookies, setAuthCookies, upstream } from '../_lib/auth.js'

// POST /api/auth/refresh
// Only this URL receives the refreshToken cookie (see REFRESH_PATH in _lib/auth.js).
// Trades it for a new access token and sets fresh cookies.
export default async function handler(req, res) {
  if (!allow(req, res, 'POST')) return
  res.setHeader('Cache-Control', 'no-store')

  const refreshToken = req.cookies?.refreshToken
  if (!refreshToken) return res.status(401).json({ message: 'No refresh token' })

  const r = await upstream('/auth/refresh', {
    method: 'POST',
    body: { refreshToken, expiresInMins: ACCESS_MINUTES },
  })
  if (!r.ok) {
    clearAuthCookies(req, res) // refresh token is dead, so remove both cookies
    return res.status(401).json({ message: r.data.message || 'Session expired' })
  }

  setAuthCookies(req, res, {
    accessToken: r.data.accessToken,
    refreshToken: r.data.refreshToken || refreshToken,
  })
  res.status(200).json({ ok: true })
}
