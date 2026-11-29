// HTTP client for the API (/api/...): the one place that calls fetch. The session cookie goes
// along (credentials: "include"), and any failure comes back as an ApiError whose message can be
// shown as is. Services in lib/api/<domain>.ts build on `request`; see lib/api/README.md.

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3333"

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message)
  }
}

// Messages for the error codes the UI can trigger; anything else falls back to a generic one
const MESSAGES: Record<string, string> = {
  "Email already in use": "Já existe uma conta com esse email.",
  "Admins cannot remove their own account": "Você não pode remover a sua própria conta.",
  "The last platform admin cannot be removed": "Não dá para remover o último admin da plataforma.",
  "The last platform admin cannot lose the admin role":
    "Não dá para tirar o papel do último admin da plataforma. Torne outra conta admin antes.",
  "Music must have at least one artist": "A música precisa de pelo menos um artista.",
  // Music upload (api/domain/shared/audio.ts) and albums (api/domain/use-cases/manage-catalog.ts)
  "Music must have an audio file": "Escolha o arquivo de áudio da música.",
  "Audio file must be an MP3": "O áudio precisa ser um MP3.",
  "Audio file must be at most 20 MB": "O áudio pode ter no máximo 20 MB.",
  "Album not found": "Esse álbum não está mais no catálogo.",
  "A genre with this name already exists": "Já existe um gênero com esse nome.",
  "An artist with this name already exists": "Já existe um artista com esse nome.",
  // Album covers (api/domain/shared/cover-image.ts)
  "Album must have a cover image": "Escolha a imagem de capa do álbum.",
  "Cover image must be a JPEG, PNG or WebP": "A capa precisa ser uma imagem JPEG, PNG ou WebP.",
  "Cover image must be at most 2 MB": "A capa pode ter no máximo 2 MB.",
  // Playlists (api/domain/use-cases): the owner edits and deletes it; owner and collaborators change the musics
  "Only playlist admins can edit it": "Só quem criou a playlist pode editá-la.",
  "Only playlist admins can delete it": "Só quem criou a playlist pode apagá-la.",
  "Only playlist members can add musics": "Só quem monta a playlist pode adicionar músicas.",
  "Only playlist members can remove musics": "Só quem monta a playlist pode tirar músicas.",
  "Only playlist members can reorder musics": "Só quem monta a playlist pode mudar a ordem.",
  // Playlist collaborators (HU-19, api/domain/use-cases/playlist-collaborators.ts)
  "Account not found": "Não há conta com esse email.",
  "This account has no active subscription": "Essa conta não tem assinatura ativa, então não pode colaborar.",
  "User is already a member of this playlist": "Essa pessoa já está na playlist.",
  "Only the playlist owner manages collaborators": "Só quem criou a playlist gerencia os colaboradores.",
  "Collaborator not found": "Essa pessoa já não está na playlist.",
  "The last admin cannot leave the playlist":
    "Quem criou a playlist não pode sair dela. Para deixá-la, exclua a playlist.",
  "Music is already in this playlist": "Essa música já está na playlist.",
  "Music is not in this playlist": "Essa música já tinha saído da playlist.",
  "Music not found": "Essa música não está mais no catálogo.",
  "Playlist not found": "A playlist não existe mais ou é privada.",
  "The new order must have exactly the playlist's musics; reload it and try again":
    "A playlist mudou enquanto você ordenava. Recarregue e tente de novo.",
  // Comments and reports (api/domain/entities/comment.ts, comment-report.ts and the comment use cases)
  "Comment cannot be empty": "O comentário não pode ficar vazio.",
  "Comment cannot exceed 280 characters": "O comentário pode ter no máximo 280 caracteres.",
  "Underage users cannot comment": "Só maiores de 18 anos podem comentar.",
  "Underage users cannot interact with comments": "Só maiores de 18 anos podem denunciar comentários.",
  "Comment not found": "Esse comentário já foi apagado.",
  "You can only delete your own comments": "Você só pode apagar os seus próprios comentários.",
  "You cannot report your own comment": "Você não pode denunciar o seu próprio comentário.",
  "You have already reported this comment": "Você já denunciou este comentário.",
  "Report reason cannot be empty": "Informe o motivo da denúncia.",
  // Subscriptions (api/domain/use-cases and the requireSubscription middleware)
  "Only adults can subscribe": "Só maiores de 18 anos podem assinar.",
  "Account already has an active subscription": "Você já tem uma assinatura ativa.",
  "Only the plan manager can cancel it": "Só quem gerencia o plano pode cancelar a assinatura.",
  "No active subscription": "Você não tem uma assinatura ativa.",
  "Active subscription required": "Para ouvir, você precisa de uma assinatura.",
  // Family plans and invitations
  "Only the plan manager can list members": "Só quem gerencia o plano vê os membros.",
  "Only the plan manager can invite": "Só quem gerencia o plano pode convidar.",
  "Only the plan manager can cancel invitations": "Só quem gerencia o plano pode cancelar convites.",
  "Only the plan manager can remove members": "Só quem gerencia o plano pode remover membros.",
  "This invitation was sent to another email": "Este convite foi enviado para outro email.",
  "Invitation not found": "Convite inválido, expirado ou já usado.",
  "Member not found": "Essa pessoa já não está no plano.",
  "The plan has no free slots": "O plano não tem vagas livres. Remova alguém ou cancele um convite.",
  "Only family plans accept invitations": "Só o plano Família tem convites.",
  "This email is already a member of the plan": "Esse email já faz parte do plano.",
  "This email already has a pending invitation": "Esse email já tem um convite pendente.",
  "Leave or cancel your current plan before accepting an invitation":
    "Saia ou cancele o seu plano atual antes de aceitar um convite.",
  "The manager cannot leave the plan: cancel it instead":
    "Quem gerencia o plano não pode sair dele. Cancele a assinatura.",
  "The manager cannot be removed: cancel the plan instead":
    "Quem gerencia o plano não pode ser removido. Cancele a assinatura.",
}

