import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { useEffect, useState, lazy, Suspense } from "react";
import { MotionConfig } from "motion/react";
import { useSession } from "./context/session";
import Auth from "./pages/auth";
import Recovery from "./pages/recovery";
import Shell from "./layouts/Shell";
const Dashboard = lazy(() => import("./pages/dashboard"));
const Events = lazy(() => import("./pages/events"));
const Bets = lazy(() => import("./pages/bets"));
const UsersPage = lazy(() =>
  import("./pages/management").then((m) => ({ default: m.UsersPage })),
);
const DetailsPage = lazy(() =>
  import("./pages/management").then((m) => ({ default: m.DetailsPage })),
);
const ReportsPage = lazy(() =>
  import("./pages/management").then((m) => ({ default: m.ReportsPage })),
);
const ProfilePage = lazy(() =>
  import("./pages/management").then((m) => ({ default: m.ProfilePage })),
);
import { State } from "./components/shared";
import type { Role } from "./types";

function Guard({ roles }: { roles?: Role[] }) {
  const { user, loading } = useSession();
  if (loading) return <State loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.perfil)) {
    return (
      <section className="state">
        <h1>Acceso restringido</h1>
        <p>Tu perfil no tiene acceso a esta sección.</p>
      </section>
    );
  }
  return <Outlet />;
}

export default function App() {
  const [notice, setNotice] = useState("");
  const loc = useLocation();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (e: Event) => {
      setNotice((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = setTimeout(() => setNotice(""), 4500);
    };
    window.addEventListener("warebet-success", show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("warebet-success", show);
    };
  }, []);

  useEffect(() => {
    document.title = `WareBet · ${loc.pathname === "/" ? "Vista general" : loc.pathname.slice(1)}`;
    document.getElementById("main")?.focus();
  }, [loc.pathname]);

  const routeContent = (
    <Routes location={loc}>
      <Route path="/login" element={<Auth />} />
      <Route path="/registro" element={<Auth register />} />
      <Route path="/recuperar" element={<Recovery />} />
      <Route element={<Guard />}>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="eventos" element={<Events />} />
          <Route path="apuestas" element={<Bets />} />
          <Route
            path="mis-apuestas"
            element={<Navigate to="/apuestas" replace />}
          />
          <Route path="detalles" element={<DetailsPage />} />
          <Route path="perfil" element={<ProfilePage />} />
          <Route element={<Guard roles={["ADMIN"]} />}>
            <Route path="usuarios" element={<UsersPage />} />
          </Route>
          <Route element={<Guard roles={["ADMIN", "GESTOR"]} />}>
            <Route path="reportes" element={<ReportsPage />} />
          </Route>
          <Route
            path="*"
            element={
              <div className="state">
                <h1>Página no encontrada</h1>
                <a href="/">Volver al inicio</a>
              </div>
            }
          />
        </Route>
      </Route>
    </Routes>
  );

  return (
    <>
      <div
        className={notice ? "toast visible" : "toast"}
        role="status"
        aria-live="polite"
      >
        {notice}
      </div>
      <MotionConfig reducedMotion="user">
        <Suspense fallback={<State loading />}>{routeContent}</Suspense>
      </MotionConfig>
    </>
  );
}
