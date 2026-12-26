import { useCallback, useEffect, useState } from 'react';
import { apiGet } from './client';
import type { ApiState, DeparturesResponse, Route, Stop } from './types';

function useApiResource<T>(
  path: string | null,
  checkEmpty: (data: T) => boolean
): ApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(path !== null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const refetch = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!path) {
      setData(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    apiGet<T>(path, controller.signal)
      .then((result) => {
        setData(result);
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Erreur inconnue');
        setData(null);
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [path, reloadKey]);

  return {
    data,
    isLoading,
    error,
    isEmpty: !isLoading && !error && (data === null || checkEmpty(data)),
    refetch,
  };
}

export function useRoutes(): ApiState<Route[]> {
  return useApiResource<Route[]>('/routes', (routes) => routes.length === 0);
}

export function useStops(query?: string, routeId?: string): ApiState<Stop[]> {
  const params = new URLSearchParams();
  if (query?.trim()) params.set('q', query.trim());
  if (routeId?.trim()) params.set('routeId', routeId.trim());
  const qs = params.toString();
  return useApiResource<Stop[]>(`/stops${qs ? `?${qs}` : ''}`, (stops) => stops.length === 0);
}

export function useDepartures(
  stopId: string | undefined,
  options?: { date?: string; time?: string; limit?: number }
): ApiState<DeparturesResponse> {
  const params = new URLSearchParams();
  if (options?.date) params.set('date', options.date);
  if (options?.time) params.set('time', options.time);
  if (options?.limit) params.set('limit', String(options.limit));
  const qs = params.toString();
  const path = stopId ? `/stops/${encodeURIComponent(stopId)}/departures${qs ? `?${qs}` : ''}` : null;

  return useApiResource<DeparturesResponse>(path, (res) => res.departures.length === 0);
}
export function useRouteShapes(routeId: string | undefined): ApiState<import('./types').RouteShape[]> {
  const path = routeId ? `/routes/${encodeURIComponent(routeId)}/shape` : null;
  return useApiResource<import('./types').RouteShape[]>(
    path,
    (shapes) => shapes.length === 0
  );
}

export function useDataQuality(): ApiState<import('./types').DataQualityReport> {
  return useApiResource<import('./types').DataQualityReport>(
    '/meta/quality',
    (q) => !q
  );
}
