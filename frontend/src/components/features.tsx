import Image from "next/image"
import type { ReactNode } from "react"
import { CommentPreview, ForYouPreview, QueuePreview } from "@/components/landing-previews"
import { cn } from "@/lib/utils"

// What Zovic does, in the three parts the site is built around: listening, keeping and
// discovering, and listening with other people. Each part shows one real screen in miniature.

interface FeatureArea {
  id: string
  label: string
  title: string
  description: string
  items: string[]
  keys?: string[]
  preview: ReactNode
  /** A cat drawing over the preview's top edge. */
  illustration?: { src: string; width: number; height: number }
}

const AREAS: FeatureArea[] = [
  {
    id: "ouvir",
    label: "Ouvir",
    title: "Busque, aperte o play e siga a letra",
    description:
      "A tela inicial já traz o que tocar. A busca mostra faixas, artistas e álbuns nas primeiras letras, e a faixa toca ali mesmo, sem trocar de página.",
    items: [
      "Fila à vista, com a faixa anterior ao lado",
      "Letra da faixa aberta no player",
      "Catálogo por gênero, do samba ao eletrônico",
    ],
    keys: ["←", "→", "Espaço"],
    preview: <QueuePreview />,
    illustration: { src: "/illustrations/cat-lyrics.png", width: 1333, height: 1062 },
  },
  {
    id: "guardar",
    label: "Guardar e descobrir",
    title: "O que você ouve vira sugestão",
    description:
      "Curta ou descurta cada faixa. As curtidas vão para as suas Músicas Curtidas, o histórico guarda o que tocou, e as recomendações seguem os gêneros que você mais ouve.",
    items: [
      "Playlists com capa, cor e a ordem que você arrastar",
      "Públicas ou privadas, em grade ou em lista",
      "Histórico para voltar ao que tocou ontem",
    ],
    preview: <ForYouPreview />,
    illustration: { src: "/illustrations/cat-hero.png", width: 1178, height: 1022 },
  },
  {
    id: "juntos",
    label: "Juntos",
    title: "Comente o trecho, divida o som",
    description:
      "Marque o segundo exato da faixa no seu comentário e veja onde os outros comentaram. Monte playlists com outros assinantes e divida o plano Família com até 4 pessoas.",
    items: [
      "Convite por link para entrar no plano Família",
      "Conta infantil sem conteúdo explícito",
      "Comentário impróprio pode ser denunciado e é revisado pelo admin",
    ],
    preview: <CommentPreview />,
    illustration: { src: "/illustrations/cat-comment.png", width: 547, height: 395 },
  },
]

export default function Features() {
  return (
    <section id="recursos" className="scroll-mt-16 bg-background">
      <div className="mx-auto max-w-6xl px-6 py-24 md:px-8 md:py-32">
        <span className="mb-4 block font-mono text-xs text-muted-foreground">Recursos</span>
        <h2 className="max-w-3xl text-4xl leading-[1.05] font-medium tracking-[-0.03em] sm:text-6xl">
          <span className="label-tape">Ouvir, guardar e dividir num lugar só</span>
        </h2>

        <div className="mt-16 md:mt-24">
          {AREAS.map((area, index) => (
            <article
              key={area.id}
              className="grid items-center gap-10 border-t border-ink/10 py-16 md:grid-cols-2 md:gap-16 md:py-20"
            >
              <div className={cn(index % 2 === 1 && "md:order-2")}>
                <p className="mb-4 flex items-baseline gap-3 font-mono text-xs text-muted-foreground">
                  <span className="tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                  {area.label}
                </p>
                <h3 className="text-3xl leading-tight font-medium tracking-[-0.02em] sm:text-4xl">{area.title}</h3>
                <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">{area.description}</p>
                <ul className="mt-6 max-w-md border-t border-ink/10">
                  {area.items.map((item) => (
                    <li key={item} className="border-b border-ink/10 py-3 text-sm">
                      {item}
                    </li>
                  ))}
                </ul>
                {area.keys && (
                  <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                    {area.keys.map((key) => (
                      <kbd
                        key={key}
                        className="rounded-sm border border-border bg-surface px-1.5 py-0.5 font-mono text-xs text-foreground"
                      >
                        {key}
                      </kbd>
                    ))}
                    <span className="ml-1">controlam o player</span>
                  </p>
                )}
              </div>

              <div className={cn("relative", area.illustration && "pt-24 sm:pt-28")}>
                {area.illustration && (
                  <Image
                    src={area.illustration.src}
                    alt=""
                    aria-hidden="true"
                    width={area.illustration.width}
                    height={area.illustration.height}
                    className={cn(
                      "sticker pointer-events-none absolute top-0 z-10 h-24 w-auto translate-y-[12%] select-none sm:h-28",
                      // The cat sits on the card's outer corner, away from the text column
                      index % 2 === 0 ? "right-6 rotate-6" : "left-6 -rotate-3"
                    )}
                  />
                )}
                {/* Each screen is a photocopy taped to the page, leaning the other way from the last */}
                <div className={cn("relative", index % 2 === 0 ? "rotate-2" : "-rotate-2")}>
                  <span aria-hidden="true" className={cn("tape -top-3", index % 2 === 0 ? "left-6 -rotate-3" : "right-1/3 rotate-4")} />
                  {area.preview}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
