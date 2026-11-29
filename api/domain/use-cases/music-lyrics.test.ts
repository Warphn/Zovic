import { describe, expect, it } from "bun:test";
import { Music } from "../entities/music.ts";
import { NotFoundError, ValidationError } from "../errors/domain-error.ts";
import { MAX_LYRICS_LENGTH } from "../shared/lyrics.ts";
import { InMemoryLyricsRepository } from "../testing/in-memory-lyrics-repository.ts";
import { InMemoryMusicRepository } from "../testing/in-memory-music-repository.ts";
import { GetMusicLyrics, RemoveMusicLyrics, SetMusicLyrics } from "./music-lyrics.ts";

const NOW = new Date("2026-11-29T15:00:00Z");
const ADULT = "1995-03-12";
const MINOR = "2010-01-01";
const LYRICS = "Amou daquela vez como se fosse a última\nBeijou sua mulher como se fosse a última";

function makeMusic(id: number, isExplicit = false): Music {
  return Music.create({ id, name: `Música ${id}`, duration: 180, artistIds: [1], audioFile: "faixa.mp3", isExplicit });
}

function makeRepositories(...musics: Music[]) {
  const musicRepository = new InMemoryMusicRepository();
  for (const music of musics) musicRepository.items.set(music.id, music);
  return { musics: musicRepository, lyrics: new InMemoryLyricsRepository() };
}

/** Uma música com a letra já cadastrada, como o admin deixaria. */
async function withLyrics(music: Music) {
  const repositories = makeRepositories(music);
  await new SetMusicLyrics(repositories.musics, repositories.lyrics).execute(music.id, LYRICS);
  return repositories;
}

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.catch((error: unknown) => error);
}

describe("GetMusicLyrics (HU-31)", () => {
  it("entrega a letra da música que tem letra", async () => {
    const { musics, lyrics } = await withLyrics(makeMusic(1));

    const output = await new GetMusicLyrics(musics, lyrics).execute({ musicId: 1, birthdate: ADULT, now: NOW });

    expect(output).toEqual({ text: LYRICS });
  });

  it("recusa a música sem letra, para a tela mostrar o aviso de letra indisponível", async () => {
    const { musics, lyrics } = makeRepositories(makeMusic(1));

    const failure = await failureOf(new GetMusicLyrics(musics, lyrics).execute({ musicId: 1, birthdate: ADULT, now: NOW }));

    expect(failure).toBeInstanceOf(NotFoundError);
    expect(failure).toHaveProperty("message", "Lyrics not found");
  });

  it("recusa a música inexistente ou removida", async () => {
    const { musics, lyrics } = makeRepositories();

    const failure = await failureOf(new GetMusicLyrics(musics, lyrics).execute({ musicId: 1, birthdate: ADULT, now: NOW }));

    expect(failure).toBeInstanceOf(NotFoundError);
  });

  it("recusa a letra da música explícita para menor de idade", async () => {
    const { musics, lyrics } = await withLyrics(makeMusic(1, true));

    const failure = await failureOf(new GetMusicLyrics(musics, lyrics).execute({ musicId: 1, birthdate: MINOR, now: NOW }));

    expect(failure).toBeInstanceOf(NotFoundError);
    expect(failure).toHaveProperty("message", "Lyrics not found");
  });

  it("entrega a letra da música explícita para admin", async () => {
    const { musics, lyrics } = await withLyrics(makeMusic(1, true));

    const output = await new GetMusicLyrics(musics, lyrics).execute({ musicId: 1, birthdate: null, now: NOW, isAdmin: true });

    expect(output).toEqual({ text: LYRICS });
  });
});

describe("SetMusicLyrics (HU-31)", () => {
  it("cadastra a letra e liga a música a ela", async () => {
    const { musics, lyrics } = makeRepositories(makeMusic(1));

    const output = await new SetMusicLyrics(musics, lyrics).execute(1, `  ${LYRICS}\n`);

    expect(output).toEqual({ text: LYRICS });
    const lyricsId = musics.items.get(1)?.lyricsId;
    expect(lyricsId).not.toBeNull();
    expect(lyrics.texts.get(lyricsId!)).toBe(LYRICS);
  });

  it("troca o texto da letra que a música já tem, sem criar outra", async () => {
    const { musics, lyrics } = await withLyrics(makeMusic(1));
    const lyricsId = musics.items.get(1)?.lyricsId;

    await new SetMusicLyrics(musics, lyrics).execute(1, "Outra letra");

    expect(musics.items.get(1)?.lyricsId).toBe(lyricsId);
    expect([...lyrics.texts.values()]).toEqual(["Outra letra"]);
  });

  it("troca as quebras de linha do Windows por \\n", async () => {
    const { musics, lyrics } = makeRepositories(makeMusic(1));

    const output = await new SetMusicLyrics(musics, lyrics).execute(1, "Primeira\r\nSegunda");

    expect(output.text).toBe("Primeira\nSegunda");
  });

  it.each(["", "   \n  ", "a".repeat(MAX_LYRICS_LENGTH + 1)])("recusa o texto %#", async (text) => {
    const { musics, lyrics } = makeRepositories(makeMusic(1));

    const failure = await failureOf(new SetMusicLyrics(musics, lyrics).execute(1, text));

    expect(failure).toBeInstanceOf(ValidationError);
    expect(lyrics.texts.size).toBe(0);
  });

  it("recusa a música inexistente", async () => {
    const { musics, lyrics } = makeRepositories();

    const failure = await failureOf(new SetMusicLyrics(musics, lyrics).execute(1, LYRICS));

    expect(failure).toBeInstanceOf(NotFoundError);
  });

  it("apaga a letra nova se a música não for salva", async () => {
    const { musics, lyrics } = makeRepositories(makeMusic(1));
    musics.save = () => Promise.reject(new Error("banco fora do ar"));

    const failure = await failureOf(new SetMusicLyrics(musics, lyrics).execute(1, LYRICS));

    expect(failure).toHaveProperty("message", "banco fora do ar");
    expect(lyrics.texts.size).toBe(0);
  });
});

describe("RemoveMusicLyrics (HU-31)", () => {
  it("tira a letra da música e apaga o texto", async () => {
    const { musics, lyrics } = await withLyrics(makeMusic(1));

    await new RemoveMusicLyrics(musics, lyrics).execute(1);

    expect(musics.items.get(1)?.lyricsId).toBeNull();
    expect(lyrics.texts.size).toBe(0);
  });

  it("não é erro tirar a letra de uma música sem letra", async () => {
    const { musics, lyrics } = makeRepositories(makeMusic(1));

    await new RemoveMusicLyrics(musics, lyrics).execute(1);

    expect(musics.items.get(1)?.lyricsId).toBeNull();
  });

  it("recusa a música inexistente", async () => {
    const { musics, lyrics } = makeRepositories();

    const failure = await failureOf(new RemoveMusicLyrics(musics, lyrics).execute(1));

    expect(failure).toBeInstanceOf(NotFoundError);
  });
});
