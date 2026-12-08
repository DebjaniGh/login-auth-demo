import { allow, upstream } from "../_lib/auth.js";

// GET /api/auth/me
// The browser attached the accessToken cookie by itself. We read it here on the server
// and forward it to the auth service as a Bearer token.
export default async function handler(req, res) {
  if (!allow(req, res, "GET")) return;
  res.setHeader("Cache-Control", "no-store");

  const token = req.cookies?.accessToken;
  if (!token) return res.status(401).json({ message: "Not logged in" });

  const r = await upstream("/auth/me", { token });
  if (!r.ok) {
    // Treat any "bad token" answer as a plain 401 so the client knows to try /refresh.
    const status = r.status === 401 || r.status === 403 ? 401 : r.status;
    return res
      .status(status)
      .json({ message: r.data.message || "Request failed" });
  }
  res.status(200).json(r.data);
}
