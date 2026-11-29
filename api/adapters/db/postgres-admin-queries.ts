import type { Pool } from "pg";
import { NotFoundError } from "../../domain/errors/domain-error.ts";
import { versionedImageUrl } from "../../domain/shared/cover-image.ts";
import type {
  AdminQueries,
  AlbumListItem,
  AdminUserItem,
  ArtistListItem,
  CatalogQueries,
  MusicListItem,
  PlayLog,
  RecentPlay,
  ReportedCommentItem,
  UsageStats,
} from "../../domain/ports/admin-queries.ts";

/** Quantas músicas entram no ranking de acessos por conteúdo. */
const TOP_CONTENT = 10;

const iso = (date: Date | null) => (date ? date.toISOString() : null);

export function albumCoverUrlOf(albumId: number, coverFile: string | null): string | null {
  return coverFile === null ? null : versionedImageUrl(`/api/albums/${albumId}/cover`, coverFile);
}

export function artistImageUrlOf(artistId: number, imageFile: string | null): string | null {
  return imageFile === null ? null : versionedImageUrl(`/api/artists/${artistId}/image`, imageFile);
}

interface MusicRow {
  id: number;
  name: string;
  duration: number;
  streams: number;
  plays: string;
  artists: { id: number; name: string }[];
  genres: { id: number; name: string; color: string }[];
  album: MusicListItem["album"];
  is_explicit: boolean;
  has_audio: boolean;
  created_at: Date;
  deleted_at: Date | null;
}

export class PostgresCatalogQueries implements CatalogQueries, PlayLog {
  constructor(private readonly pool: Pool) {}

