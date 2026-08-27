import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FileStorage } from "../../domain/services/FileStorage.js";

export class LocalFileStorage implements FileStorage {
  constructor(private readonly baseDir: string) {}

  private resolve(storageKey: string): string {
    const resolved = path.resolve(this.baseDir, storageKey);
    if (!resolved.startsWith(path.resolve(this.baseDir))) {
      throw new Error("Invalid storage key");
    }
    return resolved;
  }

  async save(storageKey: string, content: Buffer): Promise<void> {
    const filePath = this.resolve(storageKey);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, content);
  }

  async read(storageKey: string): Promise<Buffer> {
    return readFile(this.resolve(storageKey));
  }

  async delete(storageKey: string): Promise<void> {
    await rm(this.resolve(storageKey), { force: true });
  }
}
