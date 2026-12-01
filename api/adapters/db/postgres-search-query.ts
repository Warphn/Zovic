import type { Pool } from "pg";
import type {
  AlbumHit,
  ArtistHit,
  GenreHit,
  MusicHit,
  MusicHitArtist,
  PlaylistHit,
  SearchParams,
  SearchQuery,
  SearchResults,
} from "../../domain/ports/search-query.ts";
import { playlistCoverUrlOf } from "../../domain/use-cases/playlist-output.ts";
import { albumCoverUrlOf, artistImageUrlOf } from "./postgres-admin-queries.ts";

interface MusicRow {
  id: number;
  name: string;
  duration: number;
  artists: MusicHitArtist[];
}

interface ArtistRow {
  id: number;
  name: string;
  music_count: number;
  image_file: string | null;
}

interface AlbumRow {
  id: number;
  name: string;
  year: number | null;
  artists: MusicHitArtist[];
  music_count: number;
  cover_file: string | null;
}

interface GenreRow {
  id: number;
  name: string;
  color: string;
  music_count: number;
}

interface PlaylistRow {
  id: number;
  name: string;
  is_private: boolean;
  color: string | null;
  music_count: number;
  cover_file: string | null;
}

// Em todas as consultas, $1 é o termo já com os curingas do LIKE escapados, $2 é o limite. Em músicas, artistas, álbuns e gêneros, $3
// diz se as músicas explícitas entram (falso para menores de idade); em playlists, $3 é quem busca e $4 é esse mesmo aviso.
// `q.t` é o termo normalizado e `s.h` é o texto onde se procura, normalizado do mesmo jeito.
const TERM = String.raw`CROSS JOIN (SELECT lower(unaccent($1::text)) AS t) q`;
const MATCHES = String.raw`s.h LIKE '%' || q.t || '%' ESCAPE '\'`;
// 0: o texto começa com o termo; 1: uma palavra começa com ele (separadores iguais aos do
// front: espaço , . - & /); 2: o termo está no meio de uma palavra.
const RANK = String.raw`CASE
    WHEN s.h LIKE q.t || '%' ESCAPE '\' THEN 0
    WHEN ' ' || regexp_replace(s.h, '[[:space:],.&/-]+', ' ', 'g') LIKE '% ' || q.t || '%' ESCAPE '\' THEN 1
    ELSE 2
  END`;

const SEARCH_MUSICS = `
  SELECT m.id, m.name, m.duration, credit.artists
  FROM musics m
  CROSS JOIN LATERAL (
    SELECT coalesce(json_agg(json_build_object('id', a.id, 'name', a.name) ORDER BY a.name, a.id), '[]') AS artists,
           string_agg(a.name, ' ' ORDER BY a.name, a.id) AS names
    FROM artist_music am
    JOIN artist a ON a.id = am.artist_id AND a.deleted_at IS NULL
    WHERE am.music_id = m.id
  ) credit
  CROSS JOIN LATERAL (SELECT lower(unaccent(m.name || coalesce(' ' || credit.names, ''))) AS h) s
  ${TERM}
  WHERE m.deleted_at IS NULL AND ($3 OR NOT m.is_explicit) AND ${MATCHES}
  ORDER BY ${RANK}, lower(unaccent(m.name)), m.id
  LIMIT $2`;

const SEARCH_ARTISTS = `
  SELECT a.id, a.name, a.image_file,
         (SELECT count(*)::int
          FROM artist_music am
          JOIN musics m ON m.id = am.music_id AND m.deleted_at IS NULL
          WHERE am.artist_id = a.id AND ($3 OR NOT m.is_explicit)) AS music_count
  FROM artist a
  CROSS JOIN LATERAL (SELECT lower(unaccent(a.name)) AS h) s
  ${TERM}
  WHERE a.deleted_at IS NULL AND ${MATCHES}
  ORDER BY ${RANK}, s.h, a.id
  LIMIT $2`;

const SEARCH_ALBUMS = `
  SELECT al.id, al.name, al.year, al.cover_file,
         (SELECT count(*)::int
          FROM album_music amu
          JOIN musics m ON m.id = amu.music_id AND m.deleted_at IS NULL
          WHERE amu.album_id = al.id AND ($3 OR NOT m.is_explicit)) AS music_count,
         (SELECT coalesce(json_agg(json_build_object('id', a.id, 'name', a.name) ORDER BY a.name, a.id), '[]')
          FROM album_artist aa
          JOIN artist a ON a.id = aa.artist_id AND a.deleted_at IS NULL
          WHERE aa.album_id = al.id) AS artists
  FROM album al
  CROSS JOIN LATERAL (SELECT lower(unaccent(al.name)) AS h) s
  ${TERM}
  WHERE al.deleted_at IS NULL AND (${MATCHES} OR al.year::text = q.t)
  ORDER BY ${RANK}, s.h, al.id
  LIMIT $2`;