  async listMusics({
    search,
    includeDeleted,
    includeExplicit,
  }: {
    search?: string;
    includeDeleted: boolean;
    includeExplicit: boolean;
  }): Promise<MusicListItem[]> {
    const { rows } = await this.pool.query<MusicRow>(
      `SELECT m.id, m.name, m.duration, m.streams, m.is_explicit, m.audio_file IS NOT NULL AS has_audio,
         m.created_at, m.deleted_at,
         (SELECT json_build_object('id', al.id, 'name', al.name, 'year', al.year, 'trackNumber', amu.track_number)
            FROM album_music amu JOIN album al ON al.id = amu.album_id
            WHERE amu.music_id = m.id AND al.deleted_at IS NULL ORDER BY al.id LIMIT 1) AS album,
         (SELECT count(*) FROM user_event e WHERE e.music_id = m.id AND e.event_type = 'music_play') AS plays,
         COALESCE((SELECT json_agg(json_build_object('id', a.id, 'name', a.name) ORDER BY a.name)
            FROM artist_music am JOIN artist a ON a.id = am.artist_id WHERE am.music_id = m.id), '[]') AS artists,
         COALESCE((SELECT json_agg(json_build_object('id', g.id, 'name', g.name, 'color', g.color) ORDER BY g.name)
            FROM genre_music gm JOIN genre g ON g.id = gm.genre_id WHERE gm.music_id = m.id), '[]') AS genres
       FROM musics m
       WHERE ($1 OR m.deleted_at IS NULL)
         AND ($3 OR NOT m.is_explicit)
         AND ($2::text IS NULL OR m.name ILIKE '%' || $2 || '%' OR EXISTS (
           SELECT 1 FROM artist_music am JOIN artist a ON a.id = am.artist_id
           WHERE am.music_id = m.id AND a.name ILIKE '%' || $2 || '%'))
       ORDER BY m.deleted_at IS NOT NULL, m.name, m.id`,
      [includeDeleted, search?.trim() || null, includeExplicit],
    );
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      duration: row.duration,
      streams: row.streams,
      plays: Number(row.plays),
      artists: row.artists,
      genres: row.genres,
      album: row.album,
      isExplicit: row.is_explicit,
      hasAudio: row.has_audio,
      createdAt: row.created_at.toISOString(),
      deletedAt: iso(row.deleted_at),
    }));
  }

  async listArtists(): Promise<ArtistListItem[]> {
    const { rows } = await this.pool.query<{ id: number; name: string; image_file: string | null }>(
      "SELECT id, name, image_file FROM artist WHERE deleted_at IS NULL ORDER BY name, id",
    );
    return rows.map((row) => ({ id: row.id, name: row.name, imageUrl: artistImageUrlOf(row.id, row.image_file) }));
  }

  async findArtistImageFile(artistId: number): Promise<string | null> {
    const { rows } = await this.pool.query<{ image_file: string | null }>(
      "SELECT image_file FROM artist WHERE id = $1 AND deleted_at IS NULL",
      [artistId],
    );
    return rows[0]?.image_file ?? null;
  }

  async listAlbums({ includeExplicit }: { includeExplicit: boolean }): Promise<AlbumListItem[]> {
    const { rows } = await this.pool.query<
      Omit<AlbumListItem, "musicCount" | "coverUrl"> & { music_count: string; cover_file: string | null }
    >(
      `SELECT al.id, al.name, al.year, al.cover_file,
         (SELECT count(*) FROM album_music amu JOIN musics m ON m.id = amu.music_id
            WHERE amu.album_id = al.id AND m.deleted_at IS NULL AND ($1 OR NOT m.is_explicit)) AS music_count,
         COALESCE((SELECT json_agg(json_build_object('id', a.id, 'name', a.name) ORDER BY a.name)
            FROM album_artist aa JOIN artist a ON a.id = aa.artist_id WHERE aa.album_id = al.id), '[]') AS artists
       FROM album al
       WHERE al.deleted_at IS NULL
       ORDER BY al.name, al.id`,
      [includeExplicit],
    );
    return rows.map(({ music_count: musicCount, cover_file: coverFile, ...album }) => ({
      ...album,
      musicCount: Number(musicCount),
      coverUrl: albumCoverUrlOf(album.id, coverFile),
    }));
  }

  async findAlbumCoverFile(albumId: number): Promise<string | null> {
    const { rows } = await this.pool.query<{ cover_file: string | null }>(
      "SELECT cover_file FROM album WHERE id = $1 AND deleted_at IS NULL",
      [albumId],
    );
    return rows[0]?.cover_file ?? null;
  }

  async listGenres(): Promise<{ id: number; name: string; color: string }[]> {
    const { rows } = await this.pool.query<{ id: number; name: string; color: string }>(
      "SELECT id, name, color FROM genre WHERE deleted_at IS NULL ORDER BY name, id",
    );
    return rows;
  }

  async recordPlay(userId: number, musicId: number, includeExplicit: boolean): Promise<void> {
    // Um comando só: o evento e o contador de streams entram juntos, e só para música ativa e
    // que a pessoa pode ver.
    const { rowCount } = await this.pool.query(
      `WITH played AS (
         UPDATE musics SET streams = streams + 1
         WHERE id = $2 AND deleted_at IS NULL AND ($3 OR NOT is_explicit) RETURNING id
       )
       INSERT INTO user_event (user_id, event_type, music_id)
       SELECT $1, 'music_play', id FROM played`,
      [userId, musicId, includeExplicit],
    );
    if (rowCount === 0) throw new NotFoundError("Music not found");
  }
}

interface UserRow {
  id: number;
  name: string;
  email: string | null;
  role: string;
  birthdate: string | null;
  created_at: Date;
  deleted_at: Date | null;
  plays: string;
  last_play_at: Date | null;
  subscription: AdminUserItem["subscription"];
}

export class PostgresAdminQueries implements AdminQueries {
  constructor(private readonly pool: Pool) {}

