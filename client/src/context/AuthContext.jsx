import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import api, { setUnauthorizedHandler, TOKEN_KEY } from "../services/api.js";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_KEY))
  );
  const skipNextLoadRef = useRef(false);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  useEffect(() => {
    let isMounted = true;

    const loadUser = async () => {
      if (skipNextLoadRef.current) {
        skipNextLoadRef.current = false;
        if (isMounted) setLoading(false);
        return;
      }

      if (!token) {
        if (isMounted) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      try {
        const response = await api.get("/auth/me");
        if (isMounted) {
          setUser(response.data?.data?.user ?? null);
        }
      } catch {
        if (isMounted) {
          localStorage.removeItem(TOKEN_KEY);
          setToken(null);
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadUser();

    return () => {
      isMounted = false;
    };
  }, [token]);

  const persistSession = useCallback((newToken, newUser) => {
    skipNextLoadRef.current = true;
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
    setUser(newUser);
    setLoading(false);
  }, []);

  const updateUser = useCallback((nextUser) => {
    if (nextUser) setUser(nextUser);
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const response = await api.post("/auth/login", { email, password });
      const { token: newToken, user: newUser } = response.data.data;
      persistSession(newToken, newUser);
      return response.data;
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ name, email, password }) => {
      const response = await api.post("/auth/register", {
        name,
        email,
        password,
      });
      const { token: newToken, user: newUser } = response.data.data;
      persistSession(newToken, newUser);
      return response.data;
    },
    [persistSession]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      register,
      logout,
      updateUser,
    }),
    [user, token, loading, login, register, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
