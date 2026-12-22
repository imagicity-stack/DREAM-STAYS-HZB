export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: { fields?: Record<string, string>; [k: string]: unknown }) {
    super(message);
  }
}

const csrf = () => /(?:^|; )ds_csrf=([^;]+)/.exec(document.cookie)?.[1];

export async function api<T>(url: string, init: { method?: string; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<T> {
  const token = csrf();
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"), signal: init.signal, credentials: "same-origin",
      headers: { ...(init.body === undefined ? {} : { "Content-Type": "application/json" }), ...(token ? { "x-csrf-token": decodeURIComponent(token) } : {}), ...init.headers },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError(0, "offline", "We could not connect. Check your internet and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? "error", data?.error?.message ?? "Something went wrong. Please try again.", data?.error?.details);
  return data as T;
}
