import { useState } from "react";
import { AuthProvider, useAuth } from "./AuthContext";
import LoginPage from "./LoginPage";
import ProfilePage from "./ProfilePage";
import "./App.css";

function Shell() {
  const { status, user, logout } = useAuth();
  const [page, setPage] = useState("home");
  const [after, setAfter] = useState("home"); // where to go once login succeeds

  function go(target) {
    setPage(target);
  }

  // ---- PROTECTED ROUTE: profile needs a logged-in user, otherwise show login ----
  const needsLogin = page === "profile" && status !== "in";
  const view = needsLogin ? "login" : page;

  function openProfile() {
    setAfter("profile");
    go("profile");
  }

  return (
    <div className="layout">
      <div className="main">
        <header>
          <h1>Auth demo</h1>
          <nav>
            <button className="link" onClick={() => go("home")}>
              Home (public)
            </button>
            <button className="link" onClick={openProfile}>
              Profile (protected)
            </button>
            {status === "in" ? (
              <button onClick={logout}>Log out ({user?.username})</button>
            ) : (
              <button onClick={() => go("login")}>Log in</button>
            )}
          </nav>
        </header>

        {status === "loading" && (
          <div className="card">Checking for a saved session…</div>
        )}

        {status !== "loading" && view === "home" && (
          <div className="card">
            <h2>Home</h2>
            <p>This page is public. Anyone can see it.</p>
            <p>
              {status === "in"
                ? `You are logged in as ${user.firstName}. Refresh the browser tab: you stay logged in.`
                : 'You are logged out. Click "Profile (protected)" and you will be sent to the login form.'}
            </p>
          </div>
        )}

        {status !== "loading" &&
          view === "login" &&
          (status === "in" ? (
            <div className="card">You are already logged in.</div>
          ) : (
            <LoginPage
              message={needsLogin ? "You need to log in to see that page." : ""}
              onSuccess={() => go(after)}
            />
          ))}

        {status === "in" && view === "profile" && <ProfilePage />}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
