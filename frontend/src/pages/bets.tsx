import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { betsApi } from "../services/api";
import { useSession } from "../context/session";
import { PageHead, State, Badge, num, date } from "../components/shared";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/dialog";
import { DataForm } from "../components/forms";
import type { Bet } from "../types";
export default function Bets() {
  const { user, refresh } = useSession();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const [view, setView] = useState<Bet | null>(null);
  const [action, setAction] = useState<{ bet: Bet; type: string } | null>(null);
  const q = useQuery({
    queryKey: ["apuestas", page],
    queryFn: () => betsApi.list(page * 50),
  });
  const details = useQuery({
    queryKey: ["bet-details", view?.id_apuesta],
    queryFn: () => betsApi.details(view!.id_apuesta),
    enabled: !!view,
  });
  async function changed() {
    await qc.invalidateQueries({ queryKey: ["apuestas"] });
    await qc.invalidateQueries({ queryKey: ["detalles"] });
    await refresh();
    setAction(null);
  }
  return (
    <>
      <PageHead
        title="Tus apuestas"
        description="Consulta el estado de tus participaciones."
      >
        {user?.perfil !== "GESTOR" && (
          <Button asChild>
            <Link to="/eventos">Nueva apuesta</Link>
          </Button>
        )}
      </PageHead>
      <State
        loading={q.isPending}
        error={q.error}
        empty={!q.isPending && !q.error && !q.data?.length}
        retry={() => q.refetch()}
      />
      {!!q.data?.length && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Apuesta</th>
                <th>Fecha</th>
                <th>Monto</th>
                <th>Cuota</th>
                <th>Premio potencial</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((b) => (
                <tr key={b.id_apuesta}>
                  <td>
                    #{b.id_apuesta}
                    <small>{b.tipo}</small>
                  </td>
                  <td>{date(b.fecha_creacion)}</td>
                  <td>{num(b.monto)} cr.</td>
                  <td>{num(b.cuota_total)}</td>
                  <td>{num(b.premio_potencial)} cr.</td>
                  <td>
                    <Badge value={b.estado} />
                  </td>
                  <td>
                    <div className="row-actions">
                      <Button variant="ghost" onClick={() => setView(b)}>
                        Detalles
                      </Button>
                      {b.estado === "BORRADOR" &&
                        String(b.id_usuario) === String(user?.id_usuario) &&
                        user?.perfil !== "GESTOR" && (
                          <>
                            <Button
                              variant="secondary"
                              onClick={() =>
                                setAction({ bet: b, type: "confirm" })
                              }
                            >
                              Confirmar
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() =>
                                setAction({ bet: b, type: "edit" })
                              }
                            >
                              Editar
                            </Button>
                            <Button
                              variant="ghost"
                              onClick={() =>
                                setAction({ bet: b, type: "delete" })
                              }
                            >
                              Eliminar
                            </Button>
                          </>
                        )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="pagination">
        <Button
          variant="ghost"
          disabled={!page}
          onClick={() => setPage((v) => v - 1)}
        >
          Anterior
        </Button>
        <span>Página {page + 1}</span>
        <Button
          variant="ghost"
          disabled={(q.data?.length || 0) < 50}
          onClick={() => setPage((v) => v + 1)}
        >
          Siguiente
        </Button>
      </div>
      {view && (
        <Modal
          title={`Apuesta #${view.id_apuesta}`}
          onClose={() => setView(null)}
        >
          <State
            loading={details.isPending}
            error={details.error}
            empty={
              !details.isPending && !details.error && !details.data?.length
            }
            retry={() => details.refetch()}
          />
          {details.data?.map((d) => (
            <div className="detail-row" key={d.id_detalle}>
              <div>
                <strong>Evento #{d.id_evento}</strong>
                <p>
                  {d.seleccion} · Cuota {num(d.cuota_fijada)}
                </p>
              </div>
              <Badge value={d.estado} />
            </div>
          ))}
          <Link to="/detalles" onClick={() => setView(null)}>
            Gestionar selecciones
          </Link>
        </Modal>
      )}
      {action && (
        <Modal
          title={
            action.type === "confirm"
              ? "Confirmar apuesta"
              : action.type === "delete"
                ? "Eliminar borrador"
                : "Editar monto"
          }
          onClose={() => setAction(null)}
        >
          <p>
            {action.type === "confirm"
              ? `Se descontarán ${num(action.bet.monto)} créditos de tu saldo.`
              : action.type === "delete"
                ? "Se eliminarán el borrador y sus selecciones."
                : "Solo puedes modificar apuestas en borrador. Las selecciones se gestionan en Detalles."}
          </p>
          <DataForm
            fields={
              action.type === "edit"
                ? [
                    {
                      name: "monto",
                      label: "Monto",
                      type: "number",
                      min: 0.01,
                      step: "0.01",
                      required: true,
                      value: action.bet.monto,
                    },
                  ]
                : []
            }
            submit={
              action.type === "confirm"
                ? "Confirmar apuesta"
                : action.type === "delete"
                  ? "Eliminar borrador"
                  : "Guardar monto"
            }
            onSubmit={async (v) => {
              if (action.type === "confirm")
                await betsApi.confirm(action.bet.id_apuesta);
              else if (action.type === "delete")
                await betsApi.remove(action.bet.id_apuesta);
              else
                await betsApi.update(action.bet.id_apuesta, {
                  monto: Number(v.monto),
                });
              await changed();
            }}
          />
        </Modal>
      )}
    </>
  );
}
