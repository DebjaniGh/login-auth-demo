// The browser only talks to OUR OWN server (/api/auth/*), same domain as the page.
// It never sees an access or refresh token: those live in HttpOnly cookies, and the
// browser attaches them to these requests automatically.
async function request(path, options = {}) {
  const res = await fetch("/api/auth" + path, {
    ...options,
    credentials: "same-origin", // send cookies to our own domain
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || `Request failed (${res.status})`);
    err.status = res.status; // 401 = "not logged in / token not accepted"
    throw err;
  }
  return data;
}

export const loginRequest = (username, password) =>
  request("/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });

export const meRequest = () => request("/me");
export const refreshRequest = () => request("/refresh", { method: "POST" });
export const logoutRequest = () => request("/logout", { method: "POST" });
