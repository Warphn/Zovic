/**
 * Gera uma faixa de demonstração para cada música do catálogo do seed LOCAL, em db/dump/audio/:
 * músicas curtas e sintéticas (acordes, baixo e bateria feitos de ondas simples), sem direito
 * autoral de ninguém. O estilo vem do gênero do álbum; o tom, o andamento e a ordem dos acordes
 * mudam de faixa para faixa. Também grava db/dump/audio/faixas.json, que o seed LOCAL lê para ligar
 * cada arquivo à sua música, com a duração real (veja docs/banco-de-dados.md#dump).
 *
 *   bun scripts/demo-audio.ts
 *
 * Precisa do ffmpeg, que só converte o áudio gerado aqui para MP3. O resultado é sempre o mesmo:
 * o ruído da bateria sai de um gerador com semente fixa.
 */
import { mkdir, readdir, rm } from "node:fs/promises";
import { ALBUMS, SINGLES } from "../api/prisma/seed/catalog-data.ts";

const OUTPUT_DIR = "db/dump/audio";
/** O manifesto que o seed lê (api/prisma/seed/demo-audio.ts). */
const MANIFEST_FILE = `${OUTPUT_DIR}/faixas.json`;
const SAMPLE_RATE = 22_050;
/** Cerca de 32 segundos por faixa: as 63 cabem em poucos megabytes e dá para testar o player. */
const TARGET_SECONDS = 32;
const MP3_BITRATE = "32k";
const FADE_IN_SECONDS = 1;
const FADE_OUT_SECONDS = 3;
const PEAK = 0.9;

type Wave = "sine" | "triangle" | "square" | "saw";

/** O jeito de um gênero soar. */
interface Style {
  bpm: number;
  /** Acordes em notas MIDI, um por compasso, repetidos até completar a faixa. */
  chords: number[][];
  padWave: Wave;
  /** Colcheias do compasso (de 0 a 7) com bumbo. */
  kickSteps: number[];
  hasSnare: boolean;
  /** Atraso das colcheias ímpares, de 0 (reto) a 0.33 (swing). */
  swing: number;
  /** Arpejo em semicolcheias sobre o acorde. */
  hasArpeggio: boolean;
}

interface DemoTrack extends Style {
  file: string;
  title: string;
}

/** Um estilo por gênero do seed (api/prisma/seed/genres.ts). */
const STYLES: Record<string, Style> = {
  Rock: { bpm: 132, chords: [[52, 59, 64], [48, 55, 60], [55, 62, 67], [50, 57, 62]], padWave: "square", kickSteps: [0, 3, 4], hasSnare: true, swing: 0, hasArpeggio: false },
  MPB: { bpm: 96, chords: [[62, 65, 69, 72], [55, 59, 62, 65], [60, 64, 67, 71], [57, 60, 64, 67]], padWave: "triangle", kickSteps: [0, 3, 4], hasSnare: false, swing: 0.15, hasArpeggio: false },
  Sertanejo: { bpm: 104, chords: [[55, 59, 62], [50, 54, 57], [52, 55, 59], [48, 52, 55]], padWave: "triangle", kickSteps: [0, 4], hasSnare: true, swing: 0, hasArpeggio: true },
  Eletrônica: { bpm: 126, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], padWave: "saw", kickSteps: [0, 2, 4, 6], hasSnare: true, swing: 0, hasArpeggio: true },
  "Hip-Hop": { bpm: 88, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 62]], padWave: "sine", kickSteps: [0, 3, 5], hasSnare: true, swing: 0.28, hasArpeggio: false },
  Pop: { bpm: 118, chords: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], padWave: "saw", kickSteps: [0, 2, 4, 6], hasSnare: true, swing: 0, hasArpeggio: true },
  Jazz: { bpm: 112, chords: [[62, 65, 69, 72], [55, 59, 62, 65], [60, 64, 67, 71], [61, 65, 68, 71]], padWave: "triangle", kickSteps: [0, 4], hasSnare: false, swing: 0.33, hasArpeggio: true },
  Funk: { bpm: 130, chords: [[50, 53, 57], [50, 53, 57], [46, 50, 53], [48, 52, 55]], padWave: "square", kickSteps: [0, 3, 6], hasSnare: true, swing: 0, hasArpeggio: false },
  Samba: { bpm: 100, chords: [[57, 61, 64], [54, 57, 61], [59, 62, 66], [52, 56, 59]], padWave: "triangle", kickSteps: [0, 3, 4, 7], hasSnare: false, swing: 0.1, hasArpeggio: true },
};

