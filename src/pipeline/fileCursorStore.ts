import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { CursorStore } from "../domain/interfaces.js";

type CursorData = Record<string, string | null>;

export class FileCursorStore implements CursorStore {
  private readonly filePath: string;
  private data: CursorData;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.data = this.readData();
  }

  get(accountKey: string): string | null {
    return this.data[accountKey] ?? null;
  }

  set(accountKey: string, cursor: string | null): void {
    this.data[accountKey] = cursor;
    this.flush();
  }

  private readData(): CursorData {
    if (!existsSync(this.filePath)) {
      return {};
    }

    const raw = readFileSync(this.filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") {
      return {};
    }

    return parsed as CursorData;
  }

  private flush(): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), "utf8");
  }
}
