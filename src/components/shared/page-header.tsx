import type { ReactNode } from "react";

/** The season/tool index header. Detail identities and the live desk have their own scale. */
export function PageHeader({ title, description, meta }: { title: string; description: string; meta?: ReactNode }) {
  return (
    <header className="relative grid items-end gap-x-12 gap-y-5 border-b border-line px-[var(--page-gutter)] pb-8 pt-10 lg:grid-cols-[auto_minmax(0,1fr)] lg:pt-14">
      <h1 className="page-title">{title}</h1>
      <p className="max-w-[52ch] text-base leading-relaxed text-text-secondary lg:justify-self-end lg:text-right">
        {description}
        {meta && <span className="mt-1 block text-sm text-text-muted">{meta}</span>}
      </p>
    </header>
  );
}
