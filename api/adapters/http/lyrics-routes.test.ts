import type { Server } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { Pool } from "pg";
import { createAuth } from "../auth/create-auth.ts";
import { LocalFileStorage } from "../storage/local-file-storage.ts";
import { composeApp } from "../../infra/composition-root.ts";
import { deletePlansOfAccounts, subscribeAccount } from "./testing/subscriptions.ts";

// Letra da música (HU-31) pela app Express real (composeApp), com sessão do Better Auth e o banco de verdade.
// Pool próprio: o singleton de infra/db/pool.ts é encerrado pelo auth-flow.test.ts, que roda no mesmo processo.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const ORIGIN = "http://localhost:3000";
const EMAIL_DOMAIN = "@lyrics-routes.zovic.test";
const MUSIC_NAME_PREFIX = "Música do teste de letra";
const MINOR_BIRTHDATE = "2012-05-01";
const LYRICS = "Amou daquela vez como se fosse a última\nBeijou sua mulher como se fosse a única";

interface Account {
  id: number;
  cookie: string;
}

let server: Server;
let baseUrl: string;
let audioDir: string;
let coverDir: string;
let subscriber: Account;
let admin: Account;

function call(path: string, cookie: string | null, init: RequestInit = {}) {
  return fetch(`${baseUrl}/api${path}`, {
    ...init,
    headers: { Origin: ORIGIN, "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
  });
}

const getLyrics = (musicId: number | string, cookie: string | null) => call(`/musics/${musicId}/lyrics`, cookie);

const putLyrics = (musicId: number, body: unknown, cookie: string = admin.cookie) =>
  call(`/admin/musics/${musicId}/lyrics`, cookie, { method: "PUT", body: JSON.stringify(body) });

const deleteLyrics = (musicId: number, cookie: string = admin.cookie) =>
  call(`/admin/musics/${musicId}/lyrics`, cookie, { method: "DELETE" });

async function createAccount(label: string): Promise<Account> {
  const email = `${label}-${crypto.randomUUID().slice(0, 8)}${EMAIL_DOMAIN}`;
  const res = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ name: `Teste ${label}`, email, password: "uma-senha-longa", birthdate: "1995-03-12" }),
  });
  const raw = res.headers.getSetCookie().find((cookie) => /session_token=/.test(cookie));
  if (!raw) throw new Error(`Sign-up failed with ${res.status}`);
  const { rows } = await pool.query<{ id: number }>('SELECT id FROM "user" WHERE email = $1', [email.toLowerCase()]);
  return { id: rows[0]!.id, cookie: raw.split(";")[0]! };
}

async function createSubscriber(label: string): Promise<Account> {
  const account = await createAccount(label);
  await subscribeAccount(baseUrl, account.cookie);
  return account;
}

async function insertMusic(name: string, isExplicit = false): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    "INSERT INTO musics (name, duration, audio_file, is_explicit) VALUES ($1, 180, 'faixa.mp3', $2) RETURNING id",
    [`${MUSIC_NAME_PREFIX} ${name}`, isExplicit],
  );
  return rows[0]!.id;
}

async function lyricsIdOf(musicId: number): Promise<number | null> {
  const { rows } = await pool.query<{ lyrics_id: number | null }>("SELECT lyrics_id FROM musics WHERE id = $1", [musicId]);
  return rows[0]!.lyrics_id;
}

