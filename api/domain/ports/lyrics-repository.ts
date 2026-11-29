/** O texto das letras (tabela lyrics). Qual música usa cada letra fica em Music.lyricsId. */
export interface LyricsRepository {
  /** Guarda uma letra nova e devolve o id dela. */
  create(text: string): Promise<number>;
  replace(id: number, text: string): Promise<void>;
  /** Null se a letra não existir. */
  findText(id: number): Promise<string | null>;
  /** Apagar uma letra que não existe não é erro. */
  remove(id: number): Promise<void>;
}
