import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { setAccessToken, setUnauthorizedHandler } from "../api/tokenStore";
import { loginRequest, logoutRequest, refreshRequest } from "../api/auth";
import { getMe } from "../api/users";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const clearAuth = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearAuth);
  }, [clearAuth]);

  useEffect(() => {
    // On every fresh page load, try the httpOnly refresh cookie before
    // giving up - this is the only thing that lets a reload survive
    // without the access token ever touching browser storage.
    (async () => {
      try {
        const { accessToken } = await refreshRequest();
        setAccessToken(accessToken);
        const profile = await getMe();
        setUser(profile);
      } catch {
        clearAuth();
      } finally {
        setInitializing(false);
      }
    })();
  }, [clearAuth]);

  const login = useCallback(async (universityEmail, password) => {
    const { accessToken, user: loggedInUser } = await loginRequest({ universityEmail, password });
    setAccessToken(accessToken);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearAuth();
    }
  }, [clearAuth]);

  return (
    <AuthContext.Provider value={{ user, initializing, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
