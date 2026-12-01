/**
 * Sobe e derruba o ambiente de desenvolvimento do Zovic.
 *
 *   bun start                                   → pergunta o ambiente, se é o primeiro acesso e o seed
 *   bun start backend [--first] [--seed=local]  → pula as perguntas (--seed=local ou --seed=prod)
 *   bun start banco                             → abre o acesso ao banco de produção (mesmo que bun db:connect)
 *   bun stop                                    → derruba todos os containers (o banco continua salvo)
 */
import * as p from "@clack/prompts";
import { $, type ShellPromise } from "bun";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pkg from "../package.json";
import { installDemoAudio } from "./db-audio.ts";
import { openProductionDb } from "./db-connect.ts";

type Env = "backend" | "frontend" | "full";

/** "banco" não sobe ambiente: abre o acesso ao banco de produção, e as outras perguntas não se aplicam. */
type Choice = Env | "banco";

/** Seed do banco: nenhum, LOCAL (dados de teste) ou PROD (só os dados reais). Ver docs/banco-de-dados.md. */
type Seed = "none" | "local" | "prod";

interface EnvPlan {
  /** Projetos que precisam de `bun install` local, além da raiz. */
  installs: string[];
  /** Argumentos do `docker compose` que sobem este ambiente. */
  compose: string[];
  /** O que fazer depois que o Docker subir. */
  next: string[];
}

const PLANS: Record<Env, EnvPlan> = {
  backend: {
    installs: ["api"],
    compose: ["up", "-d"],
    next: ["Em outro terminal: cd api && bun dev", "API em http://localhost:3333"],
  },
  frontend: {
    installs: ["frontend"],
    compose: ["--profile", "frontend", "up", "-d", "--build"],
    next: ["Em outro terminal: cd frontend && bun dev", "Frontend em http://localhost:3000"],
  },
  full: {
    installs: ["api", "frontend"],
    compose: ["--profile", "full", "up", "-d", "--build"],
    next: ["Frontend em http://localhost:3000", "API em http://localhost:3333"],
  },
};

const ROOT = join(import.meta.dir, "..");
const API = join(ROOT, "api");
const ENV_PATH = join(ROOT, ".env");
$.cwd(ROOT);

/** Encerra com mensagem amigável quando o usuário aperta Ctrl+C num prompt. */
function orExit<T>(value: T | symbol): T {
  if (p.isCancel(value)) {
    p.cancel("Cancelado.");
    process.exit(0);
  }
  return value as T;
}

async function ensureDocker() {
  const docker = await $`docker info`.quiet().nothrow();
  if (docker.exitCode !== 0) {
    p.log.error("O Docker não está rodando. Abra o OrbStack (ou Docker Desktop) e tente de novo.");
    process.exit(1);
  }
}

function warnBunVersion() {
  const expected = pkg.packageManager.replace("bun@", "");
  if (Bun.version !== expected) {
    p.log.warn(`Bun ${Bun.version} instalado; o projeto usa ${expected}.`);
  }
}

/** Roda um comando com spinner; se falhar, mostra a saída e encerra. */
async function step(label: string, done: string, command: ShellPromise) {
  const s = p.spinner();
  s.start(label);
  const result = await command.quiet().nothrow();
  if (result.exitCode !== 0) {
    s.stop(`Falhou: ${label}`, 1);
    console.error(result.stdout.toString() + result.stderr.toString());
    process.exit(result.exitCode);
  }
  s.stop(done);
}

/**
 * O COMPOSE_PROJECT_NAME do .env separa o ambiente de desenvolvimento do servidor. Sem .env, o
 * Compose usa o nome da pasta, que numa pasta "Zovic" é o mesmo projeto do servidor de produção.
 */
function ensureEnvFile() {
  if (existsSync(ENV_PATH)) return;
  copyFileSync(join(ROOT, ".env.example"), ENV_PATH);
  p.log.success(".env criado a partir do .env.example");
}

/** No clone do servidor (~/zovic), o bun start e o bun stop mexeriam nos containers de produção. */
function refuseServerClone() {
  const isServerClone = existsSync(ENV_PATH) && /^CLOUDFLARE_TUNNEL_TOKEN=\S/m.test(readFileSync(ENV_PATH, "utf8"));
  if (isServerClone) {
    p.log.error("Este é o clone do servidor (o .env tem o token do túnel). Aqui, use bun server.");
    process.exit(1);
  }
}

async function firstAccess(plan: EnvPlan) {
  for (const dir of [".", ...plan.installs]) {
    const name = dir === "." ? "raiz" : `${dir}/`;
    await step(`bun install em ${name}`, `Dependências instaladas em ${name}`, $`bun install`.cwd(join(ROOT, dir)));
  }

  if (plan.installs.includes("api")) {
    await step("Gerando o client do Prisma em api/", "Client do Prisma gerado em api/", $`bun run db:generate`.cwd(API));
  }
}

async function migrationsSucceeded() {
  for (let i = 0; i < 240; i++) {
    const out = await $`docker compose ps -a --format {{.State}}:{{.ExitCode}} flyway`.quiet().nothrow();
    const [state, code] = out.stdout.toString().trim().split(":");
    if (state === "exited") return code === "0";
    await Bun.sleep(500);
  }
  return false;
}

