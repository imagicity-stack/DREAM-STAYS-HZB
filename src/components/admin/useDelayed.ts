"use client";
import { useEffect, useState } from "react";

/** Waits for typing to pause before a filter reaches the server. */
export function useDelayed<T>(value: T, ms = 300): T {
  const [held, setHeld] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setHeld(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return held;
}
