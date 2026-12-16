import { useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X, ArrowRight, Trophy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { eventsApi, betsApi } from "../services/api";
import { useSession } from "../context/session";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/dialog";
import { DataForm, type Field } from "../components/forms";
import { PageHead, State, Badge, num, date } from "../components/shared";
import type { SportEvent, Selection } from "../types";
function localDate(value: string) {
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ""
    : new Date(d.getTime() - d.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
}
export const eventFields: Field[] = [
  { name: "deporte", label: "Deporte", required: true },
  { name: "competencia", label: "Competencia", required: true },
  { name: "equipo_local", label: "Equipo local", required: true },
  { name: "equipo_visitante", label: "Equipo visitante", required: true },
  {
    name: "fecha_inicio",
    label: "Inicio del evento",
    type: "datetime-local",
    required: true,
  },
  ...["local", "empate", "visitante"].map((s) => ({
    name: `cuota_${s}`,
    label: `Cuota ${s}`,
    type: "number",
    min: 1.01,
    step: "0.01",
    required: true,
  })),
  {
    name: "estado",
    label: "Estado",
    options: ["PROGRAMADO", "EN_VIVO", "FINALIZADO", "CANCELADO"],
    required: true,
  },
  {
    name: "marcador_local",
    label: "Marcador local",
    type: "number",
    min: 0,
    step: "1",
  },
  {
    name: "marcador_visitante",
    label: "Marcador visitante",
    type: "number",
    min: 0,
    step: "1",
  },
  {
    name: "resultado",
    label: "Resultado",
    options: ["LOCAL", "EMPATE", "VISITANTE"],
  },
];
export function EventRows({
  events,
  onPick,
  selected = [],
}: {
  events: SportEvent[];
  onPick?: (e: SportEvent, s: Selection["seleccion"]) => void;
  selected?: Selection[];
}) {
  return (
    <div className="event-list">
      <div className="event-columns">
        <span>Encuentro</span>
        <span>Local / Empate / Visitante</span>
      </div>
      <AnimatePresence initial={false} mode="popLayout">
      {events.map((e, index) => (
        <motion.article
          className="event-row"
          key={e.id_evento}
          layout
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, delay: Math.min(index * 0.035, 0.16) }}
        >
          <div className="event-info">
            <div className="event-meta">
              <span>{e.competencia}</span>
              <Badge value={e.estado} />
            </div>
            <strong>
              {e.equipo_local} <span className="versus">vs</span>{" "}
              {e.equipo_visitante}
            </strong>
            <small>
              {date(e.fecha_inicio)} · {e.deporte}
            </small>
          </div>
          <div className="odds">
            {(["LOCAL", "EMPATE", "VISITANTE"] as const).map((s, i) => (
              <button
                key={s}
                className={
                  selected.some(
                    (v) =>
                      v.event.id_evento === e.id_evento && v.seleccion === s,
                  )
                    ? "odd selected"
                    : "odd"
                }
                disabled={
                  !onPick || !["PROGRAMADO", "EN_VIVO"].includes(e.estado)
                }
                onClick={() => onPick?.(e, s)}
                aria-label={`${e.equipo_local} contra ${e.equipo_visitante}: ${s}, cuota ${e[`cuota_${s.toLowerCase()}` as keyof SportEvent]}`}
                aria-pressed={selected.some(
                  (v) => v.event.id_evento === e.id_evento && v.seleccion === s,
                )}
              >
                <small>{["1", "X", "2"][i]}</small>
                <strong>
                  {num(e[`cuota_${s.toLowerCase()}` as keyof SportEvent])}
                </strong>
              </button>
            ))}
          </div>
        </motion.article>
      ))}
      </AnimatePresence>
    </div>
  );
}
export default function Events() {
  const { user } = useSession();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const page = Number(params.get("page") || 0);
  const [selection, setSelection] = useState<Selection[]>([]);
  const [amount, setAmount] = useState("25");
  const [editor, setEditor] = useState<SportEvent | "new" | null>(null);
  const [confirm, setConfirm] = useState<SportEvent | null>(null);
  const [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false);
  const q = useQuery({
    queryKey: ["eventos", page],
    queryFn: () => eventsApi.list(page * 50),
  });
  const canBet = user?.perfil !== "GESTOR",
    canManage = user?.perfil !== "APOSTADOR";
  const filtered =
    q.data?.filter(
      (e) =>
        (params.get("sport") === null || e.deporte === params.get("sport")) &&
        `${e.equipo_local} ${e.equipo_visitante} ${e.competencia}`
          .toLowerCase()
          .includes((params.get("q") || "").toLowerCase()),
    ) || [];
  function filter(key: string, v: string) {
    const next = new URLSearchParams(params);
    v ? next.set(key, v) : next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  }
  const price = (s: Selection) =>
    Number(
      (q.data?.find((e) => e.id_evento === s.event.id_evento) || s.event)[
        `cuota_${s.seleccion.toLowerCase()}` as keyof SportEvent
      ],
    );
  const total = selection.reduce((n, s) => n * price(s), 1);
  async function draft() {
    setPending(true);
    setError("");
    try {
      await betsApi.create({
        tipo: selection.length === 1 ? "SIMPLE" : "COMBINADA",
        monto: Number(amount),
        selecciones: selection.map((s) => ({
          id_evento: s.event.id_evento,
          seleccion: s.seleccion,
        })),
      });
      setSelection([]);
      setMessage("Borrador creado. Confírmalo desde Mis apuestas.");
      qc.invalidateQueries({ queryKey: ["apuestas"] });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <PageHead
        title="Explora los encuentros"
        description="Encuentra los eventos y analiza cada enfrentamiento."
      >
        {canManage && (
          <Button onClick={() => setEditor("new")}>
            <Plus size={16} />
            Crear evento
          </Button>
        )}
      </PageHead>
      <div className="sports-layout">
        <section>
          <div className="filterbar">
            <div className="sport-tabs">
              <button
                className={!params.get("sport") ? "active" : ""}
                onClick={() => filter("sport", "")}
              >
                <Trophy size={15} />
                Todos
              </button>
              {Array.from(new Set(q.data?.map((e) => e.deporte))).map((s) => (
                <button
                  key={s}
                  className={params.get("sport") === s ? "active" : ""}
                  onClick={() => filter("sport", s)}
                >
                  {s}
                </button>
              ))}
            </div>
            <input
              className="search"
              aria-label="Buscar eventos"
              placeholder="Buscar equipo o competencia…"
              value={params.get("q") || ""}
              onChange={(e) => filter("q", e.target.value)}
            />
          </div>
          <State
            loading={q.isPending}
            error={q.error}
            empty={!q.isPending && !q.error && !filtered.length}
            retry={() => q.refetch()}
          />
          {!q.error && (
            <EventRows
              events={filtered}
              selected={selection}
              onPick={
                canBet
                  ? (event, s) =>
                      setSelection((old) =>
                        old.some(
                          (v) =>
                            v.event.id_evento === event.id_evento &&
                            v.seleccion === s,
                        )
                          ? old.filter(
                              (v) => v.event.id_evento !== event.id_evento,
                            )
                          : [
                              ...old.filter(
                                (v) => v.event.id_evento !== event.id_evento,
                              ),
                              { event, seleccion: s },
                            ],
                      )
                  : undefined
              }
            />
          )}
          {canManage && filtered.length > 0 && (
            <div className="management-list">
              <h2>Gestionar encuentros</h2>
              {filtered.map((e) => (
                <div key={e.id_evento}>
                  <span>
                    {e.equipo_local} / {e.equipo_visitante}
                  </span>
                  <Button variant="ghost" onClick={() => setEditor(e)}>
                    Editar
                  </Button>
                  <Button variant="ghost" onClick={() => setConfirm(e)}>
                    Eliminar
                  </Button>
                </div>
              ))}
            </div>
          )}
          <div className="pagination">
            <Button
              variant="ghost"
              disabled={page === 0}
              onClick={() => filter("page", String(page - 1))}
            >
              Anterior
            </Button>
            <span>Página {page + 1}</span>
            <Button
              variant="ghost"
              disabled={(q.data?.length || 0) < 50}
              onClick={() => filter("page", String(page + 1))}
            >
              Siguiente
            </Button>
          </div>
        </section>
        {canBet && (
          <motion.aside layout className="bet-slip">
            <div className="slip-head">
              <h2>Tu cupón</h2>
              <span>{selection.length.toString().padStart(2, "0")}</span>
            </div>
            {!selection.length ? (
              <div className="slip-empty">
                <TicketArt />
                <h3>Todo empieza con una selección.</h3>
                <p>Elige una cuota para preparar tu próxima apuesta.</p>
              </div>
            ) : (
              <>
                <div className="slip-kind">
                  {selection.length === 1
                    ? "Apuesta simple"
                    : "Apuesta combinada"}
                </div>
                {selection.map((s) => (
                  <div className="slip-selection" key={s.event.id_evento}>
                    <button
                      className="icon-button"
                      aria-label={`Quitar ${s.event.equipo_local}`}
                      onClick={() =>
                        setSelection((old) => old.filter((v) => v !== s))
                      }
                    >
                      <X size={16} />
                    </button>
                    <strong>
                      {s.event.equipo_local} / {s.event.equipo_visitante}
                    </strong>
                    <span>
                      {s.seleccion === "LOCAL"
                        ? s.event.equipo_local
                        : s.seleccion === "VISITANTE"
                          ? s.event.equipo_visitante
                          : "Empate"}{" "}
                      <b>{num(price(s))}</b>
                    </span>
                  </div>
                ))}
                <label className="amount-label">
                  Créditos a apostar
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                <div className="slip-total">
                  <span>Cuota total</span>
                  <strong>{num(total)}</strong>
                </div>
                <div className="slip-total return">
                  <span>Premio potencial</span>
                  <strong>
                    {num(Number(amount) * total)} <small>cr.</small>
                  </strong>
                </div>
                <Button
                  className="full"
                  disabled={
                    pending ||
                    !Number.isFinite(Number(amount)) ||
                    Number(amount) <= 0 ||
                    Number(amount) > Number(user?.saldo_virtual)
                  }
                  onClick={draft}
                >
                  {pending ? "Creando…" : "Crear borrador"}
                  <ArrowRight size={16} />
                </Button>
                <small>El saldo se descuenta al confirmar la apuesta.</small>
              </>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="positive" role="status">
                {message} <Link to="/apuestas">Ver apuestas</Link>
              </p>
            )}
            <div className="slip-footer">
              Tu criterio. Tus créditos. Tu juego.
            </div>
          </motion.aside>
        )}
      </div>
      {editor && (
        <Modal
          title={editor === "new" ? "Crear evento" : "Editar evento"}
          onClose={() => setEditor(null)}
        >
          <p className="muted">
            Finalizar o cancelar liquida las apuestas pendientes asociadas.
          </p>
          <DataForm
            fields={eventFields.map((f) => ({
              ...f,
              value:
                editor === "new"
                  ? f.name === "estado"
                    ? "PROGRAMADO"
                    : ""
                  : f.type === "datetime-local"
                    ? localDate(editor.fecha_inicio)
                    : (editor[f.name as keyof SportEvent] ?? ""),
            }))}
            onSubmit={async (values) => {
              const body = Object.fromEntries(
                Object.entries(values)
                  .filter(([, v]) => v !== "")
                  .map(([k, v]) => [
                    k,
                    k.startsWith("cuota_") || k.startsWith("marcador_")
                      ? Number(v)
                      : v,
                  ]),
              );
              if (body.fecha_inicio)
                body.fecha_inicio = new Date(
                  String(body.fecha_inicio),
                ).toISOString();
              if (
                ["FINALIZADO", "CANCELADO"].includes(String(body.estado)) &&
                !window.confirm(
                  "Este estado puede liquidar apuestas y acreditar saldos. ¿Continuar?",
                )
              )
                return;
              if (editor === "new") await eventsApi.create(body);
              else await eventsApi.update(editor.id_evento, body);
              await qc.invalidateQueries({ queryKey: ["eventos"] });
              setEditor(null);
              setMessage("Evento guardado.");
            }}
          />
        </Modal>
      )}
      {confirm && (
        <Modal title="Eliminar evento" onClose={() => setConfirm(null)}>
          <p>
            ¿Eliminar {confirm.equipo_local} / {confirm.equipo_visitante}? La
            operación puede ser rechazada si tiene registros asociados.
          </p>
          <DataForm
            fields={[]}
            submit="Eliminar evento"
            onSubmit={async () => {
              await eventsApi.remove(confirm.id_evento);
              await qc.invalidateQueries({ queryKey: ["eventos"] });
              setConfirm(null);
            }}
          />
        </Modal>
      )}
    </>
  );
}
function TicketArt() {
  return (
    <div className="ticket-art" aria-hidden="true">
      <span>W</span>
      <i />
      <i />
      <i />
    </div>
  );
}
