/**
 * Áudios de demonstração (LOCAL): toda música do catálogo ganha a sua faixa sintética de
 * db/dump/audio/, gerada por scripts/demo-audio.ts, para nenhuma ficar sem tocar. A duração passa a
 * ser a do arquivo, para a lista e o player mostrarem o mesmo tempo.
 *
 * O seed só grava o nome do arquivo, lido de db/dump/audio/faixas.json. Os MP3 chegam até a API com
 * `bun db:audio`, que o bun start já roda depois do seed LOCAL.
 */
import { join } from "node:path";
import type { Seeder } from "./support.ts";

const MANIFEST_PATH = join(import.meta.dir, "..", "..", "..", "db", "dump", "audio", "faixas.json");

interface DemoAudio {
  music: string;
  file: string;
  seconds: number;
}

export const seedDemoAudio: Seeder["run"] = async (tx) => {
  const manifest = Bun.file(MANIFEST_PATH);
  if (!(await manifest.exists())) {
    throw new Error(`Seed: falta ${MANIFEST_PATH}. Gere as faixas com "bun scripts/demo-audio.ts", na raiz.`);
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const demos = (await manifest.json()) as DemoAudio[];

  for (const demo of demos) {
    const updated = await tx.music.updateMany({
      where: { name: demo.music, deletedAt: null },
      data: { audioFile: demo.file, duration: demo.seconds },
    });
    if (updated.count !== 1) throw new Error(`Seed: "${demo.music}" deveria ser uma música ativa do catálogo (achei ${updated.count}).`);
  }

  const withoutAudio = await tx.music.count({ where: { audioFile: null, deletedAt: null } });
  if (withoutAudio > 0) {
    throw new Error(`Seed: ${withoutAudio} músicas ficaram sem áudio. Gere as faixas de novo com "bun scripts/demo-audio.ts".`);
  }
  return `${demos.length} músicas com áudio de demonstração`;
};
