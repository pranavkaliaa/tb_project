// src/context/AuthContext.jsx
import React, { createContext, useEffect, useState } from "react";
import { getProfile } from "../services/api";

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(
    !!localStorage.getItem("jwt_token")
  );
  const [userRole, setUserRole] = useState(
    localStorage.getItem("user_role")
  );
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  /* =========================
     LOGIN
  ========================== */
  const setAuthData = (token, role) => {
    // 🔥 IMPORTANT: clear previous user (prevents cross-account leak)
    localStorage.removeItem("auth_user");

    localStorage.setItem("jwt_token", token);
    localStorage.setItem("user_role", role);

    setIsAuthenticated(true);
    setUserRole(role);

    // profile will be fetched fresh
    fetchProfile();
  };

  /* =========================
     LOGOUT
  ========================== */
  const clearAuthData = () => {
    localStorage.removeItem("jwt_token");
    localStorage.removeItem("user_role");
    localStorage.removeItem("auth_user");

    setIsAuthenticated(false);
    setUserRole(null);
    setUser(null);
  };

  /* =========================
     FETCH PROFILE (ONCE)
  ========================== */
  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await getProfile();

      setUser(res.data);

      // cache for fast reload UI (not source of truth)
      localStorage.setItem("auth_user", JSON.stringify(res.data));
    } catch (err) {
      console.error("Profile fetch failed", err);
      clearAuthData();
    } finally {
      setLoading(false);
    }
  };

  /* =========================
     APP START
  ========================== */
  useEffect(() => {
    const token = localStorage.getItem("jwt_token");

    if (token) {
      fetchProfile(); // 🔥 always fetch per token
    } else {
      setLoading(false);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        userRole,
        user,
        loading,
        setAuthData,
        clearAuthData,
        fetchProfile,
        setUser,
        setIsAuthenticated // 🔥 required for settings update
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