/** "Café na Varanda" → "cafe-na-varanda". */
function slugOf(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** As músicas do catálogo, cada uma com o estilo do primeiro gênero e uma variação própria. */
function demoTracks(): DemoTrack[] {
  const releases = [
    ...ALBUMS.flatMap((album) => album.tracks.map((track) => ({ name: track.name, genre: album.genres[0]! }))),
    ...SINGLES.map((single) => ({ name: single.name, genre: single.genres[0]! })),
  ];
  return releases.map((release, index) => {
    const style = STYLES[release.genre];
    if (!style) throw new Error(`Não há estilo para o gênero "${release.genre}" em STYLES.`);
    // Variações pequenas e fixas: o mesmo gênero não soa igual em todas as faixas
    const transpose = (index * 5) % 7 - 3;
    const rotation = index % style.chords.length;
    return {
      ...style,
      file: `${slugOf(release.name)}.mp3`,
      title: release.name,
      bpm: style.bpm + ((index * 3) % 9) - 4,
      chords: [...style.chords.slice(rotation), ...style.chords.slice(0, rotation)].map((chord) => chord.map((note) => note + transpose)),
      hasArpeggio: index % 3 === 0 ? !style.hasArpeggio : style.hasArpeggio,
    };
  });
}

function frequencyOf(midiNote: number): number {
  return 440 * 2 ** ((midiNote - 69) / 12);
}

function oscillator(wave: Wave, phase: number): number {
  const cycle = phase - Math.floor(phase);
  switch (wave) {
    case "sine":
      return Math.sin(2 * Math.PI * cycle);
    case "triangle":
      return 4 * Math.abs(cycle - 0.5) - 1;
    case "square":
      return cycle < 0.5 ? 0.6 : -0.6;
    case "saw":
      return 2 * cycle - 1;
  }
}

/** Gerador de números pseudoaleatórios com semente fixa, para o ruído sair igual a cada execução. */
function seededNoise(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 2 ** 32;
    return (state / 2 ** 32) * 2 - 1;
  };
}

/** Soma um som curto ao buffer a partir de `startSeconds`. */
function addHit(samples: Float32Array, startSeconds: number, seconds: number, voice: (elapsed: number) => number): void {
  const start = Math.floor(startSeconds * SAMPLE_RATE);
  const length = Math.floor(seconds * SAMPLE_RATE);
  for (let offset = 0; offset < length && start + offset < samples.length; offset++) {
    samples[start + offset]! += voice(offset / SAMPLE_RATE);
  }
}

function renderTrack(track: DemoTrack, seed: number): Float32Array {
  const beatSeconds = 60 / track.bpm;
  const barSeconds = beatSeconds * 4;
  const bars = Math.max(track.chords.length, Math.round(TARGET_SECONDS / barSeconds / track.chords.length) * track.chords.length);
  const samples = new Float32Array(Math.ceil(bars * barSeconds * SAMPLE_RATE));
  const noise = seededNoise(seed);
  const eighthStart = (bar: number, step: number) => bar * barSeconds + (step + (step % 2 === 1 ? track.swing : 0)) * (beatSeconds / 2);

  for (let bar = 0; bar < bars; bar++) {
    const chord = track.chords[bar % track.chords.length]!;
    const barStart = bar * barSeconds;

    // Acorde: ataque lento e um leve vibrato, durante o compasso inteiro
    addHit(samples, barStart, barSeconds, (elapsed) => {
      const envelope = Math.min(1, elapsed / 0.08) * (1 - 0.35 * (elapsed / barSeconds));
      const vibrato = 1 + 0.003 * Math.sin(2 * Math.PI * 5 * elapsed);
      const sum = chord.reduce((total, note) => total + oscillator(track.padWave, frequencyOf(note) * vibrato * elapsed), 0);
      return (0.11 * envelope * sum) / chord.length;
    });

    // Baixo: a fundamental do acorde, duas oitavas abaixo, em cada tempo
    for (let beat = 0; beat < 4; beat++) {
      const bassFrequency = frequencyOf(chord[0]! - 24);
      addHit(samples, barStart + beat * beatSeconds, beatSeconds * 0.9, (elapsed) => 0.28 * Math.exp(-elapsed * 4) * Math.sin(2 * Math.PI * bassFrequency * elapsed));
    }

    for (let step = 0; step < 8; step++) {
      const start = eighthStart(bar, step);
      if (track.kickSteps.includes(step)) {
        // Bumbo: senoide que cai de 120 Hz para 45 Hz
        addHit(samples, start, 0.3, (elapsed) => {
          const frequency = 45 + 75 * Math.exp(-elapsed * 30);
          return 0.55 * Math.exp(-elapsed * 9) * Math.sin(2 * Math.PI * frequency * elapsed);
        });
      }
      if (track.hasSnare && (step === 2 || step === 6)) {
        addHit(samples, start, 0.18, (elapsed) => 0.22 * Math.exp(-elapsed * 22) * noise());
      }
      // Chimbal em todas as colcheias, mais fraco nas pares
      addHit(samples, start, 0.04, (elapsed) => (step % 2 === 0 ? 0.05 : 0.08) * Math.exp(-elapsed * 90) * noise());
    }

    if (track.hasArpeggio) {
      for (let step = 0; step < 16; step++) {
        const note = chord[step % chord.length]! + 12;
        addHit(samples, barStart + step * (beatSeconds / 4), beatSeconds / 4, (elapsed) => 0.07 * Math.exp(-elapsed * 10) * oscillator("triangle", frequencyOf(note) * elapsed));
      }
    }
  }

  return finish(samples);
}

