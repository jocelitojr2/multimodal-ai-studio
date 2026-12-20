import { useEffect, useState } from "react";
import { api, type HealthResponse } from "@/lib/api";

/** Consulta /api/health periodicamente para mostrar o estado dos serviços no cabeçalho. */
export function useHealth(intervalMs = 15_000) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const h = await api.health();
        if (alive) {
          setHealth(h);
          setOffline(false);
        }
      } catch {
        if (alive) setOffline(true);
      }
    };
    tick();
    const id = setInterval(tick, intervalMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [intervalMs]);

  return { health, offline };
}
