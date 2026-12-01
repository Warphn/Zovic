import type { Pool } from "pg";
import type { CommentLikes } from "../../domain/ports/comment-likes.ts";

export class PostgresCommentLikes implements CommentLikes {
  constructor(private readonly pool: Pool) {}

  async like(commentId: number, userId: number): Promise<void> {
    await this.pool.query(
      `INSERT INTO comment_likes (comment_id, user_id) VALUES ($1, $2)
       ON CONFLICT (comment_id, user_id) DO NOTHING`,
      [commentId, userId],
    );
  }

  async unlike(commentId: number, userId: number): Promise<void> {
    await this.pool.query("DELETE FROM comment_likes WHERE comment_id = $1 AND user_id = $2", [commentId, userId]);
  }
}
