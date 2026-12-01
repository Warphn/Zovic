import type { Comment } from "../entities/comment.ts";
import { BusinessRuleError, ForbiddenError, NotFoundError } from "../errors/domain-error.ts";
import type { CommentLikes } from "../ports/comment-likes.ts";
import type { CommentRepository } from "../ports/comment-repository.ts";
import type { UserRepository } from "../ports/user-repository.ts";
import { isMinor } from "../shared/age.ts";

// Curtidas de comentários (HU-37). Curtir de novo e descurtir sem ter curtido não são erro: a tela
// alterna entre os dois pedidos, e repetir um deles não muda nada.

export interface CommentLikeInput {
  userId: number;
  commentId: number;
}

export interface LikeCommentUseCase {
  execute(input: CommentLikeInput): Promise<void>;
}

export interface UnlikeCommentUseCase {
  execute(input: CommentLikeInput): Promise<void>;
}

/** O comentário ativo que a pessoa pode curtir ou descurtir. Menores não interagem com comentários (HU-21). */
async function findCommentToLike(
  comments: CommentRepository,
  users: UserRepository,
  { userId, commentId }: CommentLikeInput,
): Promise<Comment> {
  const user = await users.findById(userId);
  if (!user || user.deletedAt) {
    throw new NotFoundError("User not found");
  }
  if (isMinor(user.birthdate, new Date())) {
    throw new ForbiddenError("Underage users cannot interact with comments");
  }

  const comment = await comments.findById(commentId);
  if (!comment || comment.isDeleted) {
    throw new NotFoundError("Comment not found");
  }
  return comment;
}

export class LikeComment implements LikeCommentUseCase {
  constructor(
    private readonly comments: CommentRepository,
    private readonly commentLikes: CommentLikes,
    private readonly users: UserRepository,
  ) {}

  async execute(input: CommentLikeInput): Promise<void> {
    const comment = await findCommentToLike(this.comments, this.users, input);
    if (comment.userId === input.userId) {
      throw new BusinessRuleError("You cannot like your own comment");
    }
    await this.commentLikes.like(input.commentId, input.userId);
  }
}

export class UnlikeComment implements UnlikeCommentUseCase {
  constructor(
    private readonly comments: CommentRepository,
    private readonly commentLikes: CommentLikes,
    private readonly users: UserRepository,
  ) {}

  async execute(input: CommentLikeInput): Promise<void> {
    await findCommentToLike(this.comments, this.users, input);
    await this.commentLikes.unlike(input.commentId, input.userId);
  }
}
