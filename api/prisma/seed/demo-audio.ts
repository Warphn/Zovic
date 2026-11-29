/**
 * Áudios de demonstração (LOCAL): seis músicas do catálogo ganham as faixas sintéticas de
 * db/dump/audio/, geradas por scripts/demo-audio.ts, para haver o que tocar. A duração passa a ser
 * a do arquivo, para a lista e o player mostrarem o mesmo tempo.
 *
 * O seed só grava o nome do arquivo. Os MP3 chegam até a API com `bun db:audio`, que o bun start
 * já roda depois do seed LOCAL.
 */
import type { Seeder } from "./support.ts";

const DEMO_AUDIO = [
  { music: "Pulso", file: "pulso.mp3", seconds: 46 },
  { music: "Café na Varanda", file: "cafe-na-varanda.mp3", seconds: 50 },
  { music: "Amplificador", file: "amplificador.mp3", seconds: 44 },
  { music: "Caderno de Rima", file: "caderno-de-rima.mp3", seconds: 44 },
  { music: "Sétima Menor", file: "setima-menor.mp3", seconds: 43 },
  { music: "Aurora", file: "aurora.mp3", seconds: 49 },
] as const;

export const seedDemoAudio: Seeder["run"] = async (tx) => {
  for (const demo of DEMO_AUDIO) {
    const updated = await tx.music.updateMany({
      where: { name: demo.music, deletedAt: null },
      data: { audioFile: demo.file, duration: demo.seconds },
    });
    if (updated.count !== 1) throw new Error(`Seed: "${demo.music}" deveria ser uma música ativa do catálogo (achei ${updated.count}).`);
  }
  return `${DEMO_AUDIO.length} músicas com áudio (${DEMO_AUDIO.map((demo) => demo.music).join(", ")})`;
};
