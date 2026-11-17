import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { Pool } from "pg";
import { PostgresCommentLikes } from "./postgres-comment-likes.ts";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const commentLikes = new PostgresCommentLikes(pool);

let authorId: number;
let likerId: number;
let musicId: number;
const createdCommentIds: number[] = [];

async function createComment(): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO comments (music_id, user_id, comment) VALUES ($1, $2, 'Comentário curtido') RETURNING id`,
    [musicId, authorId],
  );
  const commentId = rows[0]!.id;
  createdCommentIds.push(commentId);
  return commentId;
}

async function countLikes(commentId: number): Promise<number> {
  const { rows } = await pool.query<{ total: number }>(
    "SELECT count(*)::int AS total FROM comment_likes WHERE comment_id = $1",
    [commentId],
  );
  return rows[0]!.total;
}

beforeAll(async () => {
  const author = await pool.query<{ id: number }>(
    `INSERT INTO "user" (name, birthdate) VALUES ('Autor do comentário', '1990-01-01') RETURNING id`,
  );
  authorId = author.rows[0]!.id;

  const liker = await pool.query<{ id: number }>(
    `INSERT INTO "user" (name, birthdate) VALUES ('Quem curte', '1992-05-10') RETURNING id`,
  );
  likerId = liker.rows[0]!.id;

  const music = await pool.query<{ id: number }>(
    `INSERT INTO musics (name, duration) VALUES ('Música dos comentários curtidos', 210) RETURNING id`,
  );
  musicId = music.rows[0]!.id;
});

afterAll(async () => {
  await pool.query("DELETE FROM comments WHERE id = ANY($1::integer[])", [createdCommentIds]);
  await pool.query("DELETE FROM musics WHERE id = $1", [musicId]);
  await pool.query(`DELETE FROM "user" WHERE id = ANY($1::integer[])`, [[authorId, likerId]]);
  await pool.end();
});

describe("PostgresCommentLikes", () => {
  it("guarda uma curtida só, mesmo curtindo duas vezes", async () => {
    const commentId = await createComment();

    await commentLikes.like(commentId, likerId);
    await commentLikes.like(commentId, likerId);

    expect(await countLikes(commentId)).toBe(1);
  });

  it("descurtir apaga a curtida", async () => {
    const commentId = await createComment();
    await commentLikes.like(commentId, likerId);

    await commentLikes.unlike(commentId, likerId);

    expect(await countLikes(commentId)).toBe(0);
  });

  it("descurtir um comentário sem curtida não muda nada", async () => {
    const commentId = await createComment();

    await commentLikes.unlike(commentId, likerId);

    expect(await countLikes(commentId)).toBe(0);
  });

  it("apaga as curtidas junto com o comentário", async () => {
    const commentId = await createComment();
    await commentLikes.like(commentId, likerId);

    await pool.query("DELETE FROM comments WHERE id = $1", [commentId]);

    expect(await countLikes(commentId)).toBe(0);
  });
});
