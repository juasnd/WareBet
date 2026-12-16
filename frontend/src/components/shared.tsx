import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Button } from "./ui/button";
export const num = (v: unknown) =>
  new Intl.NumberFormat("es-EC", { maximumFractionDigits: 2 }).format(
    Number(v) || 0,
  );
export const date = (v: string) =>
  v && Number.isFinite(Date.parse(v))
    ? new Intl.DateTimeFormat("es-EC", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(v))
    : "Fecha por definir";
export const label = (s: string) => s.toLowerCase().replace(/_/g, " ");
export function Badge({ value }: { value: string }) {
  return <span className={`badge state-${value}`}>{label(value)}</span>;
}
export function PageHead({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </header>
  );
}
export function State({
  loading,
  error,
  empty,
  retry,
}: {
  loading?: boolean;
  error?: Error | null;
  empty?: boolean;
  retry?: () => void;
}) {
  if (loading)
    return (
      <motion.div
        className="state"
        role="status"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
      >
        <span className="loader" /> Cargando…
      </motion.div>
    );
  if (error)
    return (
      <motion.div
        className="state error"
        role="alert"
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <strong>No pudimos cargar la información.</strong>
        <p>{error.message}</p>
        <Button variant="secondary" onClick={retry}>
          Reintentar
        </Button>
      </motion.div>
    );
  if (empty)
    return (
      <motion.div className="state" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <strong>Todavía no hay registros.</strong>
        <p>Cuando haya actividad, aparecerá aquí.</p>
      </motion.div>
    );
  return null;
}
