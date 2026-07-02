import { createContext, useContext, useEffect, useState } from "react";
import apiClient from "../api/client";
import { decodeToken, isTokenExpired } from "../utils/jwt";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("rb_token");
    if (token && !isTokenExpired(token)) {
      const decoded = decodeToken(token);
      setUser({
        username: decoded?.sub,
        role: decoded?.role || "ROLE_CLIENT",
        id: decoded?.userId ?? null,
      });
    } else {
      localStorage.removeItem("rb_token");
      localStorage.removeItem("rb_user");
    }
    setInitializing(false);
  }, []);
  async function login(username, password) {
    const response = await apiClient.post("/public/login", {
      username,
      password,
    });
    const token = response.data;
    localStorage.setItem("rb_token", token);

    const decoded = decodeToken(token);
    const profile = {
      username: decoded?.sub,
      role: decoded?.role || "ROLE_CLIENT",
      id: decoded?.userId ?? null,
    };

    localStorage.setItem("rb_user", JSON.stringify(profile));
    setUser(profile);
    return profile;
  }

  async function register(payload) {
    const response = await apiClient.post("/public/register", payload);
    return response.data;
  }

  function logout() {
    localStorage.removeItem("rb_token");
    localStorage.removeItem("rb_user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, initializing, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
