// The plans on offer, for the screens. The subscription rules themselves live in the API
// (api/domain/use-cases); lib/api/subscriptions.ts talks to it.

export type PlanTypeId = "individual" | "family"

export interface PlanType {
  /** Same values as the API's `kind`. */
  id: PlanTypeId
  name: string
  /** Monthly price in BRL. */
  price: number
  /** How many people the plan holds, the subscriber included. */
  userAmount: number
  /** What the plan includes, as the plan cards list it. */
  perks: readonly string[]
}

// Same prices and sizes as api/prisma/seed/plan-types.ts
export const PLAN_TYPES: readonly PlanType[] = [
  {
    id: "individual",
    name: "Individual",
    price: 12.99,
    userAmount: 1,
    perks: ["1 perfil de acesso", "Todo o catálogo", "Histórico e recomendações só seus"],
  },
  {
    id: "family",
    name: "Família",
    price: 29.99,
    userAmount: 4,
    // What sells the plan first, the differentiator last, where it is remembered
    perks: [
      "Até 4 pessoas, cada uma com o próprio perfil",
      "Quem assina gerencia quem entra e sai",
      "Conta infantil sem conteúdo explícito para menores de 18 anos",
    ],
  },
]

const price = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })

/** A monthly price as the screens show it: "R$ 12,99". */
export function formatPlanPrice(value: number): string {
  return price.format(value)
}

/** What each person pays when the plan is full: the family plan split by its 4 people. */
export function pricePerPerson(plan: PlanType): number {
  return plan.price / plan.userAmount
}

export function planType(id: PlanTypeId): PlanType {
  return PLAN_TYPES.find((type) => type.id === id) ?? PLAN_TYPES[0]
}
