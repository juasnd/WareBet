import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Mail, KeyRound } from "lucide-react";
import { DataForm } from "../components/forms";
import { Button } from "../components/ui/button";
import { recoveryApi } from "../services/api";
import { useSession } from "../context/session";
export default function Recovery() {
  const { user } = useSession();
  const go = useNavigate();
  const [step, setStep] = useState<"email" | "code" | "password">("email");
  const [email, setEmail] = useState(""),
    [ticket, setTicket] = useState(""),
    [wait, setWait] = useState(0),
    [error, setError] = useState(""),
    [sending, setSending] = useState(false);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  if (user) return <Navigate to="/" replace />;
  async function resend() {
    setSending(true);
    setError("");
    try {
      await recoveryApi.request(email);
      setWait(60);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  }
  return (
    <main className="recovery-page">
      <Link to="/login" className="brand">
        <span className="brand-mark">W</span>warebet
        <span className="brand-dot">.</span>
      </Link>
      <section className="recovery-box">
        <div className="recovery-icon">
          {step === "email" ? <Mail size={24} /> : <KeyRound size={24} />}
        </div>
        <p className="muted">Recuperación de acceso</p>
        <h1>
          {step === "email"
            ? "Vuelve a tu juego."
            : step === "code"
              ? "Revisa tu correo."
              : "Una nueva contraseña."}
        </h1>
        <p className="muted">
          {step === "email"
            ? "Te enviaremos un código temporal para recuperar tu cuenta."
            : step === "code"
              ? `Si ${email} pertenece a una cuenta activa, recibirás un código de seis dígitos. Revisa también spam. Caduca en 10 minutos.`
              : "El código está verificado. Elige una contraseña de 8 a 72 caracteres."}
        </p>
        {step === "email" && (
          <DataForm
            key="email"
            fields={[
              {
                name: "correo",
                label: "Correo electrónico",
                type: "email",
                required: true,
                value: email,
              },
            ]}
            submit="Enviar código"
            onSubmit={async (v) => {
              const correo = v.correo.trim().toLowerCase();
              await recoveryApi.request(correo);
              setEmail(correo);
              setWait(60);
              setStep("code");
            }}
          />
        )}
        {step === "code" && (
          <>
            <DataForm
              key="code"
              fields={[
                {
                  name: "codigo",
                  label: "Código de seis dígitos",
                  required: true,
                  autoComplete: "one-time-code",
                },
              ]}
              submit="Verificar código"
              onSubmit={async (v) => {
                if (!/^\d{6}$/.test(v.codigo.trim()))
                  throw new Error("Introduce los seis dígitos del correo.");
                const result = await recoveryApi.verify(email, v.codigo.trim());
                setTicket(result.token);
                setStep("password");
              }}
            />
            <div className="recovery-actions">
              <Button
                variant="ghost"
                disabled={sending || wait > 0}
                onClick={resend}
              >
                {sending
                  ? "Enviando…"
                  : wait > 0
                    ? `Reenviar en ${wait} s`
                    : "Reenviar código"}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setStep("email");
                  setError("");
                }}
              >
                Cambiar correo
              </Button>
            </div>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </>
        )}
        {step === "password" && (
          <DataForm
            key="password"
            fields={[
              {
                name: "clave_nueva",
                label: "Nueva contraseña",
                type: "password",
                required: true,
              },
              {
                name: "clave_confirmacion",
                label: "Confirmar contraseña",
                type: "password",
                required: true,
              },
            ]}
            submit="Guardar nueva contraseña"
            onSubmit={async (v) => {
              if (v.clave_nueva !== v.clave_confirmacion)
                throw new Error("Las contraseñas no coinciden.");
              if (v.clave_nueva.length > 72)
                throw new Error("Usa como máximo 72 caracteres.");
              await recoveryApi.reset(
                email,
                ticket,
                v.clave_nueva,
                v.clave_confirmacion,
              );
              setTicket("");
              go("/login", { replace: true, state: { recoveredEmail: email } });
            }}
          />
        )}
        {step === "password" && (
          <Button
            variant="ghost"
            onClick={() => {
              setTicket("");
              setStep("email");
            }}
          >
            Solicitar otro código
          </Button>
        )}
        <Link className="recovery-back" to="/login">
          <ArrowLeft size={16} />
          Volver al inicio de sesión
        </Link>
        <p className="fine-print">
          Nunca compartas tu código. No es una contraseña de acceso.
        </p>
      </section>
    </main>
  );
}
