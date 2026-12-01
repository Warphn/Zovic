import { describe, expect, it } from "bun:test";
import {
  COVER_COMMENTS_PER_SEGMENT,
  COVER_SEGMENT_SECONDS,
  coverSegmentEnd,
  pickCoverComments,
} from "./cover-comments.ts";

interface Candidate {
  id: number;
  timestamp: number | null;
  likeCount: number;
  createdAt: Date;
}

function candidate(id: number, timestamp: number | null, likeCount: number, createdAt = "2026-11-01T12:00:00Z"): Candidate {
  return { id, timestamp, likeCount, createdAt: new Date(createdAt) };
}

function ids(comments: { id: number }[]): number[] {
  return comments.map((comment) => comment.id);
}

describe("pickCoverComments", () => {
  it("usa trechos de 26 segundos e no máximo 3 comentários por trecho", () => {
    expect(COVER_SEGMENT_SECONDS).toBe(26);
    expect(COVER_COMMENTS_PER_SEGMENT).toBe(3);
  });

  it("critério 3: o trecho de um momento acaba no próximo múltiplo de 26 segundos", () => {
    expect(coverSegmentEnd(0)).toBe(26);
    expect(coverSegmentEnd(25)).toBe(26);
    expect(coverSegmentEnd(26)).toBe(52);
    expect(coverSegmentEnd(40)).toBe(52);
  });

  it("critério 1: dos 5 comentários entre 0:26 e 0:52, fica com os 3 mais curtidos", () => {
    const comments = [
      candidate(1, 27, 1),
      candidate(2, 30, 9),
      candidate(3, 40, 5),
      candidate(4, 45, 0),
      candidate(5, 51, 7),
    ];

    expect(ids(pickCoverComments(comments))).toEqual([2, 3, 5]);
  });

  it("escolhe os 3 de cada trecho separadamente", () => {
    const comments = [
      candidate(1, 0, 1),
      candidate(2, 25, 2),
      candidate(3, 26, 0),
      candidate(4, 60, 3),
    ];

    expect(ids(pickCoverComments(comments))).toEqual([1, 2, 3, 4]);
  });

  it("no empate de curtidas, fica com o mais recente", () => {
    const comments = [
      candidate(1, 30, 2, "2026-11-01T10:00:00Z"),
      candidate(2, 31, 2, "2026-11-03T10:00:00Z"),
      candidate(3, 32, 2, "2026-11-02T10:00:00Z"),
      candidate(4, 33, 2, "2026-10-30T10:00:00Z"),
    ];

    // O 4, o mais antigo, fica de fora; os outros saem na ordem do momento
    expect(ids(pickCoverComments(comments))).toEqual([1, 2, 3]);
  });

  it("critério 4: deixa de fora o comentário sem momento marcado", () => {
    const comments = [candidate(1, null, 50), candidate(2, 10, 0)];

    expect(ids(pickCoverComments(comments))).toEqual([2]);
  });

  it("devolve os escolhidos na ordem do momento, para a capa seguir a música", () => {
    const comments = [candidate(1, 80, 0), candidate(2, 5, 0), candidate(3, 40, 0)];

    expect(pickCoverComments(comments).map((comment) => comment.timestamp)).toEqual([5, 40, 80]);
  });
});
