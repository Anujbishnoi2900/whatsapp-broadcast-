import { useEffect, useRef } from "react";
import socket from "../lib/socket";

/**
 * useSocket — subscribe to a Socket.IO event.
 *
 * Uses a stable listener ref to prevent stale closures and listener
 * accumulation (the original bug where inline handlers caused new
 * listeners to register on every render without removing old ones).
 */
export function useSocket<T = unknown>(
  event: string,
  handler: (data: T) => void
): void {
  // Always keep the latest handler — no stale closure
  const handlerRef = useRef<(data: T) => void>(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!socket) return;

    // Stable wrapper — same reference for the lifetime of this hook instance
    const stableListener = (data: T) => handlerRef.current(data);

    socket.on(event, stableListener);

    return () => {
      socket.off(event, stableListener);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event]);
}