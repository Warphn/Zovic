import Image from "next/image";
import Link from "next/link";
import { CHEAPEST_PLAN_PER_PERSON, SIGNUP_HREF } from "./signup-cta";
import { buttonVariants } from "./ui/button";
import { formatPlanPrice, pricePerPerson } from "@/lib/subscription/rules";
import { cn } from "@/lib/utils";

// Last call before the footer: the cat dozing in its record crate, one line, and the sign-up
// as a ticket taped to the page, so the action is an object of its own and not a line of text
export default function CallToAction() {
  return (
    <section className="bg-background">
      <div className="mx-auto grid max-w-6xl items-center gap-12 border-t border-ink/10 px-6 py-24 md:grid-cols-[auto_1fr_auto] md:gap-12 md:px-8 md:py-32">
        <Image
          src="/illustrations/cat-queue.png"
          alt=""
          aria-hidden="true"
          width={1262}
          height={840}
          className="sticker pointer-events-none h-auto w-56 rotate-6 select-none md:w-60"
        />
        <div className="max-w-xl">
          <h2 className="text-4xl leading-[1.05] font-medium tracking-[-0.03em] sm:text-5xl">
            <span className="label-tape">A próxima faixa já está na fila</span>
          </h2>
          <p className="mt-5 text-lg text-muted-foreground">Crie sua conta e comece pela música que não sai da sua cabeça</p>
        </div>

        {/* A ticket: what it costs on top, a perforation, the way in below */}
        <div className="relative w-full max-w-64 rotate-2 border border-ink/15 bg-surface p-6 shadow-[2px_3px_0_rgba(23,21,18,0.18)]">
          <span aria-hidden="true" className="tape -top-3 left-1/2 -translate-x-1/2 rotate-3" />
          <p className="text-sm text-muted-foreground">A partir de</p>
          <p className="mt-1 tabular-nums">
            <span className="text-3xl font-medium tracking-[-0.02em]">
              {formatPlanPrice(pricePerPerson(CHEAPEST_PLAN_PER_PERSON))}
            </span>
            <span className="text-sm text-muted-foreground"> por pessoa</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            No plano {CHEAPEST_PLAN_PER_PERSON.name}, cancele quando quiser
          </p>
          <div aria-hidden="true" className="-mx-6 my-5 border-t-2 border-dashed border-ink/15" />
          <Link href={SIGNUP_HREF} className={cn(buttonVariants({ size: "lg" }), "h-12 w-full text-base")}>
            Criar conta
          </Link>
        </div>
      </div>
    </section>
  );
}
