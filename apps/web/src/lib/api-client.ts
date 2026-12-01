import type { ApiResponse, SystemHealthStatus, SystemModuleDescriptor } from '@equb-edir/shared';
import { webEnv } from './env';

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string, statusCode: number) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface RequestOptions extends Omit<RequestInit, 'signal'> {
  timeoutMs?: number;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { timeoutMs = 8000, headers, ...rest } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${webEnv.apiUrl}${normalizedPath}`;

  try {
    const response = await fetch(url, {
      ...rest,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    });

    const payload = (await response.json()) as ApiResponse<T>;
    if (!response.ok || !payload.success) {
      const errorCode = !payload.success ? payload.error.code : 'HTTP_ERROR';
      const errorMessage = !payload.success ? payload.error.message : response.statusText;
      throw new ApiClientError(errorCode, errorMessage, response.status);
    }

    return payload.data;
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiClientError('TIMEOUT', 'Request timed out on slow connection', 408);
    }
    throw new ApiClientError('NETWORK_ERROR', 'Unable to reach the API server', 0);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function fetchSystemHealth(): Promise<SystemHealthStatus> {
  return apiRequest<SystemHealthStatus>('/health');
}

export async function fetchSystemModules(): Promise<SystemModuleDescriptor[]> {
  return apiRequest<SystemModuleDescriptor[]>('/system/modules');
}
