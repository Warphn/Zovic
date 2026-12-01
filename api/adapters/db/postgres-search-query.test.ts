import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { Pool } from "pg";
import { Artist } from "../../domain/entities/artist.ts";
import { Music } from "../../domain/entities/music.ts";
import { Playlist } from "../../domain/entities/playlist.ts";
import { PostgresArtistRepository } from "./postgres-artist-repository.ts";
import { PostgresMusicRepository } from "./postgres-music-repository.ts";
import { PostgresPlaylistRepository } from "./postgres-playlist-repository.ts";
import { PostgresSearchQuery } from "./postgres-search-query.ts";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const artists = new PostgresArtistRepository(pool);
const musics = new PostgresMusicRepository(pool);
const playlists = new PostgresPlaylistRepository(pool);
const query = new PostgresSearchQuery(pool);

// Só letras: um token por execução, para nada do seed nem de outra execução casar com as buscas.
const T = `qz${Date.now().toString(36).replace(/\d/g, (d) => "abcdefghij"[Number(d)]!)}`;
const created = {
  album: [] as number[],
  artist: [] as number[],
  genre: [] as number[],
  musics: [] as number[],
  playlists: [] as number[],
  user: [] as number[],
};
// Um ano por execução, para o álbum do teste não dividir o ano com o seed nem com outra execução.
const SEARCH_YEAR = 1900 + (Date.now() % 1000);
let viewer: number;
let stranger: number;

async function insertUser(name: string): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(`INSERT INTO "user" (name) VALUES ($1) RETURNING id`, [name]);
  created.user.push(rows[0]!.id);
  return rows[0]!.id;
}

async function artist(name: string, deleted = false): Promise<Artist> {
  const id = await artists.nextId();
  created.artist.push(id);
  const entity = Artist.create({ id, name });
  if (deleted) entity.delete();
  await artists.save(entity);
  return entity;
}

async function music(name: string, artistIds: number[], deleted = false, isExplicit = false): Promise<Music> {
  const id = await musics.nextId();
  created.musics.push(id);
  const entity = Music.create({ id, name, duration: 200, artistIds, genreIds: [], audioFile: "teste.mp3", isExplicit });
  if (deleted) entity.delete();
  await musics.save(entity);
  return entity;
}

async function playlist(creatorId: number, name: string, options: { isPrivate?: boolean; deleted?: boolean } = {}) {
  const id = await playlists.nextId();
  created.playlists.push(id);
  const entity = Playlist.create({ id, creatorId, name, isPrivate: options.isPrivate ?? false });
  if (options.deleted) entity.delete();
  await playlists.save(entity);
  return entity;
}

async function album(
  name: string,
  artistIds: number[],
  options: { year?: number; musicIds?: number[]; deleted?: boolean } = {},
): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    "INSERT INTO album (name, year, deleted_at) VALUES ($1, $2, $3) RETURNING id",
    [name, options.year ?? null, options.deleted ? new Date() : null],
  );
  const albumId = rows[0]!.id;
  created.album.push(albumId);
  await pool.query("INSERT INTO album_artist (album_id, artist_id) SELECT $1, unnest($2::integer[])", [albumId, artistIds]);
  await pool.query(
    `INSERT INTO album_music (album_id, music_id, track_number)
     SELECT $1, music_id, ord FROM unnest($2::integer[]) WITH ORDINALITY AS t(music_id, ord)`,
    [albumId, options.musicIds ?? []],
  );
  return albumId;
}

async function genre(name: string, musicIds: number[] = [], deleted = false): Promise<number> {
  const { rows } = await pool.query<{ id: number }>(
    "INSERT INTO genre (name, color, deleted_at) VALUES ($1, '#E07A5F', $2) RETURNING id",
    [name, deleted ? new Date() : null],
  );
  const genreId = rows[0]!.id;
  created.genre.push(genreId);
  await pool.query("INSERT INTO genre_music (genre_id, music_id) SELECT $1, unnest($2::integer[])", [genreId, musicIds]);
  return genreId;
}

async function addToPlaylist(playlistId: number, musicIds: number[]): Promise<void> {
  await pool.query(
    `INSERT INTO music_playlist (music_id, playlist_id, position)
     SELECT music_id, $2, ord - 1 FROM unnest($1::integer[]) WITH ORDINALITY AS t(music_id, ord)`,
    [musicIds, playlistId],
  );
}

const search = (term: string, limit = 10, includeExplicit = true) =>
  query.search({ term, viewerId: viewer, limit, includeExplicit });
const names = (items: { name: string }[]) => items.map((item) => item.name);

beforeAll(async () => {
  viewer = await insertUser("Search viewer");
  stranger = await insertUser("Search stranger");
});

afterAll(async () => {
  // As associativas somem pelo ON DELETE CASCADE.
  for (const [table, ids] of Object.entries(created)) {
    await pool.query(`DELETE FROM "${table}" WHERE id = ANY($1::integer[])`, [ids]);
  }
  await pool.end();
});

