import { Link, useNavigate, Navigate, useLocation } from "react-router-dom";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { DataForm } from "../components/forms";
import { authApi } from "../services/api";
import { useSession } from "../context/session";
export default function Auth({ register = false }: { register?: boolean }) {
  const { user, login } = useSession();
  const go = useNavigate();
  const location = useLocation();
  const registeredEmail =
    !register && typeof location.state?.registeredEmail === "string"
      ? location.state.registeredEmail
      : "";
  const recoveredEmail =
    !register && typeof location.state?.recoveredEmail === "string"
      ? location.state.recoveredEmail
      : "";
  if (user) return <Navigate to="/" replace />;
  return (
    <main className="auth-page">
      <section className="auth-story">
        <Link to="/login" className="brand">
          <span className="brand-mark">W</span>warebet
          <span className="brand-dot">.</span>
        </Link>
        <div>
          <p className="edition">Deporte. Perspectiva. Decisión.</p>
          <h1>
            El partido cambia.
            <br />
            Tu criterio cuenta.
          </h1>
          <p>
            Una forma diferente de vivir cada encuentro.
            <br />
            Solo deporte. Solo créditos virtuales.
          </p>
        </div>
        <div className="pitch" aria-hidden="true">
          <div className="pitch-circle" />
          <span className="pitch-line" />
        </div>
        <footer>
          <ShieldCheck size={16} /> Una experiencia con créditos virtuales
        </footer>
      </section>
      <section className="auth-panel">
        <div className="auth-box">
          <p className="muted">Bienvenido a WareBet</p>
          <h2>
            {register ? "Tu próxima jugada empieza aquí." : "Vuelve al juego."}
          </h2>
          <p className="muted">
            {register
              ? "Crea tu cuenta de apostador."
              : "Inicia sesión para seguir tu perspectiva."}
          </p>
          {registeredEmail && (
            <p className="alert positive" role="status">
              Tu cuenta está lista. Inicia sesión con tu contraseña.
            </p>
          )}
          {recoveredEmail && (
            <p className="alert positive" role="status">
              Tu contraseña se actualizó. Inicia sesión con la nueva contraseña.
            </p>
          )}
          <DataForm
            key={`${register}-${registeredEmail}-${recoveredEmail}`}
            fields={[
              ...(register
                ? [{ name: "nombre", label: "Nombre", required: true }]
                : []),
              {
                name: "correo",
                value: registeredEmail || recoveredEmail,
                label: "Correo electrónico",
                type: "email",
                required: true,
              },
              {
                name: "clave",
                label: "Contraseña",
                type: "password",
                autoComplete: register ? "new-password" : "current-password",
                minLength: register ? 8 : 1,
                required: true,
              },
            ]}
            submit={register ? "Crear cuenta" : "Iniciar sesión"}
            onSubmit={async (values) => {
              if (register) {
                await authApi.register(values);
                go("/login", {
                  replace: true,
                  state: {
                    registeredEmail: values.correo.trim().toLowerCase(),
                  },
                });
              } else {
                const result = await authApi.login(values);
                login(result.token, result.usuario);
                go("/", { replace: true });
              }
            }}
          />
          {!register && (
            <Link className="recovery-back" to="/recuperar">
              ¿Olvidaste tu contraseña?
            </Link>
          )}
          <p className="auth-switch">
            {register ? "¿Ya tienes cuenta?" : "¿Primera vez en WareBet?"}{" "}
            <Link to={register ? "/login" : "/registro"}>
              {register ? "Inicia sesión" : "Crea tu cuenta"}{" "}
              <ArrowUpRight size={14} />
            </Link>
          </p>
          <p className="fine-print">
            Sin dinero real. Sin depósitos ni retiros.
          </p>
        </div>
      </section>
    </main>
  );
}