  async stats(): Promise<UsageStats> {
    const [users, catalog, plays, byContent, byGenre] = await Promise.all([
      this.pool.query<{ active: string; admins: string; deleted: string; recent: string }>(
        `SELECT count(*) FILTER (WHERE deleted_at IS NULL) AS active,
                count(*) FILTER (WHERE deleted_at IS NULL AND role = 'admin') AS admins,
                count(*) FILTER (WHERE deleted_at IS NOT NULL) AS deleted,
                count(*) FILTER (WHERE deleted_at IS NULL AND created_at >= now() - interval '30 days') AS recent
         FROM "user"`,
      ),
      this.pool.query<{ musics: string; deleted_musics: string; artists: string; playlists: string }>(
        `SELECT (SELECT count(*) FROM musics WHERE deleted_at IS NULL) AS musics,
                (SELECT count(*) FROM musics WHERE deleted_at IS NOT NULL) AS deleted_musics,
                (SELECT count(*) FROM artist WHERE deleted_at IS NULL) AS artists,
                (SELECT count(*) FROM playlists WHERE deleted_at IS NULL) AS playlists`,
      ),
      this.pool.query<{ total: string; recent: string }>(
        `SELECT count(*) AS total, count(*) FILTER (WHERE created_at >= now() - interval '30 days') AS recent
         FROM user_event WHERE event_type = 'music_play'`,
      ),
      this.pool.query<{ id: number; name: string; artists: string[]; plays: string; streams: number; deleted_at: Date | null }>(
        `SELECT m.id, m.name, m.streams, m.deleted_at, count(*) AS plays,
           ARRAY(SELECT a.name FROM artist_music am JOIN artist a ON a.id = am.artist_id
                 WHERE am.music_id = m.id ORDER BY a.name) AS artists
         FROM user_event e JOIN musics m ON m.id = e.music_id
         WHERE e.event_type = 'music_play'
         GROUP BY m.id
         ORDER BY plays DESC, m.name
         LIMIT $1`,
        [TOP_CONTENT],
      ),
      this.pool.query<{ id: number; name: string; color: string; plays: string }>(
        `SELECT g.id, g.name, g.color, count(e.id) AS plays
         FROM genre g
         LEFT JOIN genre_music gm ON gm.genre_id = g.id
         LEFT JOIN user_event e ON e.music_id = gm.music_id AND e.event_type = 'music_play'
         WHERE g.deleted_at IS NULL
         GROUP BY g.id
         ORDER BY plays DESC, g.name`,
      ),
    ]);
    const u = users.rows[0]!;
    const c = catalog.rows[0]!;
    const p = plays.rows[0]!;
    return {
      users: { active: Number(u.active), admins: Number(u.admins), deleted: Number(u.deleted), newLast30Days: Number(u.recent) },
      catalog: {
        musics: Number(c.musics),
        deletedMusics: Number(c.deleted_musics),
        artists: Number(c.artists),
        playlists: Number(c.playlists),
      },
      plays: { total: Number(p.total), last30Days: Number(p.recent) },
      byContent: byContent.rows.map((row) => ({
        musicId: row.id,
        name: row.name,
        artists: row.artists,
        plays: Number(row.plays),
        streams: row.streams,
        deleted: row.deleted_at !== null,
      })),
      byGenre: byGenre.rows.map((row) => ({ genreId: row.id, name: row.name, color: row.color, plays: Number(row.plays) })),
    };
  }

  async listUsers(search?: string): Promise<AdminUserItem[]> {
    const { rows } = await this.pool.query<UserRow>(
      `SELECT u.id, u.name, u.email, u.role, u.birthdate, u.created_at, u.deleted_at,
         count(e.id) AS plays, max(e.created_at) AS last_play_at,
         -- O plano ativo mais recente, como em postgres-subscription-repository.ts
         (SELECT json_build_object('type', pt.name, 'isManager', pu.is_admin)
            FROM plan_user pu
            JOIN plan p ON p.id = pu.plan_id
            JOIN plan_type pt ON pt.id = p.type_id
            WHERE pu.user_id = u.id AND p.deleted_at IS NULL
            ORDER BY p.created_at DESC, p.id DESC
            LIMIT 1) AS subscription
       FROM "user" u
       LEFT JOIN user_event e ON e.user_id = u.id AND e.event_type = 'music_play'
       WHERE $1::text IS NULL OR u.name ILIKE '%' || $1 || '%' OR u.email ILIKE '%' || $1 || '%'
       GROUP BY u.id
       ORDER BY u.deleted_at IS NOT NULL, u.name, u.id`,
      [search?.trim() || null],
    );
    return rows.map(toAdminUser);
  }

