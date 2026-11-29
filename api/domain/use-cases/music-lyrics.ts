import type { Music } from "../entities/music.ts";
import { NotFoundError } from "../errors/domain-error.ts";
import type { LyricsRepository } from "../ports/lyrics-repository.ts";
import type { MusicRepository } from "../ports/music-repository.ts";
import { canSeeExplicit } from "../shared/age.ts";
import { validateLyrics } from "../shared/lyrics.ts";

// A letra em texto da HU-31: o admin cadastra, troca ou tira; o assinante lê no player.

export interface LyricsOutput {
  text: string;
}

export interface GetMusicLyricsInput {
  musicId: number;
  /** "AAAA-MM-DD" de quem pede; null conta como menor de idade. */
  birthdate: string | null;
  now: Date;
  isAdmin?: boolean;
}

/**
 * Entrega a letra da música. Sem letra é NotFoundError, e a tela mostra "Letra indisponível".
 * Como no áudio, a explícita para menor dá o mesmo erro, para não revelar que ela existe.
 */
export class GetMusicLyrics {
  constructor(
    private readonly musics: MusicRepository,
    private readonly lyrics: LyricsRepository,
  ) {}

  async execute({ musicId, birthdate, now, isAdmin = false }: GetMusicLyricsInput): Promise<LyricsOutput> {
    const music = await this.musics.findById(musicId);
    if (!music || music.lyricsId === null) throw new NotFoundError("Lyrics not found");
    if (music.isExplicit && !canSeeExplicit(birthdate, now, isAdmin)) throw new NotFoundError("Lyrics not found");
    const text = await this.lyrics.findText(music.lyricsId);
    if (text === null) throw new NotFoundError("Lyrics not found");
    return { text };
  }
}

/** Cadastra a letra da música, ou troca a que ela já tem. */
export class SetMusicLyrics {
  constructor(
    private readonly musics: MusicRepository,
    private readonly lyrics: LyricsRepository,
  ) {}

  async execute(musicId: number, rawText: string): Promise<LyricsOutput> {
    const music = await findMusic(this.musics, musicId);
    const text = validateLyrics(rawText);
    if (music.lyricsId !== null) {
      await this.lyrics.replace(music.lyricsId, text);
      return { text };
    }

    // A letra nova só fica se a música for salva apontando para ela, para não sobrar letra solta.
    const lyricsId = await this.lyrics.create(text);
    try {
      music.changeLyrics(lyricsId);
      await this.musics.save(music);
    } catch (error) {
      await this.lyrics.remove(lyricsId);
      throw error;
    }
    return { text };
  }
}

/** Tira a letra da música. Tirar de uma música sem letra não é erro. */
export class RemoveMusicLyrics {
  constructor(
    private readonly musics: MusicRepository,
    private readonly lyrics: LyricsRepository,
  ) {}

  async execute(musicId: number): Promise<void> {
    const music = await findMusic(this.musics, musicId);
    const lyricsId = music.lyricsId;
    if (lyricsId === null) return;
    music.changeLyrics(null);
    await this.musics.save(music);
    await this.lyrics.remove(lyricsId);
  }
}

async function findMusic(musics: MusicRepository, musicId: number): Promise<Music> {
  const music = await musics.findById(musicId);
  if (!music) throw new NotFoundError("Music not found");
  return music;
}
