import Link from "next/link";
import { F1 } from "@/components/shared/broadcast";

export interface BreadcrumbItem {
  name: string;
  href?: "/" | `/${string}`;
}
export interface BreadcrumbsProps {
  items: readonly BreadcrumbItem[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav className="min-w-0 max-w-full basis-full sm:basis-auto" aria-label="Breadcrumb" style={{ color: F1.fg3 }}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-0 text-sm">
        {items.map((item, index) => (
          <li key={`${item.name}-${index}`} className="flex min-w-0 max-w-full items-center gap-2">
            {index > 0 && <span className="shrink-0" aria-hidden>/</span>}
            {item.href ? (
              <Link href={item.href} className="inline-flex min-w-0 min-h-11 items-center transition-colors hover:text-white">
                <span className="break-words">{item.name}</span>
              </Link>
            ) : (
              <span className="break-words" aria-current="page" style={{ color: F1.fg2 }}>{item.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
