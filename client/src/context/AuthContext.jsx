import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { TOKEN_KEY } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [trainerProfileId, setTrainerProfileId] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const applySession = useCallback((data) => {
    if (data.token) localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    setTrainerProfileId(data.trainerProfileId || null);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    setTrainerProfileId(null);
  }, []);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    api
      .get('/auth/me')
      .then(({ data }) => applySession(data))
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [applySession, logout]);

  useEffect(() => {
    window.addEventListener('kinora:logout', logout);
    return () => window.removeEventListener('kinora:logout', logout);
  }, [logout]);

  const value = useMemo(
    () => ({
      user,
      trainerProfileId,
      loading,
      isTrainer: user?.role === 'trainer',
      isMember: user?.role === 'user',
      async login(email, password) {
        const { data } = await api.post('/auth/login', { email, password });
        applySession(data);
        return data.user;
      },
      async register(payload) {
        const { data } = await api.post('/auth/register', payload);
        applySession(data);
        return data.user;
      },
      async updateProfile(payload) {
        const { data } = await api.put('/auth/me', payload);
        setUser(data.user);
        return data.user;
      },
      /** Uploads a profile photo; it is saved on the account right away. */
      async uploadAvatar(file) {
        const body = new FormData();
        body.append('file', file);
        const { data } = await api.post('/users/me/avatar', body);
        setUser(data.user);
        return data.user;
      },
      logout,
    }),
    [user, trainerProfileId, loading, applySession, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