  async recentPlays(userId: number, limit: number): Promise<RecentPlay[] | null> {
    const exists = await this.pool.query(`SELECT 1 FROM "user" WHERE id = $1`, [userId]);
    if (exists.rowCount === 0) return null;
    const { rows } = await this.pool.query<{
      music_id: number;
      name: string;
      artists: string[];
      event_type: "music_play" | "music_skip";
      created_at: Date;
      deleted_at: Date | null;
    }>(
      `SELECT e.music_id, m.name, e.event_type, e.created_at, m.deleted_at,
         ARRAY(SELECT a.name FROM artist_music am JOIN artist a ON a.id = am.artist_id
               WHERE am.music_id = m.id ORDER BY a.name) AS artists
       FROM user_event e JOIN musics m ON m.id = e.music_id
       -- Só reproduções: a marca de música ouvida (music_listened, HU-15) não é uma reprodução a mais
       WHERE e.user_id = $1 AND e.event_type IN ('music_play', 'music_skip')
       ORDER BY e.created_at DESC, e.id DESC
       LIMIT $2`,
      [userId, limit],
    );
    return rows.map((row) => ({
      musicId: row.music_id,
      musicName: row.name,
      artists: row.artists,
      event: row.event_type,
      at: row.created_at.toISOString(),
      musicDeleted: row.deleted_at !== null,
    }));
  }

  async listReportedComments(): Promise<ReportedCommentItem[]> {
    const { rows } = await this.pool.query<{
      id: number;
      comment: string;
      timestamp: number | null;
      created_at: Date;
      author_id: number;
      author_name: string;
      music_id: number;
      music_name: string;
      report_count: number;
      reports: { reason: string; reporterName: string; createdAt: string }[];
    }>(
      `SELECT c.id, c.comment, c."timestamp", c.created_at,
              u.id AS author_id, u.name AS author_name, m.id AS music_id, m.name AS music_name,
              count(r.id)::int AS report_count,
              json_agg(json_build_object('reason', r.reason, 'reporterName', ru.name, 'createdAt', r.created_at)
                       ORDER BY r.created_at DESC) AS reports
       FROM comments c
       JOIN comment_reports r ON r.comment_id = c.id
       JOIN "user" ru ON ru.id = r.user_id
       JOIN "user" u ON u.id = c.user_id
       JOIN musics m ON m.id = c.music_id
       WHERE c.deleted_at IS NULL
       GROUP BY c.id, u.id, m.id
       ORDER BY report_count DESC, max(r.created_at) DESC`,
    );
    return rows.map((row) => ({
      id: row.id,
      comment: row.comment,
      timestamp: row.timestamp,
      createdAt: row.created_at.toISOString(),
      author: { id: row.author_id, name: row.author_name },
      music: { id: row.music_id, name: row.music_name },
      reportCount: row.report_count,
      // json_agg devolve as datas como texto, sem o fuso no formato ISO do resto da API
      reports: row.reports.map((report) => ({ ...report, createdAt: new Date(report.createdAt).toISOString() })),
    }));
  }
}

export function toAdminUser(row: UserRow): AdminUserItem {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role === "admin" ? "admin" : "assinante",
    birthdate: row.birthdate,
    createdAt: row.created_at.toISOString(),
    deletedAt: iso(row.deleted_at),
    plays: Number(row.plays),
    lastPlayAt: iso(row.last_play_at),
    subscription: row.subscription,
  };
}
