-- =====================================================================
-- Curtidas de comentários (HU-37)
-- =====================================================================
-- Uma curtida por pessoa e comentário: a chave primária recusa a segunda.
-- Ela também serve de índice para contar as curtidas de um comentário.

CREATE TABLE comment_likes (
    comment_id integer     NOT NULL,
    user_id    integer     NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT comment_likes_pkey PRIMARY KEY (comment_id, user_id),
    CONSTRAINT comment_likes_comment_id_fkey FOREIGN KEY (comment_id)
        REFERENCES comments (id) ON DELETE CASCADE,
    CONSTRAINT comment_likes_user_id_fkey FOREIGN KEY (user_id)
        REFERENCES "user" (id) ON DELETE CASCADE
);
CREATE INDEX comment_likes_user_id_idx ON comment_likes (user_id);
