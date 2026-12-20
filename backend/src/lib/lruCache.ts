/**
 * Cache LRU assíncrono para modelos: carrega sob demanda, compartilha o carregamento
 * entre pedidos simultâneos e libera da memória o modelo usado há mais tempo.
 */
export class AsyncLruCache<T> {
  private readonly entries = new Map<string, Promise<T>>();

  constructor(
    private readonly maxSize: number,
    private readonly onEvict?: (key: string, value: T) => void | Promise<void>,
  ) {}

  get size() {
    return this.entries.size;
  }

  keys() {
    return [...this.entries.keys()];
  }

  async get(key: string, loader: () => Promise<T>): Promise<T> {
    const existing = this.entries.get(key);
    if (existing) {
      // Reinsere para marcar como usado recentemente.
      this.entries.delete(key);
      this.entries.set(key, existing);
      return existing;
    }
    const pending = loader().catch((error) => {
      this.entries.delete(key); // não guarda falhas: a próxima chamada tenta de novo
      throw error;
    });
    this.entries.set(key, pending);
    this.evictIfNeeded();
    return pending;
  }

  private evictIfNeeded() {
    while (this.entries.size > this.maxSize) {
      const [oldestKey, oldest] = this.entries.entries().next().value as [string, Promise<T>];
      this.entries.delete(oldestKey);
      oldest.then((value) => this.onEvict?.(oldestKey, value)).catch(() => undefined);
    }
  }
}
