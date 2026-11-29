import type { Pool } from "pg";
import type { LyricsRepository } from "../../domain/ports/lyrics-repository.ts";

export class PostgresLyricsRepository implements LyricsRepository {
  constructor(private readonly pool: Pool) {}

  async create(text: string): Promise<number> {
    const { rows } = await this.pool.query<{ id: number }>("INSERT INTO lyrics (content) VALUES ($1) RETURNING id", [text]);
    return rows[0]!.id;
  }

  async replace(id: number, text: string): Promise<void> {
    await this.pool.query("UPDATE lyrics SET content = $2 WHERE id = $1", [id, text]);
  }

  async findText(id: number): Promise<string | null> {
    const { rows } = await this.pool.query<{ content: string }>("SELECT content FROM lyrics WHERE id = $1", [id]);
    return rows[0]?.content ?? null;
  }

  async remove(id: number): Promise<void> {
    await this.pool.query("DELETE FROM lyrics WHERE id = $1", [id]);
  }
}
