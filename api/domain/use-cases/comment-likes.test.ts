import { describe, expect, it } from "bun:test";
import { Comment } from "../entities/comment.ts";
import { BusinessRuleError, ForbiddenError, NotFoundError } from "../errors/domain-error.ts";
import type { CommentLikes } from "../ports/comment-likes.ts";
import type { CommentRepository, CommentWithAuthor } from "../ports/comment-repository.ts";
import type { UserProfile, UserRepository } from "../ports/user-repository.ts";
import { LikeComment, UnlikeComment } from "./comment-likes.ts";

const AUTHOR_ID = 1;
const ADULT_ID = 2;
const MINOR_ID = 3;
const COMMENT_ID = 10;
const DELETED_COMMENT_ID = 11;
const MISSING_COMMENT_ID = 99;

class FakeCommentRepository implements CommentRepository {
  constructor(private readonly comments: Map<number, Comment>) {}

  async nextId(): Promise<number> {
    return 1;
  }

  async nextReportId(): Promise<number> {
    return 1;
  }

  async save(): Promise<void> {}

  async findById(id: number): Promise<Comment | null> {
    return this.comments.get(id) ?? null;
  }

  async listActiveByMusicId(): Promise<CommentWithAuthor[]> {
    return [];
  }

  async softDelete(): Promise<void> {}

  async saveReport(): Promise<void> {}

  async hasUserReported(): Promise<boolean> {
    return false;
  }

  async getMusicDuration(): Promise<number | null> {
    return null;
  }
}

class FakeCommentLikes implements CommentLikes {
  readonly likes = new Set<string>();

  async like(commentId: number, userId: number): Promise<void> {
    this.likes.add(`${commentId}:${userId}`);
  }

  async unlike(commentId: number, userId: number): Promise<void> {
    this.likes.delete(`${commentId}:${userId}`);
  }

  hasLike(commentId: number, userId: number): boolean {
    return this.likes.has(`${commentId}:${userId}`);
  }
}

class FakeUserRepository implements UserRepository {
  constructor(private readonly users: Map<number, UserProfile>) {}

  async findById(id: number): Promise<UserProfile | null> {
    return this.users.get(id) ?? null;
  }
}

function setup() {
  const users = new Map<number, UserProfile>([
    [AUTHOR_ID, { id: AUTHOR_ID, name: "Autor", birthdate: "1990-01-01", deletedAt: null }],
    [ADULT_ID, { id: ADULT_ID, name: "Quem curte", birthdate: "1992-01-01", deletedAt: null }],
    [MINOR_ID, { id: MINOR_ID, name: "Menor", birthdate: "2015-01-01", deletedAt: null }],
  ]);

  const deletedComment = Comment.restore({
    id: DELETED_COMMENT_ID,
    musicId: 1,
    userId: AUTHOR_ID,
    comment: "Removido",
    timestamp: null,
    createdAt: new Date("2026-11-01T12:00:00Z"),
    deletedAt: new Date("2026-11-02T12:00:00Z"),
  });
  const comments = new Map<number, Comment>([
    [COMMENT_ID, Comment.create({ id: COMMENT_ID, musicId: 1, userId: AUTHOR_ID, comment: "Esse baixo!" })],
    [DELETED_COMMENT_ID, deletedComment],
  ]);

  const commentRepository = new FakeCommentRepository(comments);
  const userRepository = new FakeUserRepository(users);
  const commentLikes = new FakeCommentLikes();

  return {
    commentLikes,
    likeComment: new LikeComment(commentRepository, commentLikes, userRepository),
    unlikeComment: new UnlikeComment(commentRepository, commentLikes, userRepository),
  };
}

describe("LikeComment e UnlikeComment (HU-37)", () => {
  it("curtir o comentário de outra pessoa grava a curtida, e descurtir a apaga", async () => {
    const { commentLikes, likeComment, unlikeComment } = setup();

    await likeComment.execute({ userId: ADULT_ID, commentId: COMMENT_ID });
    expect(commentLikes.hasLike(COMMENT_ID, ADULT_ID)).toBe(true);

    await unlikeComment.execute({ userId: ADULT_ID, commentId: COMMENT_ID });
    expect(commentLikes.hasLike(COMMENT_ID, ADULT_ID)).toBe(false);
  });

  it("o autor não curte o próprio comentário", async () => {
    const { commentLikes, likeComment } = setup();

    const error = await likeComment.execute({ userId: AUTHOR_ID, commentId: COMMENT_ID }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(commentLikes.likes.size).toBe(0);
  });

  it("menor de idade não curte nem descurte comentários", async () => {
    const { commentLikes, likeComment, unlikeComment } = setup();

    const likeError = await likeComment.execute({ userId: MINOR_ID, commentId: COMMENT_ID }).catch((caught: unknown) => caught);
    const unlikeError = await unlikeComment
      .execute({ userId: MINOR_ID, commentId: COMMENT_ID })
      .catch((caught: unknown) => caught);

    expect(likeError).toBeInstanceOf(ForbiddenError);
    expect(unlikeError).toBeInstanceOf(ForbiddenError);
    expect(commentLikes.likes.size).toBe(0);
  });

  it("comentário inexistente ou removido dá NotFoundError", async () => {
    const { likeComment, unlikeComment } = setup();

    const missingError = await likeComment
      .execute({ userId: ADULT_ID, commentId: MISSING_COMMENT_ID })
      .catch((caught: unknown) => caught);
    const deletedError = await unlikeComment
      .execute({ userId: ADULT_ID, commentId: DELETED_COMMENT_ID })
      .catch((caught: unknown) => caught);

    expect(missingError).toBeInstanceOf(NotFoundError);
    expect(deletedError).toBeInstanceOf(NotFoundError);
  });
});
