import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { Pool, types } from "pg";
import { createAuth } from "../auth/create-auth.ts";
import { composeApp } from "../../infra/composition-root.ts";

// Os comentários da capa (HU-38) pela app Express real (composeApp), com sessão do Better Auth e o
// banco de verdade. Pool próprio: o singleton de infra/db/pool.ts é encerrado pelo auth-flow.test.ts.
// Ele lê `date` como "AAAA-MM-DD", como o singleton, porque o isMinor só entende esse formato.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  types: {
    getTypeParser: (oid, format) =>
      oid === types.builtins.DATE ? (value: string) => value : types.getTypeParser(oid, format),
  },
});

const ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@cover-comments.zovic.test";
const MUSIC_NAME = "Música do teste de comentários na capa";
const MINOR_BIRTHDATE = "2015-06-01";

interface Account {
  id: number;
  cookie: string;
}

interface CoverComment {
  id: number;
  authorName: string;
  comment: string;
  timestamp: number;
  leavesAt: number;
  likeCount: number;
}

let server: Server;
let baseUrl: string;
let musicId: number;
let author: Account;
let viewer: Account;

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

/** Um comentário do autor no momento dado, curtido por `likers` contas novas. */
async function insertComment(timestamp: number | null, likers: number): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    "INSERT INTO comments (music_id, user_id, comment, timestamp) VALUES ($1, $2, $3, $4) RETURNING id",
    [musicId, author.id, `Comentário em ${timestamp}`, timestamp],
  );
  const commentId = rows[0]!.id;
  for (let index = 0; index < likers; index++) {
    const liker = await createAccount("curte");
    await pool.query("INSERT INTO comment_likes (comment_id, user_id) VALUES ($1, $2)", [commentId, liker.id]);
  }
  return commentId;
}

function listCover(account: Account | null) {
  return fetch(`${baseUrl}/api/musics/${musicId}/comments/cover`, {
    headers: { Origin: ORIGIN, ...(account ? { Cookie: account.cookie } : {}) },
  });
}

beforeAll(async () => {
  const auth = createAuth(pool, {
    secret: "cover-comments-routes-test-secret-32ch",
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
  viewer = await createAccount("ouvinte");
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  // Apagar a música apaga os comentários, e os comentários levam as curtidas (ON DELETE CASCADE)
  await pool.query("DELETE FROM musics WHERE name = $1", [MUSIC_NAME]);
  await pool.query(`DELETE FROM "user" WHERE email LIKE $1`, [`%${EMAIL_DOMAIN}`]);
  await pool.end();
});

describe("Comentários na capa (HU-38)", () => {
  it("exigem sessão", async () => {
    expect((await listCover(null)).status).toBe(401);
  });

  it("critérios 1 e 4: dos 5 entre 0:26 e 0:52, saem os 3 mais curtidos, e o sem momento fica de fora", async () => {
    await insertComment(27, 0);
    const mostLiked = await insertComment(30, 3);
    const secondMostLiked = await insertComment(40, 2);
    await insertComment(45, 0);
    const thirdMostLiked = await insertComment(51, 1);
    await insertComment(null, 4);

    const res = await listCover(viewer);

    expect(res.status).toBe(200);
    const cover = await json<CoverComment[]>(res);
    expect(cover.map((item) => item.id)).toEqual([mostLiked, secondMostLiked, thirdMostLiked]);
    expect(cover[0]).toEqual({
      id: mostLiked,
      authorName: "Teste autor",
      comment: "Comentário em 30",
      timestamp: 30,
      leavesAt: 52,
      likeCount: 3,
    });
  });

  it("critério 7: o menor de idade recebe a lista vazia", async () => {
    const minor = await createAccount("menor");
    await pool.query(`UPDATE "user" SET birthdate = $1 WHERE id = $2`, [MINOR_BIRTHDATE, minor.id]);

    const res = await listCover(minor);

    expect(res.status).toBe(200);
    expect(await json<CoverComment[]>(res)).toEqual([]);
  });
});
