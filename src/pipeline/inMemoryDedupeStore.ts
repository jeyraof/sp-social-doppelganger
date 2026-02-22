import type { Deduplicator } from "../domain/interfaces.js";

export class InMemoryDedupeStore implements Deduplicator {
  private readonly seen = new Set<string>();

  has(key: string): boolean {
    return this.seen.has(key);
  }

  add(key: string): void {
    this.seen.add(key);
  }
}