/** Entrada e saída suaves, e o volume ajustado para o pico ficar em PEAK. */
function finish(samples: Float32Array): Float32Array {
  const fadeIn = FADE_IN_SECONDS * SAMPLE_RATE;
  const fadeOut = FADE_OUT_SECONDS * SAMPLE_RATE;
  let loudest = 0;
  for (let index = 0; index < samples.length; index++) {
    const fromEnd = samples.length - index;
    samples[index]! *= Math.min(1, index / fadeIn, fromEnd / fadeOut);
    loudest = Math.max(loudest, Math.abs(samples[index]!));
  }
  const gain = loudest > 0 ? PEAK / loudest : 1;
  return samples.map((sample) => sample * gain);
}

/** O áudio em WAV mono de 16 bits, que é o que o ffmpeg recebe pela entrada padrão. */
function toWav(samples: Float32Array): Uint8Array {
  const bytesPerSample = 2;
  const dataBytes = samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeText = (offset: number, text: string) => [...text].forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)));
  writeText(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeText(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * bytesPerSample, true);
  view.setUint16(32, bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeText(36, "data");
  view.setUint32(40, dataBytes, true);
  samples.forEach((sample, index) => view.setInt16(44 + index * bytesPerSample, Math.round(Math.max(-1, Math.min(1, sample)) * 32_767), true));
  return new Uint8Array(buffer);
}

async function encodeMp3(wav: Uint8Array, track: DemoTrack): Promise<void> {
  const ffmpeg = Bun.spawn(
    ["ffmpeg", "-y", "-loglevel", "error", "-i", "pipe:0", "-codec:a", "libmp3lame", "-b:a", MP3_BITRATE, "-ac", "1", "-metadata", `title=${track.title}`, "-metadata", "artist=Zovic (demonstração)", `${OUTPUT_DIR}/${track.file}`],
    { stdin: wav, stderr: "inherit" },
  );
  if ((await ffmpeg.exited) !== 0) throw new Error(`O ffmpeg falhou em ${track.file}. Ele está instalado?`);
}

await mkdir(OUTPUT_DIR, { recursive: true });
// Sai o que não é mais de nenhuma música, como uma faixa de uma música renomeada
for (const file of await readdir(OUTPUT_DIR)) {
  if (file.endsWith(".mp3")) await rm(`${OUTPUT_DIR}/${file}`);
}

const manifest: { music: string; file: string; seconds: number }[] = [];
for (const [index, track] of demoTracks().entries()) {
  const samples = renderTrack(track, index + 1);
  await encodeMp3(toWav(samples), track);
  manifest.push({ music: track.title, file: track.file, seconds: Math.round(samples.length / SAMPLE_RATE) });
}
await Bun.write(MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${manifest.length} faixas em ${OUTPUT_DIR}, com o manifesto ${MANIFEST_FILE}.`);
