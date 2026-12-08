import {
  ACCESS_MINUTES,
  allow,
  setAuthCookies,
  upstream,
} from "../_lib/auth.js";

// POST /api/auth/login   body: { username, password }
// Checks the password with the auth service, then puts the tokens in HttpOnly cookies.
// The tokens are NOT returned to the browser's JavaScript, only the user's profile.
export default async function handler(req, res) {
  if (!allow(req, res, "POST")) return; // reject anything that is NOT a POST

  const { username, password } = req.body || {}; // read input

  if (!username || !password) {
    return res
      .status(400)
      .json({ message: "Username and password are required" });
  }

  // call the real auth service which is the
  // dummyjson api using upstream() helper method
  const r = await upstream("/auth/login", {
    method: "POST",
    body: { username, password, expiresInMins: ACCESS_MINUTES },
  });
  if (!r.ok)
    return res
      .status(r.status)
      .json({ message: r.data.message || "Login failed" });

  // separate tokens from profile data
  const { accessToken, refreshToken, ...user } = r.data;

  // set the cookies
  setAuthCookies(req, res, { accessToken, refreshToken });

  // only send the profile data  i.e "user"; tokens don't appear in json
  res.status(200).json(user);
}