const SEARCH_GENRES = `
  SELECT g.id, g.name, g.color,
         (SELECT count(*)::int
          FROM genre_music gm
          JOIN musics m ON m.id = gm.music_id AND m.deleted_at IS NULL
          WHERE gm.genre_id = g.id AND ($3 OR NOT m.is_explicit)) AS music_count
  FROM genre g
  CROSS JOIN LATERAL (SELECT lower(unaccent(g.name)) AS h) s
  ${TERM}
  WHERE g.deleted_at IS NULL AND ${MATCHES}
  ORDER BY ${RANK}, s.h, g.id
  LIMIT $2`;

// Mesma regra de visibilidade do GET /playlists/:id: públicas, ou privadas de que $3 é membro.
const SEARCH_PLAYLISTS = `
  SELECT p.id, p.name, p.is_private, p.color, p.cover_file,
         (SELECT count(*)::int
          FROM music_playlist mp
          JOIN musics m ON m.id = mp.music_id AND m.deleted_at IS NULL
          WHERE mp.playlist_id = p.id AND ($4 OR NOT m.is_explicit)) AS music_count
  FROM playlists p
  CROSS JOIN LATERAL (SELECT lower(unaccent(p.name)) AS h) s
  ${TERM}
  WHERE p.deleted_at IS NULL
    AND (NOT p.is_private
         OR EXISTS (SELECT 1 FROM playlist_user pu WHERE pu.playlist_id = p.id AND pu.user_id = $3))
    AND ${MATCHES}
  ORDER BY ${RANK}, s.h, p.id
  LIMIT $2`;

/** `%` e `_` digitados são texto, não curinga: buscar "%" não pode devolver o catálogo inteiro. */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, String.raw`\$&`);
}

export class PostgresSearchQuery implements SearchQuery {
  constructor(private readonly pool: Pool) {}

  async search({ term, viewerId, limit, includeExplicit }: SearchParams): Promise<SearchResults> {
    const pattern = escapeLike(term);
    const [musics, artists, albums, playlists, genres] = await Promise.all([
      this.pool.query<MusicRow>(SEARCH_MUSICS, [pattern, limit, includeExplicit]),
      this.pool.query<ArtistRow>(SEARCH_ARTISTS, [pattern, limit, includeExplicit]),
      this.pool.query<AlbumRow>(SEARCH_ALBUMS, [pattern, limit, includeExplicit]),
      this.pool.query<PlaylistRow>(SEARCH_PLAYLISTS, [pattern, limit, viewerId, includeExplicit]),
      this.pool.query<GenreRow>(SEARCH_GENRES, [pattern, limit, includeExplicit]),
    ]);

    return {
      musics: musics.rows.map(toMusicHit),
      artists: artists.rows.map(toArtistHit),
      albums: albums.rows.map(toAlbumHit),
      playlists: playlists.rows.map(toPlaylistHit),
      genres: genres.rows.map(toGenreHit),
    };
  }
}

function toMusicHit(row: MusicRow): MusicHit {
  return { id: row.id, name: row.name, duration: row.duration, artists: row.artists };
}

function toArtistHit(row: ArtistRow): ArtistHit {
  return { id: row.id, name: row.name, musicCount: row.music_count, imageUrl: artistImageUrlOf(row.id, row.image_file) };
}

function toAlbumHit(row: AlbumRow): AlbumHit {
  return {
    id: row.id,
    name: row.name,
    year: row.year,
    artists: row.artists,
    musicCount: row.music_count,
    coverUrl: albumCoverUrlOf(row.id, row.cover_file),
  };
}

function toPlaylistHit(row: PlaylistRow): PlaylistHit {
  return {
    id: row.id,
    name: row.name,
    isPrivate: row.is_private,
    color: row.color,
    musicCount: row.music_count,
    coverUrl: playlistCoverUrlOf(row.id, row.cover_file),
  };
}

function toGenreHit(row: GenreRow): GenreHit {
  return { id: row.id, name: row.name, color: row.color, musicCount: row.music_count };
}
