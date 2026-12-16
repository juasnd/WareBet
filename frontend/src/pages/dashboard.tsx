import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { useSession } from "../context/session";
import { eventsApi, betsApi, reportsApi } from "../services/api";
import { PageHead, State, num, Badge, date } from "../components/shared";
import { EventRows } from "./events";
export default function Dashboard() {
  const { user } = useSession();
  const events = useQuery({
    queryKey: ["eventos", 0],
    queryFn: () => eventsApi.list(),
  });
  const bets = useQuery({
    queryKey: ["apuestas", 0],
    queryFn: () => betsApi.list(),
  });
  const reports = useQuery({
    queryKey: ["reportes"],
    queryFn: reportsApi.get,
    enabled: user?.perfil !== "APOSTADOR",
  });
  const available =
    events.data?.filter((e) => ["PROGRAMADO", "EN_VIVO"].includes(e.estado)) ||
    [];
  return (
    <>
      <PageHead
        title="Vista general"
        description="Tu actividad deportiva en un solo lugar."
      />
      <section className="editorial-banner">
        <div>
          <span className="banner-label">Tu cancha. Tu criterio.</span>
          <h2>
            El deporte se vive.
            <br />
            El juego se interpreta.
          </h2>
          <Link className="text-link" to="/eventos">
            Explorar encuentros <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="field-diagram" aria-hidden="true">
          <div />
          <i />
          <b>W</b>
        </div>
      </section>
      <section className="metrics">
        <div>
          <span>Saldo virtual</span>
          <strong>
            {num(user?.saldo_virtual)}
            <small> cr.</small>
          </strong>
        </div>
        <div>
          <span>
            {user?.perfil === "APOSTADOR"
              ? "Apuestas en esta página"
              : "Apuestas en plataforma"}
          </span>
          <strong>{num(reports.data?.apuestas ?? bets.data?.length)}</strong>
        </div>
        <div>
          <span>
            {user?.perfil === "APOSTADOR"
              ? "En juego · esta página"
              : "Apuestas pendientes"}
          </span>
          <strong>
            {num(
              reports.data?.apuestas_pendientes ??
                bets.data?.filter((b) => b.estado === "PENDIENTE").length,
            )}
          </strong>
        </div>
        <div>
          <span>Encuentros disponibles · página</span>
          <strong>{available.length.toString().padStart(2, "0")}</strong>
        </div>
      </section>
      <div className="section-head">
        <div>
          <h2>La próxima jugada</h2>
          <p>Encuentros para seguir de cerca.</p>
        </div>
        <Link to="/eventos">
          Ver eventos <ArrowRight size={16} />
        </Link>
      </div>
      <State
        loading={events.isPending}
        error={events.error}
        empty={!events.isPending && !events.error && !available.length}
        retry={() => events.refetch()}
      />
      <EventRows events={available.slice(0, 4)} />
      <div className="section-head">
        <div>
          <h2>Actividad reciente</h2>
          <p>El recorrido de tus decisiones.</p>
        </div>
        <Link to="/apuestas">
          Ver apuestas <ArrowRight size={16} />
        </Link>
      </div>
      <State
        loading={bets.isPending}
        error={bets.error}
        empty={!bets.isPending && !bets.error && !bets.data?.length}
        retry={() => bets.refetch()}
      />
      {!!bets.data?.length && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Apuesta</th>
                <th>Fecha</th>
                <th>Monto</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {bets.data.slice(0, 5).map((b) => (
                <tr key={b.id_apuesta}>
                  <td>
                    <Link to="/apuestas">
                      #{b.id_apuesta} ·{" "}
                      {b.tipo === "SIMPLE" ? "Simple" : "Combinada"}
                    </Link>
                  </td>
                  <td>{date(b.fecha_creacion)}</td>
                  <td>{num(b.monto)} cr.</td>
                  <td>
                    <Badge value={b.estado} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {reports.error && (
        <State error={reports.error} retry={() => reports.refetch()} />
      )}
    </>
  );
}
