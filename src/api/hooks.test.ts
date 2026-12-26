import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDepartures, useRoutes, useStops } from './hooks';

describe('src/api hooks', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('useRoutes retourne les lignes en cas de succès', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            id: 'T1',
            shortName: 'T1',
            longName: 'Ligne T1',
            type: 0,
            color: '#E30613',
            textColor: '#FFF',
            directions: [],
          },
        ]),
        { status: 200 }
      )
    );

    const { result } = renderHook(() => useRoutes());
    expect(result.current.isLoading).toBe(true);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.data).toHaveLength(1);
    expect(result.current.isEmpty).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('useStops gère l’état vide', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify([]), { status: 200 })
    );

    const { result } = renderHook(() => useStops('inexistant'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual([]);
    expect(result.current.isEmpty).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it('useDepartures gère les erreurs HTTP', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Arrêt introuvable' }), { status: 404 })
    );

    const { result } = renderHook(() => useDepartures('9999'));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBe('Arrêt introuvable');
    expect(result.current.data).toBeNull();
  });
});