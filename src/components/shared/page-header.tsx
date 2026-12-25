import type { ReactNode } from "react";

/** The season/tool index header. Detail identities and the live desk have their own scale. */
export function PageHeader({ title, description, meta, label }: {
  title: string;
  description: string;
  /** Facts about the page in the mono line above the title: counts, the season, the round. */
  meta?: ReactNode;
  /** The red lead of that line, a word or two naming the section. */
  label?: string;
}) {
  return (
    <header className="relative border-b border-line px-[var(--page-gutter)] pb-7 pt-10">
      {(label || meta) && (
        <div className="flex flex-col items-start gap-2 font-mono text-[11px] uppercase sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
          {label && <span className="shrink-0 tracking-[0.24em] text-signal-red">{label}</span>}
          {label && meta && <span aria-hidden className="hidden h-px w-10 shrink-0 bg-line sm:block" />}
          {meta && <span className="min-w-0 leading-relaxed tracking-[0.16em] text-text-muted">{meta}</span>}
        </div>
      )}
      <h1 className="page-title mt-3">{title}<span className="text-signal-red">.</span></h1>
      <p className="mt-3 max-w-[56ch] text-base leading-relaxed text-text-secondary">{description}</p>
    </header>
  );
}
