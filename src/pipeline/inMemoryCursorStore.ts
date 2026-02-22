import type { CursorStore } from "../domain/interfaces.js";

export class InMemoryCursorStore implements CursorStore {
  private readonly cursorMap = new Map<string, string | null>();

  get(accountKey: string): string | null {
    return this.cursorMap.get(accountKey) ?? null;
  }

  set(accountKey: string, cursor: string | null): void {
    this.cursorMap.set(accountKey, cursor);
  }
}
