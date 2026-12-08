// Shared helpers for the serverless functions in /api.
// These run on the SERVER (Vercel), never in the browser.

// The real auth service. Overridable so tests can point at a fake one.
const UPSTREAM = process.env.AUTH_API_URL || 'https://dummyjson.com'

export const ACCESS_MINUTES = 30
const REFRESH_DAYS = 7

// Build one Set-Cookie header value.
//  HttpOnly        -> JavaScript in the page can NOT read this cookie (blocks token theft via XSS)
//  Secure          -> only sent over https
//  SameSite=Strict -> never sent on requests started by other websites (blocks CSRF)
//  Path            -> the browser only sends the cookie to URLs under this path
function cookie(name, value, { path, maxAge, secure }) {
  return [
    `${name}=${value}`,
    `Path=${path}`,
    `Max-Age=${maxAge}`,
    'HttpOnly',
    'SameSite=Strict',
    secure ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ')
}

// Vercel sits behind a proxy and tells us the original protocol in this header.
const isSecure = (req) => req.headers['x-forwarded-proto'] === 'https'

const ACCESS_PATH = '/api' // sent to every /api call
const REFRESH_PATH = '/api/auth/refresh' // sent ONLY to the refresh endpoint

export function setAuthCookies(req, res, { accessToken, refreshToken }) {
  const secure = isSecure(req)
  res.setHeader('Set-Cookie', [
    cookie('accessToken', accessToken, { path: ACCESS_PATH, maxAge: ACCESS_MINUTES * 60, secure }),
    cookie('refreshToken', refreshToken, { path: REFRESH_PATH, maxAge: REFRESH_DAYS * 86400, secure }),
  ])
}

// To delete a cookie you set it again, empty, with Max-Age=0 and the SAME path.
export function clearAuthCookies(req, res) {
  const secure = isSecure(req)
  res.setHeader('Set-Cookie', [
    cookie('accessToken', '', { path: ACCESS_PATH, maxAge: 0, secure }),
    cookie('refreshToken', '', { path: REFRESH_PATH, maxAge: 0, secure }),
  ])
}

// Call the real auth service. Never throws: network problems become a 502.
export async function upstream(path, { method = 'GET', token, body } = {}) {
  try {
    const r = await fetch(UPSTREAM + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    })
    const data = await r.json().catch(() => ({}))
    return { ok: r.ok, status: r.status, data }
  } catch {
    return { ok: false, status: 502, data: { message: 'Auth service unreachable' } }
  }
}

// Reject wrong HTTP methods. Returns true if the request may continue.
export function allow(req, res, method) {
  if (req.method === method) return true
  res.setHeader('Allow', method)
  res.status(405).json({ message: 'Method not allowed' })
  return false
}
