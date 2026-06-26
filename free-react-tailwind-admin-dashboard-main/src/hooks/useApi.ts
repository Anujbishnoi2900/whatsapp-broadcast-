import { useState, useCallback } from "react";
import api from "../lib/api";
import type { AxiosRequestConfig } from "axios";

interface UseApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

interface UseApiReturn<T> extends UseApiState<T> {
  execute: (config?: AxiosRequestConfig) => Promise<T | null>;
  reset: () => void;
}

/**
 * Generic hook for API calls with loading/error state.
 *
 * @param url     API endpoint path (relative to baseURL)
 * @param method  HTTP method (default: "GET")
 *
 * @example
 * const { data, loading, error, execute } = useApi<Student[]>("/students");
 * useEffect(() => { execute(); }, []);
 */
export function useApi<T = unknown>(
  url: string,
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH" = "GET"
): UseApiReturn<T> {
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: false,
    error: null,
  });

  const execute = useCallback(
    async (config?: AxiosRequestConfig): Promise<T | null> => {
      setState((prev) => ({ ...prev, loading: true, error: null }));
      try {
        const response = await api.request<T>({ url, method, ...config });
        setState({ data: response.data, loading: false, error: null });
        return response.data;
      } catch (err: unknown) {
        const message =
          (err as { response?: { data?: { error?: string } } })?.response?.data
            ?.error ||
          (err as Error)?.message ||
          "An unexpected error occurred";
        setState({ data: null, loading: false, error: message });
        return null;
      }
    },
    [url, method]
  );

  const reset = useCallback(() => {
    setState({ data: null, loading: false, error: null });
  }, []);

  return { ...state, execute, reset };
}
