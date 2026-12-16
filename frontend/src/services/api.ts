import { http } from "./http";
import type { User, SportEvent, Bet, Detail } from "../types";
function resource<T>(path: string) {
  return {
    list: (offset = 0) => http<T[]>(`${path}?limit=50&offset=${offset}`),
    get: (id: number) => http<T>(`${path}/${id}`),
    create: (body: unknown) => http<T>(path, "POST", body),
    update: (id: number, body: unknown) =>
      http<T>(`${path}/${id}`, "PATCH", body),
    remove: (id: number) => http<T>(`${path}/${id}`, "DELETE"),
  };
}
export const authApi = {
  login: (body: unknown) =>
    http<{ token: string; usuario: User }>("/auth/login", "POST", body),
  register: (body: unknown) => http<User>("/auth/register", "POST", body),
  me: () => http<User>("/auth/me"),
  profile: (nombre: string) => http<User>("/auth/me", "PATCH", { nombre }),
  password: (body: unknown) => http("/auth/password", "PATCH", body),
  menu: () =>
    http<{ perfil: string; opciones: { id: string; visible: boolean }[] }>(
      "/menu",
    ),
};
export const usersApi = resource<User>("/usuarios");
export const eventsApi = resource<SportEvent>("/eventos");
export const betsApi = {
  ...resource<Bet>("/apuestas"),
  confirm: (id: number) =>
    http<Bet>(`/apuestas/${id}`, "PATCH", { confirmar: true }),
  details: (id: number) => http<Detail[]>(`/apuestas/${id}/detalles`),
};
export const detailsApi = resource<Detail>("/detalles");
export const reportsApi = {
  get: () => http<Record<string, string | number>>("/reportes"),
};

export const recoveryApi = {
  request: (correo: string) =>
    http<{ message: string }>("/auth/recovery/request", "POST", { correo }),
  verify: (correo: string, codigo: string) =>
    http<{ token: string }>("/auth/recovery/verify", "POST", {
      correo,
      codigo,
    }),
  reset: (
    correo: string,
    token: string,
    clave_nueva: string,
    clave_confirmacion: string,
  ) =>
    http<{ ok: boolean }>("/auth/recovery/reset", "POST", {
      correo,
      token,
      clave_nueva,
      clave_confirmacion,
    }),
};
