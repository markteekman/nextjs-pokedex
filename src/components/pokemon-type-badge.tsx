import type { CSSProperties, ReactNode } from "react";
import type { PokemonType } from "@/lib/pokemon-types";

type Props = {
  type: PokemonType;
};

export default function PokemonTypeBadge({ type }: Props): ReactNode {
  return (
    <span
      className="pokemon-type-badge"
      style={{ "--type-id": type.id } as CSSProperties}
    >
      {type.name}
    </span>
  );
}
