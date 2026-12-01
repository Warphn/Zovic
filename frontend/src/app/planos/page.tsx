"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Notice } from "@/components/ui/notice"
import Header from "@/components/header"
import { PlanCard } from "@/components/plan/plan-card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { safeRedirectPath } from "@/lib/auth/validation"
import { apiErrorMessage } from "@/lib/api/client"
import { useSubscribe, useSubscription } from "@/lib/api/subscriptions"
import { formatPlanPrice, PLAN_TYPES, type PlanType } from "@/lib/subscription/rules"

function PlansContent() {
  const router = useRouter()
  const next = useSearchParams().get("next")
  const { account, subscription, isPending, isError } = useSubscription()
  const subscribe = useSubscribe()
  const [choosing, setChoosing] = React.useState<PlanType | null>(null)

  const confirm = async () => {
    if (!choosing) return
    try {
      await subscribe.mutateAsync(choosing.id)
    } catch {
      return // the dialog shows subscribe.error
    }
    setChoosing(null)
    router.push(next ? safeRedirectPath(next) : "/meu-plano")
  }

  return (
    <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 md:px-8 py-10">
      <h1 className="text-3xl leading-[1.05] font-medium tracking-[-0.03em] sm:text-4xl">Planos</h1>
      <p className="mt-2 text-sm text-muted-foreground">Escolha como você quer ouvir. Dá para cancelar quando quiser.</p>

      <div className="mt-6 space-y-3">
        {next && !subscription && account && <Notice tone="info">Para ouvir, você precisa de uma assinatura.</Notice>}
        {isError && <Notice>Não foi possível verificar a sua assinatura. Recarregue a página para tentar de novo.</Notice>}
        {account && !account.isAdult && !subscription && !isPending && !isError && (
          <Notice tone="info">Só maiores de 18 anos podem assinar.</Notice>
        )}
        {subscription && (
          <Notice tone="info">
            Você já tem uma assinatura.{" "}
            <Link href="/meu-plano" className="font-semibold underline underline-offset-2">
              Ver meu plano
            </Link>
          </Notice>
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {PLAN_TYPES.map((plan) => {
          const current = subscription?.kind === plan.id
          return (
            <PlanCard key={plan.id} plan={plan} isCurrent={current}>
              {isPending ? null : !account ? (
                <Link
                  href={`/cadastro?next=${encodeURIComponent("/planos")}`}
                  className="inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
                >
                  Criar conta para assinar
                </Link>
              ) : current ? (
                <Link
                  href="/meu-plano"
                  className="inline-flex h-9 w-full items-center justify-center rounded-md border border-border text-sm font-semibold hover:bg-muted/30"
                >
                  Gerenciar plano
                </Link>
              ) : (
                <Button
                  size="lg"
                  className="h-9 w-full text-sm font-semibold"
                  disabled={!account.isAdult || Boolean(subscription) || isError}
                  onClick={() => {
                    subscribe.reset()
                    setChoosing(plan)
                  }}
                >
                  Assinar {plan.name}
                </Button>
              )}
            </PlanCard>
          )
        })}
      </div>

      <Dialog open={choosing !== null} onOpenChange={(open) => !open && setChoosing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assinar o plano {choosing?.name}?</DialogTitle>
            <DialogDescription>
              {choosing && `${formatPlanPrice(choosing.price)} por mês.`} O pagamento ainda é simulado: a assinatura começa na hora.
            </DialogDescription>
          </DialogHeader>
          {subscribe.isError && <Notice>{apiErrorMessage(subscribe.error)}</Notice>}
          <DialogFooter>
            <Button variant="ghost" size="lg" onClick={() => setChoosing(null)}>
              Cancelar
            </Button>
            <Button size="lg" onClick={confirm} disabled={subscribe.isPending}>
              {subscribe.isPending ? "Assinando…" : "Confirmar assinatura"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function PlansPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans selection:bg-primary/20 selection:text-foreground">
      <Header />
      <main className="flex-1 pt-16">
        {/* useSearchParams needs a Suspense boundary so the page can still prerender */}
        <React.Suspense fallback={null}>
          <PlansContent />
        </React.Suspense>
      </main>
    </div>
  )
}
