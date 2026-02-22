import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Deduplicator } from "../domain/interfaces.js";

interface DedupeData {
  keys: string[];
}

export class FileDedupeStore implements Deduplicator {
  private readonly filePath: string;
  private readonly seen: Set<string>;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.seen = new Set(this.readData().keys);
  }

  has(key: string): boolean {
    return this.seen.has(key);
  }

  add(key: string): void {
    this.seen.add(key);
    this.flush();
  }

  private readData(): DedupeData {
    if (!existsSync(this.filePath)) {
      return { keys: [] };
    }

    const raw = readFileSync(this.filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as DedupeData).keys)) {
      return { keys: [] };
    }

    return parsed as DedupeData;
  }

  private flush(): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    writeFileSync(this.filePath, JSON.stringify({ keys: [...this.seen] }, null, 2), "utf8");
  }
}
