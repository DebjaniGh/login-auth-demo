# Auth demo (React + Vite + Vercel functions)

demo here - https://login-auth-demo.vercel.app/

Login, staying logged in, a protected page, automatic token refresh and logout, using
**HttpOnly cookies** like a real app. The identity provider is the public
[DummyJSON](https://dummyjson.com/docs/auth) API; a few small serverless functions in `/api` sit between
your React app and DummyJSON.

**Test account:** `emilys` / `emilyspass`

```bash
npm install
npm run dev      # http://localhost:5173  (the /api functions run locally too)
npm run build    # frontend build into dist/
```

---

## Why a server is needed for HttpOnly cookies

An **HttpOnly cookie** is a cookie that JavaScript cannot read or write. Only the server can create it,
using a `Set-Cookie` response header. So a React-only app cannot use them, and cookies from `dummyjson.com`
would be "third-party" cookies on your Vercel domain, which browsers increasingly block.

'`dummyjson.com` does NOT send HttpOnly cookie, but for this demo app using HttpOnly cookie, I have created serverless functions in \*_my own"" `/api/_`(same domain). Those functions call DummyJSON for this app and set the cookies. The browser talks only to`/api/\*`.

```
React app                 your /api (Vercel functions)             DummyJSON
   |  POST /api/auth/login  --->  |  POST /auth/login  ----------->  |
   |                              |  <-- user + accessToken + refreshToken
   |  <-- profile only            |
   |      + Set-Cookie accessToken (HttpOnly)
   |      + Set-Cookie refreshToken (HttpOnly)
   |
   |  GET /api/auth/me  (browser adds the cookie by itself) --->  |  GET /auth/me + Bearer token --> |
```

The React code never sees a token. A script injected into your page (XSS) cannot steal them either.

## The concepts explored here:

**Authentication**: proving who you are (username + password).

**Access token**: short-lived proof of login (30 min). Sent with each request for private data.

**Refresh token**: long-lived (7 days here), only used to get a new access token, so you don't retype your password.

**Cookie flags used** (see `api/_lib/auth.js`):

| Flag                               | Meaning                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| `HttpOnly`                         | JavaScript cannot read it, so XSS can't steal the token                               |
| `Secure`                           | Only sent over https (added automatically on Vercel)                                  |
| `SameSite=Strict`                  | Never sent on requests started by other websites, which blocks CSRF                   |
| `Path=/api` (access)               | Browser only sends it to `/api/*`                                                     |
| `Path=/api/auth/refresh` (refresh) | The refresh token is sent to **one** URL only, so it is exposed as little as possible |
| `Max-Age`                          | Browser deletes it after this many seconds                                            |

### The flows

```
LOGIN       POST /api/auth/login {username, password}
            -> server verifies with DummyJSON, replies with profile + 2 Set-Cookie headers

PRIVATE     GET /api/auth/me          (browser attaches accessToken cookie)
            -> server forwards it to DummyJSON as "Authorization: Bearer ..."

EXPIRED     GET /api/auth/me -> 401
            POST /api/auth/refresh    (browser attaches refreshToken cookie)
            -> server gets new tokens, sets new cookies
            retry GET /api/auth/me -> 200            (all automatic, see authRequest)

PAGE LOAD   JS cannot see HttpOnly cookies, so it simply asks GET /api/auth/me.
            200 = logged in. 401 = try refresh. Still 401 = logged out.

LOGOUT      POST /api/auth/logout
            -> server replies with Set-Cookie ... Max-Age=0 for both cookies (deletes them)
            Only the server can delete an HttpOnly cookie, so logout needs a server call.
```

**Protected route**: if you are logged out and click "Profile", you get the login form, then Profile after login (`needsLogin` in `src/App.jsx`).

**Auth context**: `src/AuthContext.jsx` holds the user and exposes `login`, `logout`, `authRequest` to all components.

**Single refresh**: if several requests get a 401 at once, they share one `/refresh` call.

## Where to look

| File                  | What it shows                                             |
| --------------------- | --------------------------------------------------------- |
| `api/_lib/auth.js`    | Cookie creation/deletion, calling DummyJSON               |
| `api/auth/login.js`   | Verify password, set cookies, return only the profile     |
| `api/auth/me.js`      | Read the access cookie, fetch the private data            |
| `api/auth/refresh.js` | Read refresh cookie, set new cookies                      |
| `api/auth/logout.js`  | Delete cookies                                            |
| `src/api.js`          | Client fetch calls (no tokens anywhere)                   |
| `src/AuthContext.jsx` | Session state, restore on load, automatic refresh + retry |
| `vite.config.js`      | Runs `/api` functions during `npm run dev`                |

## Good to know

**Not Express.** The files in `api/` are Vercel-style serverless functions: each exports one
`handler(req, res)` and the file path becomes the URL (`api/auth/login.js` -> `POST /api/auth/login`).
There is no `app.listen()` or router. `req.body`, `req.cookies` and `res.status().json()` look like Express
but are provided by Vercel (and by the `devApi()` plugin in `vite.config.js` during `npm run dev`).

**Where the cookies come from and go.** `login.js` calls `setAuthCookies()`, which writes the `Set-Cookie`
headers. The browser stores them and attaches them automatically to later `/api` calls. `me.js` reads
`req.cookies.accessToken`; the React code never passes a token.

**Where `Authorization: Bearer <token>` is added.** Only in `upstream()` in `api/_lib/auth.js`, and only when
a `token` is passed. `me.js` is the only caller that passes one. `login.js` and `refresh.js` send credentials
or the refresh token in the request body instead.

**`credentials: 'same-origin'`** (in `src/api.js`) is enough because the React app and `/api` share one
domain. If the API lived on a different origin we would need `credentials: 'include'`, CORS with
`Access-Control-Allow-Credentials: true` and a specific allowed origin, and probably `SameSite=None; Secure`.

**Route guards are not security.** The `needsLogin` check in `App.jsx` only hides UI. The real check is the
401 from the server when the cookie is missing or invalid.

Try it: log in, then open DevTools > Application > Cookies to see the HttpOnly cookies. In the Network tab you can
delete the `accessToken` cookie by hand, click "Reload profile", and watch a `/refresh` call happen before the retry.

## Still not covered (what a bigger real app would add)

- **Real user database and password hashing** (DummyJSON is a fake service with fake users).
- **Revoking tokens on logout** server-side (here logout only deletes cookies; a copied access token would work until it expires).
- **Rotating refresh tokens and detecting reuse**, rate-limiting login attempts, and a CSRF token if you ever need `SameSite=None`.
- **A real router** (e.g. React Router) instead of the simple page switch used here.
