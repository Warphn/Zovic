import type { LyricsRepository } from "../ports/lyrics-repository.ts";

/** Fake do port para os testes de domínio: as letras num mapa, com ids sequenciais. */
export class InMemoryLyricsRepository implements LyricsRepository {
  readonly texts = new Map<number, string>();
  private lastId = 0;

  async create(text: string): Promise<number> {
    this.lastId += 1;
    this.texts.set(this.lastId, text);
    return this.lastId;
  }

  async replace(id: number, text: string): Promise<void> {
    this.texts.set(id, text);
  }

  async findText(id: number): Promise<string | null> {
    return this.texts.get(id) ?? null;
  }

  async remove(id: number): Promise<void> {
    this.texts.delete(id);
  }
}
