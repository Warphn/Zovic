import type { ReactNode } from "react"
import { CheckIcon } from "@/components/icons"
import { Badge } from "@/components/ui/badge"
import { formatPlanPrice, pricePerPerson, type PlanType } from "@/lib/subscription/rules"
import { cn } from "@/lib/utils"

// One plan as the landing and /planos show it: name, monthly price, what each person pays in a
// shared plan and what comes with it. The action (subscribe, sign up, manage) is the page's.
export function PlanCard({
  plan,
  isCurrent = false,
  highlight,
  children,
}: {
  plan: PlanType
  isCurrent?: boolean
  /** A short, true reason this is the plan to pick, shown as a badge by the name. */
  highlight?: string
  children: ReactNode
}) {
  const isShared = plan.userAmount > 1

  return (
    <section
      aria-labelledby={`plan-${plan.id}`}
      className={cn("flex flex-col rounded-2xl bg-surface/70 p-6", isCurrent && "ring-2 ring-[var(--color-red)]")}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={`plan-${plan.id}`} className="text-lg font-medium">
          {plan.name}
        </h2>
        {isCurrent ? (
          <Badge className="text-[10px]">Seu plano</Badge>
        ) : (
          highlight && <Badge className="text-[10px]">{highlight}</Badge>
        )}
      </div>
      <p className="mt-3">
        <span className="text-3xl font-medium tabular-nums tracking-[-0.02em]">{formatPlanPrice(plan.price)}</span>
        <span className="text-sm text-muted-foreground"> /mês</span>
      </p>
      {isShared && (
        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
          {formatPlanPrice(pricePerPerson(plan))} por pessoa com o plano cheio
        </p>
      )}
      <ul className="mt-4 flex-1 space-y-1.5 text-sm">
        {plan.perks.map((perk) => (
          <li key={perk} className="flex gap-2">
            <CheckIcon size={16} className="mt-0.5 text-primary" />
            {perk}
          </li>
        ))}
      </ul>
      <div className="mt-6">{children}</div>
    </section>
  )
}
