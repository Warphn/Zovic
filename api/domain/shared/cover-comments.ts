/** A música é dividida em trechos desta duração, e cada trecho tem os próprios adesivos na capa (HU-38). */
export const COVER_SEGMENT_SECONDS = 26;

/** A capa nunca mostra mais adesivos do que isto ao mesmo tempo. */
export const COVER_COMMENTS_PER_SEGMENT = 3;

export interface CoverCandidate {
  timestamp: number | null;
  likeCount: number;
  createdAt: Date;
}

export type CoverPick<T extends CoverCandidate> = T & { timestamp: number };

/** O trecho de 26 segundos em que um momento da música cai: 0 para 0:00 a 0:25, 1 para 0:26 a 0:51. */
export function coverSegmentOf(timestamp: number): number {
  return Math.floor(timestamp / COVER_SEGMENT_SECONDS);
}

/** O segundo em que acaba o trecho do momento, quando o adesivo sai da capa: 52 para 0:40. */
export function coverSegmentEnd(timestamp: number): number {
  return (coverSegmentOf(timestamp) + 1) * COVER_SEGMENT_SECONDS;
}

function hasTimestamp<T extends CoverCandidate>(comment: T): comment is CoverPick<T> {
  return comment.timestamp !== null;
}

/** Mais curtido primeiro; no empate, o mais recente. */
function byLikesThenNewest(first: CoverCandidate, second: CoverCandidate): number {
  return second.likeCount - first.likeCount || second.createdAt.getTime() - first.createdAt.getTime();
}

/**
 * Os comentários que viram adesivos na capa: em cada trecho, os mais curtidos com momento
 * marcado nele. Sai na ordem do momento, que é a ordem em que a capa os mostra.
 */
export function pickCoverComments<T extends CoverCandidate>(comments: T[]): CoverPick<T>[] {
  const bySegment = new Map<number, CoverPick<T>[]>();
  for (const comment of comments.filter(hasTimestamp)) {
    const segment = coverSegmentOf(comment.timestamp);
    bySegment.set(segment, [...(bySegment.get(segment) ?? []), comment]);
  }

  const picked = [...bySegment.values()].flatMap((segmentComments) =>
    segmentComments.toSorted(byLikesThenNewest).slice(0, COVER_COMMENTS_PER_SEGMENT),
  );
  return picked.toSorted((first, second) => first.timestamp - second.timestamp);
}
