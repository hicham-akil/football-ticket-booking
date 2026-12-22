export function SummaryCard({ children }) {
  return (
    <section className="fp-inverse sticky top-4 grid min-w-0 gap-4 rounded-panel p-5 text-meta [overflow-wrap:anywhere] max-[1051px]:static max-[1051px]:col-span-full [@media(max-height:600px)]:static">
      {children}
    </section>
  );
}
