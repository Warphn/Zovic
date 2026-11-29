import type { Music } from "../entities/music.ts";
import type { MusicRepository } from "../ports/music-repository.ts";

/** Só as músicas ativas: uma removida não está no mapa, como o repositório real não a devolve. */
export class InMemoryMusicRepository implements MusicRepository {
  readonly items = new Map<number, Music>();

  async nextId(): Promise<number> {
    return this.items.size + 1;
  }

  async save(music: Music): Promise<void> {
    this.items.set(music.id, music);
  }

  async findById(id: number): Promise<Music | null> {
    return this.items.get(id) ?? null;
  }

  async findByIds(ids: number[]): Promise<Music[]> {
    return ids.flatMap((id) => this.items.get(id) ?? []);
  }
}
