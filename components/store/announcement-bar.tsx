"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface Announcement {
  id: string;
  text: string;
  link: string | null;
}

/** Faixa do topo: com mais de um aviso, eles se alternam a cada 4,5s. */
export function AnnouncementBar({ items }: { items: Announcement[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % items.length), 4500);
    return () => clearInterval(timer);
  }, [items.length]);

  if (items.length === 0) return null;

  return (
    <div className="relative h-8 overflow-hidden bg-[color:var(--liv-brown)] text-[color:var(--liv-cream)]">
      {items.map((item, i) => {
        const content = <span className="line-clamp-1">{item.text}</span>;
        return (
          <div
            key={item.id}
            aria-hidden={i !== index}
            className={cn(
              "absolute inset-0 flex items-center justify-center px-4 text-center text-[11px] tracking-wide transition-all duration-500 sm:text-xs",
              i === index ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
            )}
          >
            {item.link ? (
              <Link href={item.link} tabIndex={i === index ? 0 : -1} className="hover:underline">
                {content}
              </Link>
            ) : (
              content
            )}
          </div>
        );
      })}
    </div>
  );
}
