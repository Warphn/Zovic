import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "./ui/button";
import { cn } from "@/lib/utils";

// Last call before the footer: quiet paper, the cat dozing in its record crate, one line and one action
export default function CallToAction() {
  return (
    <section className="bg-background">
      <div className="mx-auto grid max-w-6xl items-center gap-10 border-t border-ink/10 px-6 py-24 md:grid-cols-[auto_1fr_auto] md:gap-16 md:px-8 md:py-32">
        <Image
          src="/illustrations/cat-queue.png"
          alt=""
          aria-hidden="true"
          width={1262}
          height={840}
          className="sticker pointer-events-none h-auto w-56 rotate-6 select-none md:w-72"
        />
        <div className="max-w-xl">
          <h2 className="text-4xl leading-[1.05] font-medium tracking-[-0.03em] sm:text-5xl">
            <span className="label-tape">A próxima faixa já está na fila</span>
          </h2>
          <p className="mt-5 text-lg text-muted-foreground">Crie sua conta e comece pela música que não sai da sua cabeça</p>
        </div>
        <Link href="/playlist" className={cn(buttonVariants({ size: "lg" }), "h-12 shrink-0 self-start px-6 text-base md:self-auto")}>
          Começar a ouvir
        </Link>
      </div>
    </section>
  );
}
