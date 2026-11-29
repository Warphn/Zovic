/**
 * Planos assinados e seus membros (LOCAL).
 *
 * Regras do modelo, conferidas antes de gravar:
 *   - todo plano tem ao menos um usuário e um admin;
 *   - nenhum plano passa do limite de usuários do seu tipo;
 *   - todo usuário está em ao menos um plano, menos os marcados como sem plano (USERS_WITHOUT_PLAN);
 *   - todo tipo de plano tem ao menos um plano.
 */
import { USERS, USERS_WITHOUT_PLAN } from "./users.ts";
import { byName, day, idOf, type Seeder } from "./support.ts";

const PLANS = [
  { name: "Família Andrade", type: "Família", admins: ["Ana Andrade"], members: ["Bruno Andrade", "Carla Andrade", "Diego Andrade"] },
  { name: "Família Costa", type: "Família", admins: ["Felipe Costa"], members: ["Gabriela Costa", "Heitor Costa", "Isabela Costa"] },
  { name: "Individual Elisa", type: "Individual", admins: ["Elisa Andrade"], members: [] },
  { name: "Individual João", type: "Individual", admins: ["João Lima"], members: [] },
  { name: "Individual Karina", type: "Individual", admins: ["Karina Rocha"], members: [] },
  { name: "Individual Lucas", type: "Individual", admins: ["Lucas Ferraz"], members: [] },
  { name: "Individual Marina", type: "Individual", admins: ["Marina Ferraz"], members: [] },
  { name: "Individual Nicolas", type: "Individual", admins: ["Nicolas Prado"], members: [] },
  { name: "Individual Olívia", type: "Individual", admins: ["Olívia Santos"], members: [] },
  { name: "Individual Pedro", type: "Individual", admins: ["Pedro Nogueira"], members: [] },
  { name: "Individual Rafaela", type: "Individual", admins: ["Rafaela Dias"], members: [] },
  { name: "Individual Sofia", type: "Individual", admins: ["Sofia Teixeira"], members: [] },
  { name: "Individual Tiago", type: "Individual", admins: ["Tiago Moura"], members: [] },
  { name: "Individual Vitória", type: "Individual", admins: ["Vitória Campos"], members: [] },
] as const;

export const seedPlans: Seeder["run"] = async (tx) => {
  const types = await tx.planType.findMany({ where: { deletedAt: null } });
  const typeIds = byName(types);
  const userIds = byName(await tx.user.findMany({ select: { id: true, name: true } }));

  const inSomePlan = new Set<string>(PLANS.flatMap((plan) => [...plan.admins, ...plan.members]));
  const withoutPlan = USERS.filter((user) => !inSomePlan.has(user.name) && !USERS_WITHOUT_PLAN.includes(user.name)).map((user) => user.name);
  if (withoutPlan.length) throw new Error(`Seed: usuários sem plano: ${withoutPlan.join(", ")}`);
  const markedButInPlan = USERS_WITHOUT_PLAN.filter((name) => inSomePlan.has(name));
  if (markedButInPlan.length) throw new Error(`Seed: marcados como sem plano, mas num plano: ${markedButInPlan.join(", ")}`);
  const unusedTypes = types.filter((type) => !PLANS.some((plan) => plan.type === type.name)).map((type) => type.name);
  if (unusedTypes.length) throw new Error(`Seed: tipos de plano sem nenhum plano: ${unusedTypes.join(", ")}`);

  for (const [i, plan] of PLANS.entries()) {
    const limit = types.find((type) => type.name === plan.type)?.userAmount ?? 0;
    const size = plan.admins.length + plan.members.length;
    if (size > limit) throw new Error(`Seed: "${plan.name}" tem ${size} usuários; o tipo ${plan.type} permite ${limit}.`);

    await tx.plan.create({
      data: {
        name: plan.name,
        typeId: idOf(typeIds, plan.type),
        createdAt: day(i),
        users: {
          create: [
            ...plan.admins.map((name) => ({ userId: idOf(userIds, name), isAdmin: true })),
            ...plan.members.map((name) => ({ userId: idOf(userIds, name), isAdmin: false })),
          ],
        },
      },
    });
  }
  return `${PLANS.length} planos, ${inSomePlan.size} usuários vinculados`;
};
