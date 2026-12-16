import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  usersApi,
  detailsApi,
  betsApi,
  reportsApi,
  authApi,
} from "../services/api";
import { useSession } from "../context/session";
import { PageHead, State, Badge, num } from "../components/shared";
import { DataForm, type Field } from "../components/forms";
import { Button } from "../components/ui/button";
import { Modal } from "../components/ui/dialog";
import type { User, Detail } from "../types";
export function UsersPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(0),
    [editor, setEditor] = useState<User | "new" | null>(null),
    [deleting, setDeleting] = useState<User | null>(null);
  const q = useQuery({
    queryKey: ["usuarios", page],
    queryFn: () => usersApi.list(page * 50),
  });
  const fields: Field[] = [
    { name: "nombre", label: "Nombre", required: true },
    {
      name: "correo",
      label: "Correo electrónico",
      type: "email",
      required: true,
    },
    {
      name: "clave",
      label: editor === "new" ? "Contraseña" : "Nueva contraseña (opcional)",
      type: "password",
      required: editor === "new",
    },
    {
      name: "perfil",
      label: "Perfil",
      options: ["ADMIN", "GESTOR", "APOSTADOR"],
      required: true,
    },
    ...(editor !== "new"
      ? [
          {
            name: "saldo_virtual",
            label: "Saldo virtual",
            type: "number",
            min: 0,
            step: "0.01",
          },
          {
            name: "activo",
            label: "Cuenta activa",
            options: ["true", "false"],
            required: true,
          },
          {
            name: "opciones_menu",
            label: "Opciones de menú (JSON)",
            value: "[]",
          },
        ]
      : []),
  ];
  return (
    <>
      <PageHead
        title="Usuarios"
        description="Administra las cuentas y sus perfiles de acceso."
      >
        <Button onClick={() => setEditor("new")}>Crear usuario</Button>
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
                <th>Usuario</th>
                <th>Correo</th>
                <th>Perfil</th>
                <th>Saldo virtual</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((u) => (
                <tr key={u.id_usuario}>
                  <td>{u.nombre}</td>
                  <td>{u.correo}</td>
                  <td>
                    <Badge value={u.perfil} />
                  </td>
                  <td>{num(u.saldo_virtual)} cr.</td>
                  <td>{u.activo ? "Activo" : "Inactivo"}</td>
                  <td>
                    <Button variant="ghost" onClick={() => setEditor(u)}>
                      Editar
                    </Button>
                    <Button variant="ghost" onClick={() => setDeleting(u)}>
                      Eliminar
                    </Button>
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
      {editor && (
        <Modal
          title={editor === "new" ? "Crear usuario" : "Editar usuario"}
          onClose={() => setEditor(null)}
        >
          <DataForm
            fields={fields.map((f) => ({
              ...f,
              value:
                editor === "new"
                  ? f.name === "perfil"
                    ? "APOSTADOR"
                    : f.value
                  : f.name === "clave"
                    ? ""
                    : f.name === "opciones_menu"
                      ? JSON.stringify(editor.opciones_menu || [])
                      : String(editor[f.name as keyof User] ?? ""),
            }))}
            onSubmit={async (v) => {
              const body: Record<string, unknown> = { ...v };
              if (!v.clave) delete body.clave;
              if (v.activo) body.activo = v.activo === "true";
              if (v.saldo_virtual) body.saldo_virtual = Number(v.saldo_virtual);
              if (v.opciones_menu) {
                let options;
                try {
                  options = JSON.parse(v.opciones_menu);
                } catch {
                  throw new Error(
                    'Introduce una lista JSON válida, por ejemplo ["-eventos"].',
                  );
                }
                if (
                  !Array.isArray(options) ||
                  !options.every((x) => typeof x === "string")
                )
                  throw new Error("El menú debe ser una lista de textos.");
                body.opciones_menu = options;
              }
              if (editor === "new") await usersApi.create(body);
              else await usersApi.update(editor.id_usuario, body);
              await qc.invalidateQueries({ queryKey: ["usuarios"] });
              setEditor(null);
            }}
          />
        </Modal>
      )}
      {deleting && (
        <Modal title="Eliminar usuario" onClose={() => setDeleting(null)}>
          <p>
            ¿Eliminar la cuenta de {deleting.nombre}? La operación puede ser
            rechazada si tiene registros asociados.
          </p>
          <DataForm
            fields={[]}
            submit="Eliminar usuario"
            onSubmit={async () => {
              await usersApi.remove(deleting.id_usuario);
              await qc.invalidateQueries({ queryKey: ["usuarios"] });
              setDeleting(null);
            }}
          />
        </Modal>
      )}
    </>
  );
}
export function DetailsPage() {
  const { user } = useSession();
  const qc = useQueryClient();
  const [page, setPage] = useState(0),
    [editor, setEditor] = useState<Detail | "new" | null>(null),
    [deleting, setDeleting] = useState<Detail | null>(null);
  const q = useQuery({
    queryKey: ["detalles", page],
    queryFn: () => detailsApi.list(page * 50),
  });
  const bets = useQuery({
    queryKey: ["apuestas", 0],
    queryFn: () => betsApi.list(),
  });
  const editable = (d: Detail) => {
    const b = bets.data?.find(
      (b) => String(b.id_apuesta) === String(d.id_apuesta),
    );
    return (
      user?.perfil !== "GESTOR" &&
      b?.estado === "BORRADOR" &&
      (user?.perfil === "ADMIN" ||
        String(b.id_usuario) === String(user?.id_usuario))
    );
  };
  return (
    <>
      <PageHead
        title="Historial de actividad"
        description="Consulta el detalle de tus apuestas anteriores."
      >
        {user?.perfil !== "GESTOR" && (
          <Button onClick={() => setEditor("new")}>Añadir detalle</Button>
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
                <th>Detalle</th>
                <th>Apuesta</th>
                <th>Evento</th>
                <th>Selección</th>
                <th>Cuota</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {q.data.map((d) => (
                <tr key={d.id_detalle}>
                  <td>#{d.id_detalle}</td>
                  <td>#{d.id_apuesta}</td>
                  <td>#{d.id_evento}</td>
                  <td>{d.seleccion}</td>
                  <td>{num(d.cuota_fijada)}</td>
                  <td>
                    <Badge value={d.estado} />
                  </td>
                  <td>
                    {editable(d) ? (
                      <>
                        <Button variant="ghost" onClick={() => setEditor(d)}>
                          Editar
                        </Button>
                        <Button variant="ghost" onClick={() => setDeleting(d)}>
                          Eliminar
                        </Button>
                      </>
                    ) : (
                      <span className="muted">Solo lectura</span>
                    )}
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
          onClick={() => setPage((p) => p - 1)}
        >
          Anterior
        </Button>
        <span>Página {page + 1}</span>
        <Button
          variant="ghost"
          disabled={(q.data?.length || 0) < 50}
          onClick={() => setPage((p) => p + 1)}
        >
          Siguiente
        </Button>
      </div>
      {editor && (
        <Modal
          title={editor === "new" ? "Añadir detalle" : "Editar detalle"}
          onClose={() => setEditor(null)}
        >
          <p className="muted">
            Usa IDs existentes de una apuesta en borrador y un evento
            disponible. El backend valida la propiedad y calcula la cuota.
          </p>
          <DataForm
            fields={[
              ...(editor === "new"
                ? [
                    {
                      name: "id_apuesta",
                      label: "ID de apuesta",
                      type: "number",
                      min: 1,
                      step: "1",
                      required: true,
                    },
                  ]
                : []),
              {
                name: "id_evento",
                label: "ID de evento",
                type: "number",
                min: 1,
                step: "1",
                required: true,
                value: editor === "new" ? "" : editor.id_evento,
              },
              {
                name: "seleccion",
                label: "Selección",
                options: ["LOCAL", "EMPATE", "VISITANTE"],
                required: true,
                value: editor === "new" ? "" : editor.seleccion,
              },
            ]}
            onSubmit={async (v) => {
              const body = {
                ...v,
                id_evento: Number(v.id_evento),
                ...(v.id_apuesta ? { id_apuesta: Number(v.id_apuesta) } : {}),
              };
              if (editor === "new") await detailsApi.create(body);
              else await detailsApi.update(editor.id_detalle, body);
              await qc.invalidateQueries({ queryKey: ["detalles"] });
              await qc.invalidateQueries({ queryKey: ["apuestas"] });
              setEditor(null);
            }}
          />
        </Modal>
      )}
      {deleting && (
        <Modal title="Eliminar selección" onClose={() => setDeleting(null)}>
          <p>La apuesta debe conservar el mínimo de selecciones requerido.</p>
          <DataForm
            fields={[]}
            submit="Eliminar selección"
            onSubmit={async () => {
              await detailsApi.remove(deleting.id_detalle);
              await qc.invalidateQueries({ queryKey: ["detalles"] });
              await qc.invalidateQueries({ queryKey: ["apuestas"] });
              setDeleting(null);
            }}
          />
        </Modal>
      )}
    </>
  );
}
const reportLabels: Record<string, string> = {
  usuarios: "Usuarios",
  usuarios_activos: "Usuarios activos",
  eventos: "Eventos deportivos",
  eventos_programados: "Eventos programados",
  eventos_finalizados: "Eventos finalizados",
  apuestas: "Apuestas",
  apuestas_pendientes: "Apuestas pendientes",
  apuestas_ganadas: "Apuestas ganadas",
  apuestas_perdidas: "Apuestas perdidas",
  creditos_apostados: "Créditos apostados",
  ganancias_virtuales: "Ganancias virtuales",
};
export function ReportsPage() {
  const q = useQuery({ queryKey: ["reportes"], queryFn: reportsApi.get });
  return (
    <>
      <PageHead
        title="Reportes"
        description="Indicadores globales de actividad y créditos virtuales."
      />
      <State loading={q.isPending} error={q.error} retry={() => q.refetch()} />
      {q.data && (
        <div className="report-layout">
          <div className="report-feature">
            <span>Créditos apostados</span>
            <strong>{num(q.data.creditos_apostados)}</strong>
            <p>Actividad acumulada de apuestas confirmadas.</p>
          </div>
          <div className="report-lines">
            {Object.entries(q.data)
              .filter(([key]) => key !== "creditos_apostados")
              .map(([key, value]) => (
                <div key={key}>
                  <span>{reportLabels[key] || key}</span>
                  <strong>{num(value)}</strong>
                </div>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
export function ProfilePage() {
  const { user, refresh } = useSession();
  return (
    <>
      <PageHead
        title="Tu perfil"
        description="Administra tus datos y tu acceso."
      />
      <div className="profile-layout">
        <section>
          <h2>Información personal</h2>
          <p className="muted">{user?.correo}</p>
          <Badge value={user!.perfil} />
          <DataForm
            fields={[
              {
                name: "nombre",
                label: "Nombre",
                required: true,
                value: user!.nombre,
              },
            ]}
            onSubmit={async (v) => {
              await authApi.profile(v.nombre);
              await refresh();
            }}
          />
        </section>
        <section>
          <h2>Seguridad</h2>
          <p className="muted">
            Utiliza una contraseña de al menos ocho caracteres.
          </p>
          <DataForm
            fields={[
              {
                name: "clave_actual",
                autoComplete: "current-password",
                minLength: 1,
                label: "Contraseña actual",
                type: "password",
                required: true,
              },
              {
                name: "clave_nueva",
                label: "Nueva contraseña",
                type: "password",
                required: true,
              },
            ]}
            submit="Cambiar contraseña"
            onSubmit={authApi.password}
          />
        </section>
      </div>
    </>
  );
}
