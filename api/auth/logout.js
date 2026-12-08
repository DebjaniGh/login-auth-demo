import { allow, clearAuthCookies } from "../_lib/auth.js";

// POST /api/auth/logout
// Only the server can delete an HttpOnly cookie, so logout MUST be a server call.
export default function handler(req, res) {
  if (!allow(req, res, "POST")) return;
  clearAuthCookies(req, res);
  res.status(200).json({ ok: true });
}
