import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { loginRequest, logoutRequest, meRequest, refreshRequest } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // 'loading' = asking the server if we have a session, 'in' = logged in, 'out' = logged out
  // We can't look for a cookie ourselves (HttpOnly hides it), so we must ask the server.
  const [status, setStatus] = useState("loading");

  const started = useRef(false);
  const refreshing = useRef(null);

  // ---- REFRESH: server swaps the refresh cookie for new cookies ----
  // If several requests fail at once they share ONE refresh call (refresh tokens may be single-use).
  const refresh = useCallback(() => {
    if (!refreshing.current) {
      refreshing.current = refreshRequest().finally(() => {
        refreshing.current = null;
      });
    }
    return refreshing.current;
  }, []);

  // ---- AUTHENTICATED REQUEST: call it; if the server says 401, refresh once and retry ----
  const authRequest = useCallback(
    async (requestFn) => {
      try {
        return await requestFn();
      } catch (err) {
        if (err.status !== 401) throw err;
        try {
          await refresh();
          return await requestFn();
        } catch {
          // Refresh failed too, so there is no session.
          setUser(null);
          setStatus("out");
          throw new Error("Session expired. Please log in again.");
        }
      }
    },
    [refresh],
  );

  // ---- LOGIN: server checks the password and sets the cookies. We only get the profile back ----
  const login = useCallback(async (username, password) => {
    const profile = await loginRequest(username, password);
    setUser(profile);
    setStatus("in");
  }, []);

  // ---- LOGOUT: only the server can delete HttpOnly cookies ----
  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Network problem: still clear the local state below.
    }
    setUser(null);
    setStatus("out");
  }, []);

  // ---- ON PAGE LOAD: restore the session if the cookies are still good ----
  useEffect(() => {
    if (started.current) return; // React StrictMode runs effects twice in dev
    started.current = true;
    authRequest(meRequest)
      .then((me) => {
        setUser(me);
        setStatus("in");
      })
      .catch(() => {
        setStatus("out");
      });
  }, [authRequest]);

  const value = { user, status, login, logout, authRequest };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
