import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { Pool, types } from "pg";
import { createAuth } from "../auth/create-auth.ts";
import { composeApp } from "../../infra/composition-root.ts";

// Curtidas de comentários (HU-37) pela app Express real (composeApp), com sessão do Better Auth e o
// banco de verdade. Pool próprio: o singleton de infra/db/pool.ts é encerrado pelo auth-flow.test.ts.
// Ele lê `date` como "AAAA-MM-DD", como o singleton: os casos de uso de comentário buscam a data de
// nascimento no UserRepository, e o isMinor só entende esse formato.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  types: {
    getTypeParser: (oid, format) =>
      oid === types.builtins.DATE ? (value: string) => value : types.getTypeParser(oid, format),
  },
});

const ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@comment-likes.zovic.test";
const MUSIC_NAME = "Música do teste de curtidas de comentário";
const MINOR_BIRTHDATE = "2015-06-01";

interface Account {
  id: number;
  cookie: string;
}

let server: Server;
let baseUrl: string;
let musicId: number;
let author: Account;

function call(method: string, path: string, cookie: string | null) {
  return fetch(`${baseUrl}/api${path}`, {
    method,
    headers: { Origin: ORIGIN, ...(cookie ? { Cookie: cookie } : {}) },
  });
}

interface ListedComment {
  id: number;
  likeCount: number;
  isLikedByMe: boolean;
}

async function json<T>(res: Response): Promise<T> {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return (await res.json()) as T;
}

async function createAccount(label: string): Promise<Account> {
  const email = `${label}-${crypto.randomUUID().slice(0, 8)}${EMAIL_DOMAIN}`;
  const res = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ name: `Teste ${label}`, email, password: "uma-senha-longa", birthdate: "1995-03-12" }),
  });
  const raw = res.headers.getSetCookie().find((cookie) => /session_token=/.test(cookie));
  if (!raw) throw new Error(`Sign-up failed with ${res.status}`);
  const { rows } = await pool.query<{ id: number }>('SELECT id FROM "user" WHERE email = $1', [email]);
  return { id: rows[0]!.id, cookie: raw.split(";")[0]! };
}

async function insertComment(authorId: number, options: { isDeleted?: boolean } = {}): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    `INSERT INTO comments (music_id, user_id, comment, deleted_at) VALUES ($1, $2, 'Esse baixo!', $3) RETURNING id`,
    [musicId, authorId, options.isDeleted ? new Date() : null],
  );
  return rows[0]!.id;
}

async function countLikes(commentId: number): Promise<number> {
  const { rows } = await pool.query<{ total: number }>(
    "SELECT count(*)::int AS total FROM comment_likes WHERE comment_id = $1",
    [commentId],
  );
  return rows[0]!.total;
}

const like = (account: Account, commentId: number | string) => call("PUT", `/comments/${commentId}/like`, account.cookie);
const unlike = (account: Account, commentId: number | string) =>
  call("DELETE", `/comments/${commentId}/like`, account.cookie);

beforeAll(async () => {
  const auth = createAuth(pool, {
    secret: "comment-likes-routes-test-secret-32chars",
    baseURL: "http://localhost:3333",
    trustedOrigins: [ORIGIN],
    cookieSecure: false,
    rateLimit: false,
  });
  server = composeApp(auth, null, [ORIGIN], pool).listen(0);
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("Test server has no port");
  baseUrl = `http://127.0.0.1:${address.port}`;

  const { rows } = await pool.query<{ id: number }>("INSERT INTO musics (name, duration) VALUES ($1, 180) RETURNING id", [
    MUSIC_NAME,
  ]);
  musicId = rows[0]!.id;
  author = await createAccount("autor");
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  // Apagar a música apaga os comentários, e os comentários levam as curtidas (ON DELETE CASCADE)
  await pool.query("DELETE FROM musics WHERE name = $1", [MUSIC_NAME]);
  await pool.query(`DELETE FROM "user" WHERE email LIKE $1`, [`%${EMAIL_DOMAIN}`]);
  await pool.end();
});

describe("Curtidas de comentários (HU-37)", () => {
  it("exigem sessão", async () => {
    const commentId = await insertComment(author.id);

    expect((await call("PUT", `/comments/${commentId}/like`, null)).status).toBe(401);
    expect((await call("DELETE", `/comments/${commentId}/like`, null)).status).toBe(401);
  });

  it("critério 1: curtir soma 1, curtir de novo não duplica, e descurtir volta ao anterior", async () => {
    const liker = await createAccount("curte");
    const commentId = await insertComment(author.id);

    expect((await like(liker, commentId)).status).toBe(204);
    expect((await like(liker, commentId)).status).toBe(204);
    expect(await countLikes(commentId)).toBe(1);

    expect((await unlike(liker, commentId)).status).toBe(204);
    expect(await countLikes(commentId)).toBe(0);
  });

  it("a listagem mostra o número de curtidas e se quem vê curtiu", async () => {
    const liker = await createAccount("listagem");
    const commentId = await insertComment(author.id);
    await like(liker, commentId);

    const asLiker = await call("GET", `/musics/${musicId}/comments`, liker.cookie);
    const asAuthor = await call("GET", `/musics/${musicId}/comments`, author.cookie);

    const likedByLiker = (await json<ListedComment[]>(asLiker)).find((comment) => comment.id === commentId);
    const likedByAuthor = (await json<ListedComment[]>(asAuthor)).find((comment) => comment.id === commentId);
    expect(likedByLiker).toMatchObject({ likeCount: 1, isLikedByMe: true });
    expect(likedByAuthor).toMatchObject({ likeCount: 1, isLikedByMe: false });
  });

  it("critério 2: o autor não curte o próprio comentário", async () => {
    const commentId = await insertComment(author.id);

    expect((await like(author, commentId)).status).toBe(409);
    expect(await countLikes(commentId)).toBe(0);
  });

  it("critério 3: menor de idade não curte nem descurte", async () => {
    const minor = await createAccount("menor");
    await pool.query(`UPDATE "user" SET birthdate = $1 WHERE id = $2`, [MINOR_BIRTHDATE, minor.id]);
    const commentId = await insertComment(author.id);

    expect((await like(minor, commentId)).status).toBe(403);
    expect((await unlike(minor, commentId)).status).toBe(403);
    expect(await countLikes(commentId)).toBe(0);
  });

  it("comentário removido ou inexistente dá 404, e id inválido dá 400", async () => {
    const liker = await createAccount("removido");
    const removedCommentId = await insertComment(author.id, { isDeleted: true });

    expect((await like(liker, removedCommentId)).status).toBe(404);
    expect((await like(liker, 2_147_483_647)).status).toBe(404);
    expect((await like(liker, "abc")).status).toBe(400);
  });
});
