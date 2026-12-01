const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(message: string, public readonly status?: number) { super(message); }
}

/** All application API calls use the same cookie, timeout and error handling policy. */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      credentials: "include",
      signal: init.signal ?? AbortSignal.timeout(15000),
    });
  } catch {
    throw new ApiError("Não foi possível conectar à API. Confira se ela está em execução e tente novamente.");
  }
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof body?.message === "string" ? body.message : "Não foi possível concluir a solicitação.";
    throw new ApiError(message, response.status);
  }
  return body as T;
}
