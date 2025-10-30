// src/context/AuthContext.jsx
import React, { createContext, useState, useEffect } from 'react';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(!!localStorage.getItem('jwt_token'));
const [userRole, setUserRole] = useState(localStorage.getItem('user_role') || null);
  const [loading, setLoading] = useState(false); // Added loading state for clarity
  const setAuthData = (token, role) => {
    localStorage.setItem('jwt_token', token);
    localStorage.setItem('user_role', role);
    setIsAuthenticated(true);
    setUserRole(role);
  };

  // Function to clear all auth states on logout
  const clearAuthData = () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('user_role');
    setIsAuthenticated(false);
    setUserRole(null);
  };

  // Helper function to check if the user has any of the allowed roles
  const hasRole = (allowedRoles) => {
    if (!allowedRoles || allowedRoles.length === 0) {
      return true; // No roles specified means access is granted to any authenticated user
    }
    return allowedRoles.includes(userRole);
  };

  useEffect(() => {
    // Sync state if token exists on initial load
    if (localStorage.getItem('jwt_token') && !isAuthenticated) {
        setIsAuthenticated(true);
    }
    if (localStorage.getItem('user_role') && !userRole) {
        setUserRole(localStorage.getItem('user_role'));
    }

    // Optional: Listen for storage changes
    const handleStorageChange = () => {
      setIsAuthenticated(!!localStorage.getItem('jwt_token'));
      setUserRole(localStorage.getItem('user_role'));
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [isAuthenticated, userRole]);

  return (
    <AuthContext.Provider 
      value={{ 
        isAuthenticated, 
        setIsAuthenticated, 
        userRole, 
        setAuthData, 
        clearAuthData, 
        hasRole,
        loading 
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};