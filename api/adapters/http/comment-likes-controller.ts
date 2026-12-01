import type { RequestHandler } from "express";
import type { LikeCommentUseCase, UnlikeCommentUseCase } from "../../domain/use-cases/comment-likes.ts";

export interface CommentLikesUseCases {
  likeComment: LikeCommentUseCase;
  unlikeComment: UnlikeCommentUseCase;
}

export interface CommentLikesController {
  like: RequestHandler;
  unlike: RequestHandler;
}

// Curtidas de comentários (HU-37). `:commentId` já passou pelo validateParams.
export function makeCommentLikesController(useCases: CommentLikesUseCases): CommentLikesController {
  return {
    like: async (req, res) => {
      await useCases.likeComment.execute({ userId: res.locals.userId, commentId: Number(req.params.commentId) });

      res.sendStatus(204);
    },
    unlike: async (req, res) => {
      await useCases.unlikeComment.execute({ userId: res.locals.userId, commentId: Number(req.params.commentId) });

      res.sendStatus(204);
    },
  };
}