beforeAll(async () => {
  const auth = createAuth(pool, {
    secret: "lyrics-routes-test-secret-with-32-chars",
    baseURL: "http://localhost:3333",
    trustedOrigins: [ORIGIN],
    cookieSecure: false,
    rateLimit: false,
  });
  audioDir = await mkdtemp(join(tmpdir(), "zovic-lyrics-audio-"));
  coverDir = await mkdtemp(join(tmpdir(), "zovic-lyrics-covers-"));
  const storages = { audio: new LocalFileStorage(audioDir), covers: new LocalFileStorage(coverDir) };
  server = composeApp(auth, null, [ORIGIN], pool, storages).listen(0);
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("Test server has no port");
  baseUrl = `http://127.0.0.1:${address.port}`;

  subscriber = await createSubscriber("assinante");
  admin = await createAccount("admin");
  await pool.query(`UPDATE "user" SET role = 'admin' WHERE id = $1`, [admin.id]);
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await deletePlansOfAccounts(pool, `%${EMAIL_DOMAIN}`);
  await pool.query(`DELETE FROM "user" WHERE email LIKE $1`, [`%${EMAIL_DOMAIN}`]);
  const { rows } = await pool.query<{ lyrics_id: number | null }>("SELECT lyrics_id FROM musics WHERE name LIKE $1", [
    `${MUSIC_NAME_PREFIX}%`,
  ]);
  await pool.query("DELETE FROM musics WHERE name LIKE $1", [`${MUSIC_NAME_PREFIX}%`]);
  await pool.query("DELETE FROM lyrics WHERE id = ANY($1::integer[])", [rows.map((row) => row.lyrics_id)]);
  await pool.end();
  await rm(audioDir, { recursive: true, force: true });
  await rm(coverDir, { recursive: true, force: true });
});

describe("GET /musics/:id/lyrics (HU-31)", () => {
  it("dado uma música com letra, o assinante vê o texto", async () => {
    const musicId = await insertMusic("com letra");
    expect((await putLyrics(musicId, { text: LYRICS })).status).toBe(200);

    const res = await getLyrics(musicId, subscriber.cookie);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: LYRICS });
  });

  it("dado uma música sem letra, responde 404 para a tela mostrar a letra indisponível", async () => {
    const musicId = await insertMusic("sem letra");

    const res = await getLyrics(musicId, subscriber.cookie);

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: "NOT_FOUND", message: "Lyrics not found" });
  });

  it("esconde a letra da música explícita de menor de idade", async () => {
    const musicId = await insertMusic("explícita", true);
    await putLyrics(musicId, { text: LYRICS });
    const minor = await createSubscriber("menor");
    await pool.query('UPDATE "user" SET birthdate = $1 WHERE id = $2', [MINOR_BIRTHDATE, minor.id]);

    expect((await getLyrics(musicId, minor.cookie)).status).toBe(404);
    expect((await getLyrics(musicId, subscriber.cookie)).status).toBe(200);
  });

  it("exige sessão e assinatura", async () => {
    const musicId = await insertMusic("fechada");
    const withoutPlan = await createAccount("sem-plano");

    expect((await getLyrics(musicId, null)).status).toBe(401);
    expect((await getLyrics(musicId, withoutPlan.cookie)).status).toBe(403);
  });
});

describe("PUT e DELETE /admin/musics/:id/lyrics (HU-31)", () => {
  it("troca a letra sem criar outra linha em lyrics", async () => {
    const musicId = await insertMusic("trocada");
    await putLyrics(musicId, { text: LYRICS });
    const lyricsId = await lyricsIdOf(musicId);

    const res = await putLyrics(musicId, { text: "Outra letra" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "Outra letra" });
    expect(await lyricsIdOf(musicId)).toBe(lyricsId);
  });

  it("tira a letra e apaga o texto", async () => {
    const musicId = await insertMusic("tirada");
    await putLyrics(musicId, { text: LYRICS });
    const lyricsId = await lyricsIdOf(musicId);

    expect((await deleteLyrics(musicId)).status).toBe(204);

    expect(await lyricsIdOf(musicId)).toBeNull();
    const { rowCount } = await pool.query("SELECT 1 FROM lyrics WHERE id = $1", [lyricsId]);
    expect(rowCount).toBe(0);
    expect((await getLyrics(musicId, subscriber.cookie)).status).toBe(404);
  });

  it("recusa o texto vazio", async () => {
    const musicId = await insertMusic("vazia");

    const res = await putLyrics(musicId, { text: "   " });

    expect(res.status).toBe(400);
    expect(await lyricsIdOf(musicId)).toBeNull();
  });

  it("responde 404 para música inexistente", async () => {
    expect((await putLyrics(999_999_999, { text: LYRICS })).status).toBe(404);
  });

  it("é só para admin", async () => {
    const musicId = await insertMusic("só admin");

    expect((await putLyrics(musicId, { text: LYRICS }, subscriber.cookie)).status).toBe(403);
    expect((await deleteLyrics(musicId, subscriber.cookie)).status).toBe(403);
  });
});
