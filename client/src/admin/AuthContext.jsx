import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { adminApi } from './api.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi
      .me()
      .then((d) => setUser(d?.user ?? null))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    await adminApi.login(email, password);
    const d = await adminApi.me();
    setUser(d?.user ?? null);
  }, []);

  const logout = useCallback(async () => {
    await adminApi.logout();
    setUser(null);
  }, []);

  return (
    <AuthCtx.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  return useContext(AuthCtx);
}

