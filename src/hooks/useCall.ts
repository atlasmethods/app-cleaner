// Hook that calls a core API method and tracks loading, result and error.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProgressEvent } from '../api/types';
import { ApiCallError, call } from '../lib/transport';

export interface CallState<T> {
  data: T | null;
  error: ApiCallError | null;
  loading: boolean;
  progress: ProgressEvent | null;
}

export interface UseCall<T, P> extends CallState<T> {
  run: (params?: P) => Promise<T | undefined>;
  cancel: () => void;
  reset: () => void;
}

export function useCall<T = unknown, P = unknown>(method: string): UseCall<T, P> {
  const [state, setState] = useState<CallState<T>>({ data: null, error: null, loading: false, progress: null });
  const controller = useRef<AbortController | null>(null);

  const cancel = useCallback(() => controller.current?.abort(), []);

  const run = useCallback(
    async (params?: P): Promise<T | undefined> => {
      controller.current?.abort();
      const ac = new AbortController();
      controller.current = ac;
      setState((s) => ({ ...s, loading: true, error: null, progress: null }));
      try {
        const data = await call<T>(method, params ?? {}, {
          signal: ac.signal,
          onProgress: (progress) => {
            if (controller.current === ac) setState((s) => ({ ...s, progress }));
          },
        });
        if (controller.current === ac) setState({ data, error: null, loading: false, progress: null });
        return data;
      } catch (e) {
        if (controller.current === ac) {
          const aborted = e instanceof DOMException && e.name === 'AbortError';
          setState((s) => ({
            ...s,
            loading: false,
            progress: null,
            error: aborted ? null : ApiCallError.from(e),
          }));
        }
        return undefined;
      }
    },
    [method],
  );

  const reset = useCallback(() => {
    controller.current?.abort();
    controller.current = null;
    setState({ data: null, error: null, loading: false, progress: null });
  }, []);

  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );

  return { ...state, run, cancel, reset };
}
