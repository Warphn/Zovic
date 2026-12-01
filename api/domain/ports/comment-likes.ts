// As curtidas dos comentários (HU-37), uma por pessoa e comentário. Quem pode curtir (maior de
// idade, comentário ativo e de outra pessoa) é decidido antes, nos casos de uso. As duas escritas
// são idempotentes, para a tela poder repetir o pedido sem erro.

export interface CommentLikes {
  /** Curte o comentário. Se a pessoa já curtiu, nada muda. */
  like(commentId: number, userId: number): Promise<void>;

  /** Desfaz a curtida. Se a pessoa não tinha curtido, nada muda. */
  unlike(commentId: number, userId: number): Promise<void>;
}
