import { formatPlanPrice, pricePerPerson, PLAN_TYPES } from "@/lib/subscription/rules"
import { cn } from "@/lib/utils"

// Where the landing's calls to action lead. A visitor has no account yet, so they go straight to
// sign-up, and from there to the plans, since listening needs a subscription.
export const SIGNUP_HREF = `/cadastro?next=${encodeURIComponent("/planos")}`

/** The plan where each person pays the least once it is full. */
export const CHEAPEST_PLAN_PER_PERSON = PLAN_TYPES.reduce((cheapest, plan) =>
  pricePerPerson(plan) < pricePerPerson(cheapest) ? plan : cheapest
)
const LOWEST_PRICE_PER_PERSON = pricePerPerson(CHEAPEST_PLAN_PER_PERSON)

// The line under a sign-up button: what it costs at least and that it can be undone
export function SignupRiskNote({ className }: { className?: string }) {
  return (
    <p className={cn("text-sm text-muted-foreground tabular-nums", className)}>
      A partir de {formatPlanPrice(LOWEST_PRICE_PER_PERSON)} por pessoa · cancele quando quiser
    </p>
  )
}
