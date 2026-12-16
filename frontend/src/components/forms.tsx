import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState, useEffect } from "react";
import { Button } from "./ui/button";
export interface Field {
  name: string;
  label: string;
  type?: string;
  options?: string[];
  required?: boolean;
  min?: number;
  step?: string;
  value?: string | number;
  autoComplete?: string;
  minLength?: number;
}
export function DataForm({
  fields,
  onSubmit,
  submit = "Guardar cambios",
}: {
  fields: Field[];
  onSubmit: (v: Record<string, string>) => Promise<unknown>;
  submit?: string;
}) {
  const [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const schema = z.record(z.string(), z.string()).superRefine((v, ctx) => {
    for (const f of fields) {
      const value = v[f.name] || "";
      let msg = "";
      if (f.required && !value.trim()) msg = "Este campo es obligatorio.";
      else if (
        value &&
        f.type === "email" &&
        !z.email().safeParse(value).success
      )
        msg = "Introduce un correo válido.";
      else if (
        value &&
        f.type === "password" &&
        value.length < (f.minLength ?? 8)
      )
        msg = `Usa al menos ${f.minLength ?? 8} caracteres.`;
      else if (
        value &&
        f.type === "datetime-local" &&
        !Number.isFinite(Date.parse(value))
      )
        msg = "Introduce una fecha y hora válidas.";
      else if (
        value &&
        f.type === "number" &&
        (!Number.isFinite(Number(value)) ||
          (f.step === "1" && !Number.isInteger(Number(value))) ||
          (f.min !== undefined && Number(value) < f.min))
      )
        msg = `Introduce un número válido${f.min !== undefined ? ` (mínimo ${f.min})` : ""}.`;
      if (msg) ctx.addIssue({ code: "custom", path: [f.name], message: msg });
    }
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Record<string, string>>({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(
      fields.map((f) => [f.name, String(f.value ?? "")]),
    ),
  });
  useEffect(() => {
    if (!isDirty) return;
    const fn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", fn);
    return () => window.removeEventListener("beforeunload", fn);
  }, [isDirty]);
  return (
    <form
      className="data-form"
      noValidate
      onSubmit={handleSubmit(async (v) => {
        setError("");
        setSuccess("");
        try {
          await onSubmit(v);
          setSuccess("Cambios guardados.");
        } catch (e) {
          setError((e as Error).message);
        }
      })}
    >
      {fields.map((f) => (
        <label key={f.name}>
          {f.label}
          {f.required && <span aria-hidden="true"> *</span>}
          {f.options ? (
            <select {...register(f.name)} aria-invalid={!!errors[f.name]}>
              <option value="">Seleccionar…</option>
              {f.options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          ) : (
            <input
              {...register(f.name)}
              type={f.type || "text"}
              min={f.min}
              step={f.step}
              autoComplete={
                f.autoComplete ||
                (f.type === "password"
                  ? "new-password"
                  : f.type === "email"
                    ? "email"
                    : f.name === "nombre"
                      ? "name"
                      : "off")
              }
              aria-invalid={!!errors[f.name]}
              aria-describedby={errors[f.name] ? `error-${f.name}` : undefined}
            />
          )}{" "}
          {errors[f.name] && (
            <small id={`error-${f.name}`} className="error">
              {String(errors[f.name]?.message)}
            </small>
          )}
        </label>
      ))}
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="alert positive" role="status">
          {success}
        </p>
      )}
      <Button disabled={isSubmitting} type="submit">
        {isSubmitting ? "Guardando…" : submit}
      </Button>
    </form>
  );
}
