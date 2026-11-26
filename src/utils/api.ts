const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function apiUrl(endpointPath: string): string {
  const normalized = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`;
  return RAW_API_BASE ? `${RAW_API_BASE}${normalized}` : normalized;
}

export interface ParsedApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  errorMessage: string | null;
}

export async function parseApiResponse<T>(res: Response): Promise<ParsedApiResult<T>> {
  const rawText = await res.text();
  let parsed: (T & { error?: string; message?: string }) | null = null;

  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as T & { error?: string; message?: string };
    } catch {
      parsed = null;
    }
  }

  if (res.ok && parsed !== null) {
    return {
      ok: true,
      status: res.status,
      data: parsed,
      errorMessage: null,
    };
  }

  if (parsed && (parsed.error || parsed.message)) {
    return {
      ok: false,
      status: res.status,
      data: parsed,
      errorMessage: parsed.error || parsed.message || `Request failed (HTTP ${res.status}).`,
    };
  }

  const trimmed = rawText.trim();
  const isHtml = trimmed.startsWith('<');
  const fallbackDetail =
    !isHtml && trimmed
      ? trimmed.slice(0, 180)
      : `Server returned an unexpected non-JSON response (HTTP ${res.status}).`;

  return {
    ok: false,
    status: res.status,
    data: null,
    errorMessage: fallbackDetail,
  };
}
