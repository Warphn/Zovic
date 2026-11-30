import Image from "next/image"
import Link from "next/link"
import { PlanCard } from "@/components/plan/plan-card"
import { buttonVariants } from "./ui/button"
import { PLAN_TYPES } from "@/lib/subscription/rules"
import { cn } from "@/lib/utils"

// The two plans, for whoever is still deciding, in the same cards as /planos, where subscribing
// happens; it also asks a visitor to create an account first.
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
          {PLAN_TYPES.map((plan) => (
            <PlanCard key={plan.id} plan={plan}>
              <Link href="/planos" className={cn(buttonVariants({ size: "lg" }), "h-11 w-full text-sm")}>
                Assinar o {plan.name}
              </Link>
            </PlanCard>
          ))}
        </div>
      </div>
    </section>
  )
}
