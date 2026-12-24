"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getDetailBackLink } from "@/lib/pokemon-navigation";
import { usePokemonOverview } from "./pokemon-overview-provider";

export function PokemonDetailBackLink() {
  const pathname = usePathname();
  const router = useRouter();
  const { snapshot, searchPosition } = usePokemonOverview();
  const { href, label, fromSearch } = getDetailBackLink(
    pathname,
    searchPosition,
    snapshot,
  );

  return (
    <Link
      href={href}
      className="pokemon-detail-back"
      onNavigate={(event) => {
        // Reuse the search history entry so Back doesn't reopen this detail.
        if (fromSearch) {
          event.preventDefault();
          router.back();
        }
      }}
    >
      <ArrowLeft size={14} aria-hidden="true" />
      {label}
    </Link>
  );
}
