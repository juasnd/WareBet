import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authApi } from "../services/api";
import { setToken } from "../services/http";
import type { User } from "../types";
const Session = createContext<{
  user: User | null;
  loading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  refresh: () => Promise<void>;
}>({
  user: null,
  loading: true,
  login: () => {},
  logout: () => {},
  refresh: async () => {},
});
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true);
  const client = useQueryClient();
  function logout() {
    setToken("");
    sessionStorage.removeItem("warebet-session");
    setUser(null);
    client.clear();
  }
  function login(token: string, u: User) {
    setToken(token);
    sessionStorage.setItem("warebet-session", token);
    setUser(u);
  }
  async function refresh() {
    setUser(await authApi.me());
  }
  useEffect(() => {
    let alive = true;
    const t = sessionStorage.getItem("warebet-session");
    if (t) {
      try {
        const payload = JSON.parse(
          atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
        );
        if (!payload.exp || payload.exp * 1000 <= Date.now()) throw Error();
        setToken(t);
        authApi
          .me()
          .then((u) => {
            if (alive) setUser(u);
          })
          .catch(logout)
          .finally(() => {
            if (alive) setLoading(false);
          });
      } catch {
        logout();
        setLoading(false);
      }
    } else setLoading(false);
    window.addEventListener("session-expired", logout);
    return () => {
      alive = false;
      window.removeEventListener("session-expired", logout);
    };
  }, []);
  useEffect(() => {
    if (!user) return;
    const t = sessionStorage.getItem("warebet-session");
    try {
      const exp = JSON.parse(
        atob(t!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      ).exp;
      const timer = setTimeout(
        logout,
        Math.min(Math.max(0, exp * 1000 - Date.now()), 2147483647),
      );
      return () => clearTimeout(timer);
    } catch {
      logout();
    }
  }, [user]);
  return (
    <Session.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </Session.Provider>
  );
}
export const useSession = () => useContext(Session);
