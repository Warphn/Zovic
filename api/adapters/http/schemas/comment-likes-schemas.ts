import Joi from "joi";
import { positiveIntParam } from "./playlist-id-params-schema.ts";

/** `/comments/:commentId/like` (HU-37). */
export const commentLikeParamsSchema = Joi.object({ commentId: positiveIntParam("commentId") });