describe("PostgresSearchQuery", () => {
  it("não diferencia maiúsculas nem acentos", async () => {
    await artist(`Água${T} Viva`);
    await artist(`ÇÃO${T}`);

    const semAcento = await search(`agua${T}`);
    const maiusculas = await search(`CAO${T}`);

    expect(names(semAcento.artists)).toEqual([`Água${T} Viva`]);
    expect(names(maiusculas.artists)).toEqual([`ÇÃO${T}`]);
  });

  it("ordena: começa com o termo, depois palavra que começa, depois no meio; empate em ordem alfabética", async () => {
    const term = `${T}rock`;
    await artist(`Indie ${term}`);
    await artist(`Ab${term}`);
    await artist(`${term} Zeta`);
    await artist(`${term} Alfa`);
    await artist(`Pós-${term}`);

    const { artists: found } = await search(term);

    expect(names(found)).toEqual([`${term} Alfa`, `${term} Zeta`, `Indie ${term}`, `Pós-${term}`, `Ab${term}`]);
  });

  it("trata % e _ como texto, não como curinga", async () => {
    await artist(`${T}curinga`);
    await artist(`${T}50% off`);

    expect(names((await search(`${T}%`)).artists)).toEqual([]);
    expect(names((await search(`${T}_uringa`)).artists)).toEqual([]);
    expect(names((await search(`${T}50%`)).artists)).toEqual([`${T}50% off`]);
  });

  it("acha música pelo nome dos artistas e devolve só os artistas ativos", async () => {
    const principal = await artist(`Banda${T}`);
    const convidado = await artist(`Convidado${T}`);
    const apagado = await artist(`Apagado${T}`, true);
    const faixa = await music("Canção qualquer", [convidado.id, principal.id, apagado.id]);

    const { musics: found } = await search(`banda${T}`);

    expect(found).toEqual([
      {
        id: faixa.id,
        name: "Canção qualquer",
        duration: 200,
        artists: [
          { id: principal.id, name: `Banda${T}` },
          { id: convidado.id, name: `Convidado${T}` },
        ],
      },
    ]);
  });

  it("conta só as músicas ativas do artista e deixa de fora o que foi apagado", async () => {
    const ativo = await artist(`Contado${T}`);
    await artist(`Contado${T} apagado`, true);
    await music(`Faixa${T} um`, [ativo.id]);
    await music(`Faixa${T} dois`, [ativo.id]);
    await music(`Faixa${T} apagada`, [ativo.id], true);

    const porArtista = await search(`contado${T}`);
    const porMusica = await search(`faixa${T}`);

    expect(porArtista.artists).toEqual([{ id: ativo.id, name: `Contado${T}`, musicCount: 2, imageUrl: null }]);
    expect(names(porMusica.musics)).toEqual([`Faixa${T} dois`, `Faixa${T} um`]);
  });

  it("mostra playlists públicas de qualquer pessoa e privadas só de quem é membro", async () => {
    const term = `Lista${T}`;
    await playlist(stranger, `${term} pública de outro`);
    await playlist(stranger, `${term} privada de outro`, { isPrivate: true });
    await playlist(viewer, `${term} privada minha`, { isPrivate: true });
    await playlist(viewer, `${term} apagada`, { deleted: true });
    const compartilhada = await playlist(stranger, `${term} privada compartilhada`, { isPrivate: true });
    await playlists.addMember(compartilhada.id, viewer);

    const { playlists: found } = await search(term);

    expect(names(found)).toEqual([`${term} privada compartilhada`, `${term} privada minha`, `${term} pública de outro`]);
  });

  it("conta as músicas ativas da playlist", async () => {
    const dono = await artist(`Dono${T}`);
    const ativa = await music("Ativa", [dono.id]);
    const apagada = await music("Apagada", [dono.id], true);
    const lista = await playlist(viewer, `Contagem${T}`);
    await addToPlaylist(lista.id, [ativa.id, apagada.id]);

    const { playlists: found } = await search(`contagem${T}`);

    expect(found).toEqual([{ id: lista.id, name: `Contagem${T}`, isPrivate: false, color: null, musicCount: 1, coverUrl: null }]);
  });

  it("respeita o limite em cada grupo", async () => {
    const term = `Limite${T}`;
    const dono = await artist(`${term} artista 1`);
    await artist(`${term} artista 2`);
    await music(`${term} música 1`, [dono.id]);
    await music(`${term} música 2`, [dono.id]);

    const result = await search(term, 1);

    expect(result.artists).toHaveLength(1);
    expect(result.musics).toHaveLength(1);
  });

  it("esconde a música explícita e tira ela das contagens quando includeExplicit é falso", async () => {
    const dono = await artist(`Explicito${T}`);
    const comum = await music(`Faixa explicito${T} comum`, [dono.id]);
    const explicita = await music(`Faixa explicito${T} proibida`, [dono.id], false, true);
    const lista = await playlist(viewer, `Lista explicito${T}`);
    await addToPlaylist(lista.id, [comum.id, explicita.id]);

    const forAdult = await search(`explicito${T}`);
    const forMinor = await search(`explicito${T}`, 10, false);

    expect(names(forAdult.musics)).toEqual([`Faixa explicito${T} comum`, `Faixa explicito${T} proibida`]);
    expect(names(forMinor.musics)).toEqual([`Faixa explicito${T} comum`]);
    expect(forAdult.artists.map((found) => found.musicCount)).toEqual([2]);
    expect(forMinor.artists.map((found) => found.musicCount)).toEqual([1]);
    expect(forAdult.playlists.map((found) => found.musicCount)).toEqual([2]);
    expect(forMinor.playlists.map((found) => found.musicCount)).toEqual([1]);
  });

  it("critério da HU-12: acha o álbum pelo nome, sem diferenciar acentos, com o ano, os artistas ativos e a contagem", async () => {
    const dono = await artist(`Dono do álbum${T}`);
    const apagado = await artist(`Ex-integrante${T}`, true);
    const faixa = await music("Faixa do álbum", [dono.id]);
    const faixaApagada = await music("Faixa apagada do álbum", [dono.id], true);
    const albumId = await album(`Álbum${T} de estreia`, [dono.id, apagado.id], {
      year: 2020,
      musicIds: [faixa.id, faixaApagada.id],
    });

    const { albums: found } = await search(`album${T}`);

    expect(found).toEqual([
      {
        id: albumId,
        name: `Álbum${T} de estreia`,
        year: 2020,
        artists: [{ id: dono.id, name: `Dono do álbum${T}` }],
        musicCount: 1,
        coverUrl: null,
      },
    ]);
  });

  it("deixa de fora o álbum removido e ordena os álbuns como os outros grupos", async () => {
    const dono = await artist(`Discografia${T}`);
    await album(`Ao vivo disco${T}`, [dono.id]);
    await album(`Disco${T} removido`, [dono.id], { deleted: true });
    await album(`Disco${T} novo`, [dono.id]);

    const { albums: found } = await search(`disco${T}`);

    expect(names(found)).toEqual([`Disco${T} novo`, `Ao vivo disco${T}`]);
  });

  it("tira a música explícita da contagem do álbum quando includeExplicit é falso", async () => {
    const dono = await artist(`Album explicito${T}`);
    const comum = await music("Comum", [dono.id]);
    const explicita = await music("Proibida", [dono.id], false, true);
    await album(`Disco explicito${T}`, [dono.id], { musicIds: [comum.id, explicita.id] });

    const forAdult = await search(`disco explicito${T}`);
    const forMinor = await search(`disco explicito${T}`, 10, false);

    expect(forAdult.albums.map((found) => found.musicCount)).toEqual([2]);
    expect(forMinor.albums.map((found) => found.musicCount)).toEqual([1]);
  });

  it("acha o álbum pelo ano exato, mas não por parte dele", async () => {
    const dono = await artist(`Dono do ano${T}`);
    const albumId = await album(`Lançamento${T}`, [dono.id], { year: SEARCH_YEAR });

    const exato = await search(String(SEARCH_YEAR), 50);
    const parte = await search(String(SEARCH_YEAR).slice(0, 3), 50);

    expect(exato.albums.map((found) => found.id)).toContain(albumId);
    expect(parte.albums.map((found) => found.id)).not.toContain(albumId);
  });

  it("acha o gênero pelo nome, sem diferenciar acentos, com a cor e as músicas ativas", async () => {
    const dono = await artist(`Dono do gênero${T}`);
    const ativa = await music("Ativa do gênero", [dono.id]);
    const apagada = await music("Apagada do gênero", [dono.id], true);
    const genreId = await genre(`Música${T} popular`, [ativa.id, apagada.id]);

    const { genres: found } = await search(`musica${T}`);

    expect(found).toEqual([{ id: genreId, name: `Música${T} popular`, color: "#E07A5F", musicCount: 1 }]);
  });

  it("deixa de fora o gênero removido e ordena os gêneros como os outros grupos", async () => {
    await genre(`Samba${T} enredo`);
    await genre(`Pagode e samba${T}`);
    await genre(`Samba${T} removido`, [], true);

    const { genres: found } = await search(`samba${T}`);

    expect(names(found)).toEqual([`Samba${T} enredo`, `Pagode e samba${T}`]);
  });

  it("tira a música explícita da contagem do gênero quando includeExplicit é falso", async () => {
    const dono = await artist(`Genero explicito${T}`);
    const comum = await music("Comum do gênero", [dono.id]);
    const explicita = await music("Proibida do gênero", [dono.id], false, true);
    await genre(`Funk${T}`, [comum.id, explicita.id]);

    const forAdult = await search(`funk${T}`);
    const forMinor = await search(`funk${T}`, 10, false);

    expect(forAdult.genres.map((found) => found.musicCount)).toEqual([2]);
    expect(forMinor.genres.map((found) => found.musicCount)).toEqual([1]);
  });
});
