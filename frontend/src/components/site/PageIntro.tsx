export function PageIntro({ eyebrow, title, children, animate = true }: { eyebrow: string; title: React.ReactNode; children?: React.ReactNode; animate?: boolean }) {
  return (
    <section className="container-x page-intro border-b border-rule" data-static={!animate}>
      <p className="eyebrow mb-5">{eyebrow}</p>
      <h1 className="display-lg max-w-4xl text-balance">{title}</h1>
      {children && <div className="mt-6 max-w-2xl text-lg text-muted-foreground">{children}</div>}
    </section>
  );
}
