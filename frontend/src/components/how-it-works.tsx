const STEPS = [
  {
    title: "Crie sua conta",
    description: "Nome, e-mail, senha e data de nascimento. Em um minuto você está dentro.",
  },
  {
    title: "Escolha um plano",
    description: "Individual, ou Família para até 4 pessoas. Quem assina convida o resto da casa por link.",
  },
  {
    title: "Aperte o play",
    description: "A tela inicial já traz o que tocar. Quanto mais você ouve e curte, melhores ficam as sugestões.",
  },
];

// Dot radii of the halftone edge, from paper (dots merged) to ink (dots gone)
const HALFTONE_DOT_RADII = [3.6, 2.8, 2, 1.2];
const HALFTONE_SPACING_PX = 7;

// Where the ink section meets the paper: rows of paper-colored dots that shrink into the ink,
// as a printed halftone would. `flip` runs the rows the other way, for the bottom edge.
function HalftoneEdge({ flip = false }: { flip?: boolean }) {
  const radii = flip ? HALFTONE_DOT_RADII.toReversed() : HALFTONE_DOT_RADII;
  return (
    <div aria-hidden="true">
      {radii.map((radius) => (
        <div
          key={radius}
          className="h-[7px]"
          style={{
            backgroundImage: `radial-gradient(circle, var(--background) ${radius}px, transparent ${radius + 0.5}px)`,
            backgroundSize: `${HALFTONE_SPACING_PX}px ${HALFTONE_SPACING_PX}px`,
          }}
        />
      ))}
    </div>
  );
}

export default function HowItWorks() {
  return (
    <section id="como-funciona" data-header-theme="dark" className="scroll-mt-16 bg-ink text-paper">
      <HalftoneEdge />
      <div className="mx-auto max-w-6xl px-6 py-24 md:px-8 md:py-32">
        <span className="mb-4 block font-mono text-xs text-paper/60">
          Como funciona
        </span>
        <h2 className="mb-16 max-w-2xl [--tape-color:var(--color-paper)] [--tape-ink:var(--color-ink)] text-4xl leading-[1.05] font-medium tracking-[-0.03em] sm:text-6xl">
          <span className="label-tape">Do cadastro à primeira faixa</span>
        </h2>

        <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative border-t border-paper/20 pt-8">
              <span className="absolute -top-px left-0 h-px w-12 bg-primary" />
              <span className="mb-6 block font-mono text-sm text-paper/60 tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mb-3 text-2xl font-medium tracking-[-0.02em]">{step.title}</h3>
              <p className="text-sm leading-relaxed text-paper/70">{step.description}</p>
            </li>
          ))}
        </ol>
      </div>
      <HalftoneEdge flip />
    </section>
  );
}
