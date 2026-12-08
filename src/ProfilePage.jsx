import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { meRequest } from "./api";

// This is the "protected" page: it only makes sense when logged in,
// and it fetches private data. The browser sends the access cookie automatically.
export default function ProfilePage() {
  const { authRequest } = useAuth();
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  // authRequest retries through /refresh if the access cookie has expired.
  useEffect(() => {
    let cancelled = false;
    authRequest(meRequest)
      .then((data) => {
        if (cancelled) return;
        setMe(data);
        setError("");
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [authRequest, reloadKey]);

  function load() {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  }

  return (
    <div className="card">
      <h2>Your profile (protected)</h2>
      {loading && <p>Loading from /api/auth/me…</p>}
      {error && <p className="error">{error}</p>}
      {me && !loading && (
        <div className="profile">
          <img src={me.image} alt="" width="72" height="72" />
          <div>
            <strong>
              {me.firstName} {me.lastName}
            </strong>
            <div>@{me.username}</div>
            <div>{me.email}</div>
          </div>
        </div>
      )}

      <div className="row">
        <button className="secondary" onClick={load}>
          Reload profile
        </button>
      </div>
    </div>
  );
}
