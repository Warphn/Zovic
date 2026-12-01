"use client";

import Link from "next/link";
import HeroPreview from "./hero-preview";
import { scrollToSection } from "./section-link";
import { SIGNUP_HREF, SignupRiskNote } from "./signup-cta";
import { Button, buttonVariants } from "./ui/button";
import { cn } from "@/lib/utils";

export default function Hero() {
  return (
    // Split hero: the promise on the left, the playlist page it describes on the right
    <section className="mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-12 px-6 pt-24 pb-16 md:grid-cols-[1fr_1.1fr] md:gap-16 md:px-8 md:pt-16 md:pb-0">
      <div>
        <h1 className="text-5xl leading-[1.02] font-medium tracking-[-0.03em] lg:text-6xl">
          <span className="label-tape">Música que entende o que você ouve</span>
        </h1>
        <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground sm:text-xl">
          Busque e toque na hora, receba sugestões pelo que você ouve e curte, comente o trecho exato de uma faixa e divida playlists e o plano com até 4 pessoas
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <Link href={SIGNUP_HREF} className={cn(buttonVariants({ size: "lg" }), "h-12 px-6 text-base")}>
            Criar conta
          </Link>
          <Button
            variant="outline"
            size="lg"
            onClick={() => scrollToSection("como-funciona")}
            className="h-12 px-6 text-base"
          >
            Ver como funciona
          </Button>
        </div>
        <SignupRiskNote className="mt-4" />
      </div>

      {/* Room above the preview for the cat that peeks over it; halftone printed under its corner */}
      <div className="relative mt-16 md:mt-0">
        <div
          aria-hidden="true"
          className="halftone absolute -right-8 -bottom-10 h-3/4 w-3/4 opacity-50 [mask-image:radial-gradient(closest-side,#000_40%,transparent)]"
        />
        <HeroPreview />
      </div>
    </section>
  );
}
