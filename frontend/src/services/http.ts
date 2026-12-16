export const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
let token = "";
export const setToken = (value: string) => {
  token = value;
};
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function http<T>(
  path: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${API_URL}/api${path}`, {
      method,
      signal: controller.signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(data !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    });
    const text = await res.text();
    let body;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      body = undefined;
    }
    if (!res.ok || body?.error) {
      if (res.status === 401 && token)
        window.dispatchEvent(new Event("session-expired"));
      throw new ApiError(
        body?.error || `La solicitud no pudo completarse (${res.status}).`,
        res.status,
      );
    }
    if (method !== "GET" && !path.startsWith("/auth/login"))
      window.dispatchEvent(
        new CustomEvent("warebet-success", {
          detail:
            method === "DELETE"
              ? "Registro eliminado."
              : "Operación completada.",
        }),
      );
    return body as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new Error(
      "No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.",
    );
  } finally {
    clearTimeout(timer);
  }
}
