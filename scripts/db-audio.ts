/**
 * Copia as faixas de demonstração (db/dump/audio/) para onde a API lê os áudios: api/storage/audio/,
 * o padrão do `bun dev`, e o volume `audio` do container da API, quando ele está no ar.
 *
 *   bun db:audio
 *
 * O seed LOCAL liga essas faixas a todas as músicas do catálogo (api/prisma/seed/demo-audio.ts), e o
 * bun start roda esta cópia sozinho depois dele. Rode à mão depois de restaurar o dump.
 */
import { $ } from "bun";
import { cp, mkdir } from "node:fs/promises";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const DEMO_AUDIO_DIR = join(ROOT, "db", "dump", "audio");
const LOCAL_AUDIO_DIR = join(ROOT, "api", "storage", "audio");
/** O AUDIO_DIR da API no docker-compose.yml. */
const CONTAINER_AUDIO_DIR = "/data/audio";

/** Copia as faixas e devolve para onde elas foram. */
export async function installDemoAudio(): Promise<string[]> {
  await mkdir(LOCAL_AUDIO_DIR, { recursive: true });
  await cp(DEMO_AUDIO_DIR, LOCAL_AUDIO_DIR, { recursive: true });
  const destinations = ["api/storage/audio/"];

  const running = await $`docker compose ps --status running --services`.cwd(ROOT).quiet().nothrow();
  if (running.stdout.toString().split("\n").includes("api")) {
    await $`docker compose cp ${DEMO_AUDIO_DIR}/. api:${CONTAINER_AUDIO_DIR}`.cwd(ROOT).quiet();
    destinations.push("o volume audio do container api");
  }
  return destinations;
}

if (import.meta.main) {
  const destinations = await installDemoAudio();
  console.log(`Faixas de demonstração copiadas para ${destinations.join(" e ")}.`);
}
