import { NavLink, Outlet, Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Trophy,
  Ticket,
  Users,
  ChartNoAxesCombined,
  LogOut,
  Menu,
  X,
  List,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import { authApi } from "../services/api";
import { API_URL } from "../services/http";
import { useSession } from "../context/session";
import type { SportEvent } from "../types";

type NavItem = {
  to: string;
  id: string;
  text: string;
  icon: LucideIcon;
};

const roleLabel = (perfil?: string) =>
  perfil === "APOSTADOR"
    ? "Apostador"
    : perfil === "GESTOR"
      ? "Gestor deportivo"
      : "Administrador";

function SidebarLink({
  item,
  onNavigate,
}: {
  item: NavItem;
  onNavigate: () => void;
}) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      className="sidebar-link"
      data-tooltip={item.text}
      onClick={onNavigate}
    >
      {({ isActive }) => (
        <>
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
          <span className="sidebar-link-label">{item.text}</span>
          {isActive && (
            <motion.span
              className="nav-active-indicator"
              layoutId="nav-active-indicator"
              transition={{ type: "spring", stiffness: 520, damping: 36 }}
              aria-hidden="true"
            />
          )}
        </>
      )}
    </NavLink>
  );
}

export default function Shell() {
  const { user, logout } = useSession();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const qc = useQueryClient();
  const menu = useQuery({ queryKey: ["menu"], queryFn: authApi.menu });

  useEffect(() => {
    const socket = io(API_URL || window.location.origin, {
      reconnectionAttempts: 5,
    });
    socket.on("odds:updated", ({ evento }: { evento: SportEvent }) => {
      qc.setQueriesData<SportEvent[]>({ queryKey: ["eventos"] }, (old) =>
        old?.map((e) => (e.id_evento === evento.id_evento ? evento : e)),
      );
    });
    return () => {
      socket.disconnect();
    };
  }, [qc]);

  const platformNav: NavItem[] = [
    { to: "/", id: "dashboard", text: "Vista general", icon: LayoutDashboard },
    { to: "/eventos", id: "eventos", text: "Eventos deportivos", icon: Trophy },
    {
      to: "/apuestas",
      id: user?.perfil === "APOSTADOR" ? "mis-apuestas" : "apuestas",
      text: user?.perfil === "APOSTADOR" ? "Mis apuestas" : "Apuestas",
      icon: Ticket,
    },
    {
      to: "/detalles",
      id: "detalles",
      text: "Detalles de apuestas",
      icon: List,
    },
  ];
  const managementNav: NavItem[] = [
    ...(user?.perfil === "ADMIN"
      ? [{ to: "/usuarios", id: "usuarios", text: "Usuarios", icon: Users }]
      : []),
    ...(user?.perfil !== "APOSTADOR"
      ? [
          {
            to: "/reportes",
            id: "reportes",
            text: "Reportes",
            icon: ChartNoAxesCombined,
          },
        ]
      : []),
  ];
  const visible = (items: NavItem[]) =>
    items.filter(
      (item) =>
        !menu.data ||
        menu.data.opciones.some(
          (option) => option.id === item.id && option.visible,
        ),
    );
  const navigate = () => setOpen(false);

  return (
    <div className="app-shell">
      <a className="skip" href="#main">
        Saltar al contenido
      </a>
      <aside
        className={`sidebar ${collapsed ? "is-collapsed" : ""} ${open ? "is-open" : ""}`}
      >
        <div className="sidebar-brand-row">
          <Link to="/" className="brand" aria-label="WareBet, vista general">
            <span className="brand-mark">W</span>
            <span className="brand-word">warebet</span>
            <span className="brand-dot">.</span>
          </Link>
          <button
            className="icon-button collapse-toggle"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={
              collapsed ? "Expandir navegación" : "Contraer navegación"
            }
            aria-expanded={!collapsed}
            title={collapsed ? "Expandir navegación" : "Contraer navegación"}
          >
            {collapsed ? (
              <PanelLeftOpen size={17} />
            ) : (
              <PanelLeftClose size={17} />
            )}
          </button>
        </div>
        <button
          className="icon-button mobile-close"
          onClick={() => setOpen(false)}
          aria-label="Cerrar navegación"
        >
          <X size={19} />
        </button>

        <div className="sidebar-nav-scroll">
          <p className="nav-label">Plataforma</p>
          <nav className="sidebar-nav" aria-label="Plataforma">
            {visible(platformNav).map((item) => (
              <SidebarLink key={item.to} item={item} onNavigate={navigate} />
            ))}
          </nav>

          {!!visible(managementNav).length && (
            <>
              <p className="nav-label nav-label-secondary">Gestión</p>
              <nav className="sidebar-nav" aria-label="Gestión">
                {visible(managementNav).map((item) => (
                  <SidebarLink
                    key={item.to}
                    item={item}
                    onNavigate={navigate}
                  />
                ))}
              </nav>
            </>
          )}
        </div>

        <div className="sidebar-foot">
          <Link
            to="/perfil"
            className="sidebar-user"
            onClick={navigate}
            data-tooltip="Mi perfil"
          >
            <span className="avatar" aria-hidden="true">
              {user?.nombre?.trim()?.[0]?.toUpperCase() || "W"}
            </span>
            <span className="sidebar-user-copy">
              <strong>{user?.nombre || "Usuario WareBet"}</strong>
              <small>{roleLabel(user?.perfil)}</small>
            </span>
          </Link>
          <button className="logout" onClick={logout} title="Cerrar sesión">
            <LogOut size={17} strokeWidth={1.8} aria-hidden="true" />
            <span className="sidebar-link-label">Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {open && (
        <button
          className="nav-scrim"
          aria-label="Cerrar navegación"
          onClick={() => setOpen(false)}
        />
      )}

      <div className="workspace-main">
        <button
          className="icon-button mobile-menu"
          aria-label="Abrir navegación"
          onClick={() => setOpen(true)}
        >
          <Menu size={20} />
        </button>
        <main id="main" tabIndex={-1}>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={`${location.pathname}${location.search}`}
              className="content-transition"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{
                opacity: 0,
                y: -4,
                transition: { duration: 0.12, ease: [0.4, 0, 1, 1] },
              }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
