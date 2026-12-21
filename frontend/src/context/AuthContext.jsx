import React, { createContext, useContext, useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { currentSession, sessionWarning } from "../api/axios.js";
import { logout, login, register } from "../utils/services/authService.js";

export const STAFF_ROLES = ["ADMIN", "MANAGEMENT"];

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(currentSession);
  const [warning, setWarning] = useState(sessionWarning);
  const { key } = useLocation();
  const [signedOutKey, setSignedOutKey] = useState(null);

  useEffect(() => {
    const update = () => {
      setUser(currentSession());
      setWarning(sessionWarning());
    };
    window.addEventListener("footpass-session", update);
    
    return () => window.removeEventListener("footpass-session", update);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        warning,
        login,
        register,
        logout: () => {
          // Explicit sign-out must not send the next account back to this page.
          setSignedOutKey(key);
          return logout();
        },
        signedOutKey,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
