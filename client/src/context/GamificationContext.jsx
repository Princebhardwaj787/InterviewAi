import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import api from "../services/api.js";
import { useAuth } from "./AuthContext.jsx";

const GamificationContext = createContext(null);

const REWARD_VISIBLE_MS = 8000;

export const GamificationProvider = ({ children }) => {
  const { user } = useAuth();
  const [gamification, setGamification] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reward, setReward] = useState(null);
  const timerRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setGamification(null);
      setError("");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await api.get("/gamification/me");
      setGamification(response.data?.data ?? null);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not load your XP profile."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const dismissReward = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setReward(null);
  }, []);

  const celebrate = useCallback(
    (payload) => {
      if (!payload) return;

      const hasReward =
        Number(payload.xpAwarded) > 0 ||
        Boolean(payload.leveledUp) ||
        (payload.newBadges?.length || 0) > 0;

      if (!hasReward) return;

      setReward({ ...payload, toastId: Date.now() });
      refresh();

      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setReward(null);
      }, REWARD_VISIBLE_MS);
    },
    [refresh]
  );

  const value = useMemo(
    () => ({
      gamification,
      loading,
      error,
      refresh,
      reward,
      celebrate,
      dismissReward,
    }),
    [gamification, loading, error, refresh, reward, celebrate, dismissReward]
  );

  return (
    <GamificationContext.Provider value={value}>
      {children}
    </GamificationContext.Provider>
  );
};

export const useGamification = () => {
  const context = useContext(GamificationContext);
  if (!context) {
    throw new Error("useGamification must be used within a GamificationProvider");
  }
  return context;
};
