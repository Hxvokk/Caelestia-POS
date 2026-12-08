import { create, isAxiosError } from "axios";
import { appEnvironment } from "../config/env";
import { supabase } from "../auth/supabase";

export const apiClient = create({
  baseURL: appEnvironment.apiUrl,
  timeout: 15000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use(async (config) => {
  if (!supabase) {
    throw new Error("Configura Supabase para iniciar sesión.");
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session?.access_token) {
    throw new Error("La sesión expiró. Inicia sesión de nuevo.");
  }

  config.headers.set("Authorization", `Bearer ${data.session.access_token}`);
  return config;
});

export function getApiErrorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    const status = error.response?.status;
    const title =
      error.response?.data?.title ??
      error.response?.data?.message;

    // ASP.NET validation failures carry the field messages in `errors`; show the first one
    // instead of the generic English title.
    const validationErrors = error.response?.data?.errors;
    if (validationErrors && typeof validationErrors === "object") {
      const first = Object.values(validationErrors as Record<string, unknown>)
        .flatMap((messages) => (Array.isArray(messages) ? messages : [messages]))
        .find((message): message is string => typeof message === "string" && message.length > 0);
      if (first) return first;
    }

    if (status === 401) return "La sesión ya no es válida. Inicia sesión de nuevo.";
    if (status === 403) return "Tu cuenta no tiene permiso para consultar el inventario.";
    if (status === 404) return "No se encontró la información solicitada.";
    // 503 carries a specific, safe explanation (for example storage not configured).
    if (status === 503 && typeof title === "string") return title;
    if (status && status >= 500) return "El servidor tuvo un problema. Intenta de nuevo.";
    if (typeof title === "string") return title;
    if (!error.response) {
      const base =
        "No se pudo conectar con la API. Revisa que esté activa y que la dirección local sea correcta.";
      // Development only: expose the real cause so connectivity problems are diagnosable.
      return __DEV__
        ? `${base} [${error.code ?? "sin código"} · ${error.config?.baseURL ?? ""}${error.config?.url ?? ""}]`
        : base;
    }
  }

  if (error instanceof Error) return error.message;
  return "Ocurrió un error inesperado.";
}
