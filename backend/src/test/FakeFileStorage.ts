import type { FileStorage } from "../domain/services/FileStorage.js";

export class FakeFileStorage implements FileStorage {
  private files = new Map<string, Buffer>();

  async save(storageKey: string, content: Buffer): Promise<void> {
    this.files.set(storageKey, Buffer.from(content));
  }

  async read(storageKey: string): Promise<Buffer> {
    const content = this.files.get(storageKey);
    if (!content) {
      throw new Error(`Missing file ${storageKey}`);
    }
    return Buffer.from(content);
  }

  async delete(storageKey: string): Promise<void> {
    this.files.delete(storageKey);
  }
}
