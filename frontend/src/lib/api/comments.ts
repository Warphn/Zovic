import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { json, request } from "./client"

// /api/musics/:musicId/comments and /api/comments/:id (api/adapters/http/comment-controller.ts).
// Minors get an empty list and cannot comment or report: the API decides, the screen only hides the panel.

/** A comment as GET /musics/:musicId/comments lists it, newest first. */
export interface MusicComment {
  id: number
  musicId: number
  userId: number
  authorName: string
  comment: string
  /** Seconds into the music the comment points at; null when it points at none. */
  timestamp: number | null
  /** ISO date. */
  createdAt: string
  /** Written by the signed-in account: it can delete it, and cannot report or like it. */
  isMine: boolean
  /** How many people liked the comment (HU-37). */
  likeCount: number
  /** Whether the signed-in account liked it. */
  isLikedByMe: boolean
}

/** A comment that becomes a sticker on the cover of the Now Playing screen (HU-38). */
export interface CoverComment {
  id: number
  authorName: string
  comment: string
  /** Second of the music when the sticker shows up. */
  timestamp: number
  /** Second when its 26-second stretch ends and the sticker leaves the cover. */
  leavesAt: number
  likeCount: number
}

export interface NewComment {
  comment: string
  timestamp: number | null
}

export const commentsApi = {
  list: (musicId: number, signal?: AbortSignal) =>
    request<MusicComment[]>(`/musics/${musicId}/comments`, { signal }),
  /** The most liked comments of each stretch, in the order of their moment; the API picks them. */
  listCover: (musicId: number, signal?: AbortSignal) =>
    request<CoverComment[]>(`/musics/${musicId}/comments/cover`, { signal }),
  create: (musicId: number, input: NewComment) =>
    request<Omit<MusicComment, "authorName" | "isMine" | "likeCount" | "isLikedByMe">>(
      `/musics/${musicId}/comments`,
      json("POST", input),
    ),
  remove: (commentId: number) => request<void>(`/comments/${commentId}`, { method: "DELETE" }),
  report: (commentId: number, reason: string) =>
    request<{ success: true }>(`/comments/${commentId}/reports`, json("POST", { reason })),
  like: (commentId: number) => request<void>(`/comments/${commentId}/like`, { method: "PUT" }),
  unlike: (commentId: number) => request<void>(`/comments/${commentId}/like`, { method: "DELETE" }),
}

/** The heart switches between the two requests: liking again and unliking twice are no-ops in the API. */
export function toggleCommentLike(comment: Pick<MusicComment, "id" | "isLikedByMe">): Promise<void> {
  return comment.isLikedByMe ? commentsApi.unlike(comment.id) : commentsApi.like(comment.id)
}

export const commentKeys = {
  all: ["comments"] as const,
  music: (musicId: number) => [...commentKeys.all, "music", musicId] as const,
  // Under the music's key: a new comment or like refreshes the cover too
  cover: (musicId: number) => [...commentKeys.music(musicId), "cover"] as const,
}

export function useMusicComments(musicId: number) {
  return useQuery({
    queryKey: commentKeys.music(musicId),
    queryFn: ({ signal }) => commentsApi.list(musicId, signal),
  })
}

/** Off (musicId null) for the sample tracks and while the cover comments are turned off. */
export function useCoverComments(musicId: number | null) {
  return useQuery({
    queryKey: commentKeys.cover(musicId ?? 0),
    queryFn: ({ signal }) => commentsApi.listCover(musicId ?? 0, signal),
    enabled: musicId !== null,
  })
}

export function useCreateComment(musicId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: NewComment) => commentsApi.create(musicId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: commentKeys.music(musicId) }),
  })
}

export function useDeleteComment(musicId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (commentId: number) => commentsApi.remove(commentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: commentKeys.music(musicId) }),
  })
}

export function useToggleCommentLike(musicId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: toggleCommentLike,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: commentKeys.music(musicId) }),
  })
}

/** Reporting changes nothing on the list: the comment stays until an admin acts on it. */
export function useReportComment() {
  return useMutation({
    mutationFn: ({ commentId, reason }: { commentId: number; reason: string }) => commentsApi.report(commentId, reason),
  })
}