/** A path the API returns, like an album's `coverUrl`, as an address the browser can load (an <img src>). */
export function apiUrl(path: string): string {
  return `${API_URL}${path}`
}

/** Message to show for any error thrown by a request (or by anything else). */
export function apiErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Algo deu errado. Tente de novo."
}

/** `{ q: "x", limit: 5, skip: undefined }` → "?q=x&limit=5"; "" when nothing is set. */
export function queryString(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ""
}

/** JSON body with the given method, for mutations: `request(path, json("PATCH", body))`. */
export const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    const headers = new Headers(init.headers)
    // Only json() bodies are strings; a FormData gets its multipart Content-Type (with the boundary) from fetch
    if (typeof init.body === "string") headers.set("Content-Type", "application/json")
    res = await fetch(`${API_URL}/api${path}`, { ...init, headers, credentials: "include" })
  } catch (error) {
    // A cancelled request (the query was superseded) is not a connection problem
    if (init.signal?.aborted) throw error
    throw new ApiError(0, "Não foi possível falar com a API. Verifique a conexão.")
  }
  // The API's JSON shape is the contract the caller types; 204 is for the void calls
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  if (res.status === 204) return undefined as T
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, errorMessage(res.status, body))
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return body as T
}

function errorMessage(status: number, body: unknown): string {
  if (body && typeof body === "object") {
    if ("message" in body && typeof body.message === "string" && MESSAGES[body.message]) {
      return MESSAGES[body.message]
    }
    if ("fields" in body && Array.isArray(body.fields)) return "Confira os campos: algum valor é inválido."
  }
  if (status === 401) return "Sua sessão expirou. Entre de novo."
  if (status === 403) return "Só admins da plataforma podem fazer isso."
  if (status === 404) return "Registro não encontrado (pode já ter sido removido)."
  return "Algo deu errado. Tente de novo."
}