async function seedDatabase(seed: Exclude<Seed, "none">) {
  const s = p.spinner();
  s.start("Esperando as migrations do Flyway");
  if (!(await migrationsSucceeded())) {
    s.stop("As migrations falharam; o seed não rodou. Veja: docker compose logs flyway", 1);
    process.exit(1);
  }
  s.stop("Migrations aplicadas");

  // O seed roda pela api/, que pode não ter sido instalada (ex.: ambiente frontend).
  if (!existsSync(join(API, "node_modules"))) {
    await step("bun install em api/ (necessário para o seed)", "Dependências instaladas em api/", $`bun install`.cwd(API));
  }
  if (!existsSync(join(API, "generated/prisma"))) {
    await step("Gerando o client do Prisma em api/", "Client do Prisma gerado em api/", $`bun run db:generate`.cwd(API));
  }

  p.log.step(`bun run db:seed --env=${seed}`);
  const result = await $`bun run db:seed --env=${seed}`.cwd(API).nothrow();
  if (result.exitCode !== 0) process.exit(result.exitCode);

  // O seed LOCAL liga as faixas de demonstração a músicas do catálogo: sem os arquivos, elas não tocariam
  if (seed === "local") {
    const destinations = await installDemoAudio();
    p.log.success(`Faixas de demonstração copiadas para ${destinations.join(" e ")}`);
  }
}

function seedFromArgs(args: string[]): Seed | undefined {
  const arg = args.find((a) => a.startsWith("--seed="));
  if (!arg) return undefined;
  const value = arg.slice("--seed=".length);
  if (value !== "local" && value !== "prod") {
    p.log.error(`--seed inválido: "${value}". Use --seed=local ou --seed=prod.`);
    process.exit(1);
  }
  return value;
}

async function start(args: string[]) {
  p.intro("Zovic · iniciar o ambiente de desenvolvimento");

  const fromArgs = args.find((a): a is Choice => a in PLANS || a === "banco");

  const choice = fromArgs ?? orExit(
    await p.select<Choice>({
      message: "Como você quer rodar o Zovic?",
      showInstructions: false,
      options: [
        { value: "frontend", label: "frontend: editar o frontend", hint: "o Docker sobe banco, migrations e API; você roda o frontend com bun dev" },
        { value: "backend", label: "backend: editar a API", hint: "o Docker sobe banco e migrations; você roda a API com bun dev" },
        { value: "full", label: "full: só usar o sistema", hint: "o Docker sobe tudo; o site abre em http://localhost:3000" },
        { value: "banco", label: "banco: consultar o banco de produção", hint: "abre o acesso pelo Cloudflare Access, sem subir containers" },
      ],
    }),
  );

  if (choice === "banco") {
    await openProductionDb();
    p.outro("Caminho até o banco fechado.");
    return;
  }
  const env = choice;
  refuseServerClone();
  ensureEnvFile();

  const isFirst = fromArgs
    ? args.includes("--first")
    : orExit(
        await p.confirm({
          message: "É a primeira vez que você roda o Zovic nesta máquina?",
          active: "Sim",
          inactive: "Não",
          initialValue: false,
        }),
      );

  const seed = seedFromArgs(args) ?? (fromArgs
    ? "none"
    : orExit(
        await p.select<Seed>({
          message: "Quer inserir dados no banco (seed)?",
          showInstructions: false,
          initialValue: isFirst ? "local" : "none",
          options: [
            { value: "none", label: "Não", hint: "mantém os dados que já estão no banco" },
            { value: "local", label: "LOCAL: dados de teste", hint: "apaga o banco local e insere tudo de novo" },
            { value: "prod", label: "PROD: só os dados reais", hint: "tipos de plano e gêneros, sem apagar nada" },
          ],
        }),
      ));

  const plan = PLANS[env];

  warnBunVersion();
  await ensureDocker();
  if (isFirst) await firstAccess(plan);

  p.log.step(`docker compose ${plan.compose.join(" ")}`);
  await $`docker compose ${plan.compose}`;

  if (seed !== "none") await seedDatabase(seed);

  p.note(plan.next.join("\n"), "Próximos passos");
  p.outro("Para parar: bun stop");
}

async function stop() {
  p.intro("Zovic · parando o ambiente");
  refuseServerClone();
  if (!existsSync(ENV_PATH)) {
    p.log.error("Não há .env: não existe ambiente de desenvolvimento para parar.");
    process.exit(1);
  }
  await ensureDocker();
  // full e prod juntos incluem todos os serviços, qualquer que tenha sido o ambiente.
  await $`docker compose --profile full --profile prod down`;
  p.outro("Containers parados. O banco continua salvo no volume.");
}

const [command = "start", ...rest] = process.argv.slice(2);

try {
  if (command === "stop") await stop();
  else await start(rest);
} catch (err) {
  // Erros do Bun Shell já imprimiram a saída do comando; basta o resumo.
  const exitCode = (err as { exitCode?: number }).exitCode ?? 1;
  p.log.error(`Falhou (código ${exitCode}). Veja a saída acima.`);
  process.exit(exitCode);
}
