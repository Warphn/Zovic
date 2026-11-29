import { ValidationError } from "../errors/domain-error.ts";

/** Folga para as letras mais longas; um texto maior que isso é colagem errada. */
export const MAX_LYRICS_LENGTH = 20_000;

/** Tira os espaços das pontas e as quebras de linha do Windows, e confere o tamanho (HU-31). */
export function validateLyrics(text: string): string {
  const normalized = text.replaceAll("\r\n", "\n").trim();
  if (normalized.length === 0) {
    throw new ValidationError("Lyrics cannot be empty");
  }
  if (normalized.length > MAX_LYRICS_LENGTH) {
    throw new ValidationError(`Lyrics cannot exceed ${MAX_LYRICS_LENGTH} characters`);
  }
  return normalized;
}
