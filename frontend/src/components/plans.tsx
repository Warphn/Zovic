import Image from "next/image"
import Link from "next/link"
import { PlanCard } from "@/components/plan/plan-card"
import { buttonVariants } from "./ui/button"
import { SIGNUP_HREF } from "@/components/signup-cta"
import { PLAN_TYPES } from "@/lib/subscription/rules"
import { cn } from "@/lib/utils"

// The landing leads with the family plan: it is the cheapest per person and the one with what
// other services lack (the kids' account). Its card comes first and gets the filled button.
const FEATURED_PLAN_ID = "family"
const PLANS_FEATURED_FIRST = PLAN_TYPES.toSorted(
  (plan, otherPlan) => Number(otherPlan.id === FEATURED_PLAN_ID) - Number(plan.id === FEATURED_PLAN_ID)
)

// The two plans, for whoever is still deciding, in the same cards as /planos. A visitor signs up
// first and then subscribes on /planos.
export default function Plans() {
  return (
    <section id="planos" className="scroll-mt-16 bg-background">
      <div className="mx-auto max-w-6xl px-6 py-24 md:px-8 md:py-32">
        <div className="grid items-end gap-10 md:grid-cols-[1fr_auto] md:gap-16">
          <div>
            <span className="mb-4 block font-mono text-xs text-muted-foreground">Planos</span>
            <h2 className="max-w-2xl text-4xl leading-[1.05] font-medium tracking-[-0.03em] sm:text-6xl">
              <span className="label-tape">Sozinho ou com a família</span>
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Os dois planos dão acesso a todo o catálogo. Dá para cancelar quando quiser.
            </p>
          </div>
          {/* The family plan in one picture: four cats, one record player */}
          <Image
            src="/illustrations/cat-family.png"
            alt=""
            aria-hidden="true"
            width={1637}
            height={855}
            className="sticker pointer-events-none h-auto w-full max-w-sm -rotate-3 select-none md:w-96"
          />
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-2">
          {PLANS_FEATURED_FIRST.map((plan) => {
            const isFeatured = plan.id === FEATURED_PLAN_ID
            return (
              <PlanCard key={plan.id} plan={plan} highlight={isFeatured ? "Mais barato por pessoa" : undefined}>
                <Link
                  href={SIGNUP_HREF}
                  className={cn(buttonVariants({ size: "lg", variant: isFeatured ? "default" : "outline" }), "h-11 w-full text-sm")}
                >
                  Assinar o {plan.name}
                </Link>
              </PlanCard>
            )
          })}
        </div>
      </div>
    </section>
  )
}
