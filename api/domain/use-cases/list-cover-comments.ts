import { NotFoundError } from "../errors/domain-error.ts";
import type { CommentRepository } from "../ports/comment-repository.ts";
import type { UserRepository } from "../ports/user-repository.ts";
import { isMinor } from "../shared/age.ts";
import { coverSegmentEnd, pickCoverComments } from "../shared/cover-comments.ts";

export interface ListCoverCommentsInput {
  viewerId: number;
  musicId: number;
}

export interface CoverCommentOutput {
  id: number;
  authorName: string;
  comment: string;
  /** Segundo da música em que o adesivo aparece. */
  timestamp: number;
  /** Segundo em que o trecho do momento acaba e o adesivo sai da capa. */
  leavesAt: number;
  likeCount: number;
}

export interface ListCoverCommentsUseCase {
  execute(input: ListCoverCommentsInput): Promise<CoverCommentOutput[]>;
}

/** Os comentários que viram adesivos na capa da tela Tocando (HU-38). */
export class ListCoverComments implements ListCoverCommentsUseCase {
  constructor(
    private readonly comments: CommentRepository,
    private readonly users: UserRepository,
  ) {}

  async execute(input: ListCoverCommentsInput): Promise<CoverCommentOutput[]> {
    const viewer = await this.users.findById(input.viewerId);
    if (!viewer || viewer.deletedAt) {
      throw new NotFoundError("User not found");
    }

    // Menores não veem comentários (HU-21), então também não veem adesivos nem marcas
    if (isMinor(viewer.birthdate, new Date())) {
      return [];
    }

    const comments = await this.comments.listActiveByMusicId(input.musicId, input.viewerId);
    return pickCoverComments(comments).map((comment) => ({
      id: comment.id,
      authorName: comment.authorName,
      comment: comment.comment,
      timestamp: comment.timestamp,
      leavesAt: coverSegmentEnd(comment.timestamp),
      likeCount: comment.likeCount,
    }));
  }
}
