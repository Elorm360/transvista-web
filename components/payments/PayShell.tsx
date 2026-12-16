import { Container } from "@/components/ui/Container";

/** Card layout shared by the pay link and payment result pages. */
export function PayShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main id="main-content" className="bg-canvas py-16 lg:py-24">
      <Container>
        <div className="mx-auto max-w-2xl rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-wider text-sunrise-text">TransVista Africa</p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-ink">{title}</h1>
          <div className="mt-6">{children}</div>
        </div>
      </Container>
    </main>
  );
}
