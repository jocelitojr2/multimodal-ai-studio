import { useEffect, useState } from "react";
import { api, type HealthResponse } from "@/lib/api";

/**
 * Consulta /api/health periodicamente para mostrar o estado dos serviços no cabeçalho.
 * Só marca como indisponível após duas falhas seguidas: enquanto o backend carrega
 * um modelo grande em CPU, uma verificação isolada pode demorar e não indica queda.
 */
export function useHealth(intervalMs = 15_000) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let alive = true;
    let failures = 0;
    const tick = async () => {
      try {
        const h = await api.health();
        failures = 0;
        if (alive) {
          setHealth(h);
          setOffline(false);
        }
      } catch {
        failures += 1;
        if (alive && failures >= 2) setOffline(true);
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
