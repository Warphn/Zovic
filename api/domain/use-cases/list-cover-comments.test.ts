import { describe, expect, it } from "bun:test";
import type { Comment } from "../entities/comment.ts";
import type { CommentReport } from "../entities/comment-report.ts";
import { NotFoundError } from "../errors/domain-error.ts";
import type { CommentRepository, CommentWithAuthor } from "../ports/comment-repository.ts";
import type { UserProfile, UserRepository } from "../ports/user-repository.ts";
import { ListCoverComments } from "./list-cover-comments.ts";

const MUSIC_ID = 10;

class InMemoryCommentRepository implements CommentRepository {
  constructor(private readonly data: CommentWithAuthor[]) {}

  async nextId(): Promise<number> {
    return 1;
  }

  async nextReportId(): Promise<number> {
    return 1;
  }

  async save(_comment: Comment): Promise<void> {}

  async findById(_id: number): Promise<Comment | null> {
    return null;
  }

  async listActiveByMusicId(musicId: number): Promise<CommentWithAuthor[]> {
    return this.data.filter((item) => item.musicId === musicId && !item.deletedAt);
  }

  async softDelete(_id: number): Promise<void> {}

  async saveReport(_report: CommentReport): Promise<void> {}

  async hasUserReported(): Promise<boolean> {
    return false;
  }

  async getMusicDuration(): Promise<number | null> {
    return null;
  }
}

class InMemoryUserRepository implements UserRepository {
  constructor(private readonly users: Map<number, UserProfile>) {}

  async findById(id: number): Promise<UserProfile | null> {
    return this.users.get(id) ?? null;
  }
}

function comment(id: number, timestamp: number | null, likeCount: number): CommentWithAuthor {
  return {
    id,
    musicId: MUSIC_ID,
    userId: 1,
    authorName: "Ana",
    authorBirthdate: new Date("1990-01-01"),
    comment: `Comentário ${id}`,
    timestamp,
    createdAt: new Date("2026-11-20T12:00:00Z"),
    deletedAt: null,
    likeCount,
    isLikedByViewer: false,
  };
}

function setup(comments: CommentWithAuthor[]) {
  const users = new Map<number, UserProfile>([
    [1, { id: 1, name: "Adulto", birthdate: "1995-03-12", deletedAt: null }],
    [2, { id: 2, name: "Menor", birthdate: "2012-06-28", deletedAt: null }],
    [3, { id: 3, name: "Removido", birthdate: "1990-01-01", deletedAt: new Date("2026-11-01") }],
  ]);
  return new ListCoverComments(new InMemoryCommentRepository(comments), new InMemoryUserRepository(users));
}

describe("ListCoverComments", () => {
  it("critério 1: dá ao adulto só os 3 mais curtidos do trecho de 0:26 a 0:52", async () => {
    const useCase = setup([comment(1, 27, 1), comment(2, 30, 9), comment(3, 40, 5), comment(4, 45, 0), comment(5, 51, 7)]);

    const cover = await useCase.execute({ viewerId: 1, musicId: MUSIC_ID });

    expect(cover.map((item) => item.id)).toEqual([2, 3, 5]);
  });

  it("devolve só o que a capa mostra: autor, texto, momento, fim do trecho e curtidas", async () => {
    const useCase = setup([comment(1, 40, 2)]);

    expect(await useCase.execute({ viewerId: 1, musicId: MUSIC_ID })).toEqual([
      { id: 1, authorName: "Ana", comment: "Comentário 1", timestamp: 40, leavesAt: 52, likeCount: 2 },
    ]);
  });

  it("critério 4: deixa de fora o comentário sem momento marcado", async () => {
    const useCase = setup([comment(1, null, 30)]);

    expect(await useCase.execute({ viewerId: 1, musicId: MUSIC_ID })).toEqual([]);
  });

  it("critério 7: o menor de idade recebe a lista vazia", async () => {
    const useCase = setup([comment(1, 40, 2)]);

    expect(await useCase.execute({ viewerId: 2, musicId: MUSIC_ID })).toEqual([]);
  });

  it("dá NotFoundError para a conta inexistente ou removida", async () => {
    const useCase = setup([comment(1, 40, 2)]);

    const missing = await useCase.execute({ viewerId: 99, musicId: MUSIC_ID }).catch((error: unknown) => error);
    const removed = await useCase.execute({ viewerId: 3, musicId: MUSIC_ID }).catch((error: unknown) => error);

    expect(missing).toBeInstanceOf(NotFoundError);
    expect(removed).toBeInstanceOf(NotFoundError);
  });
});
