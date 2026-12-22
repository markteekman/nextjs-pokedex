import Link from "next/link";
import type { ReactNode } from "react";
import type { PokemonType } from "@/lib/pokemon-types";
import formatDexNumber from "@/utilities/format-dex-number";
import PokemonTypeBadge from "./pokemon-type-badge";
import PokeSprite from "./pokesprite";

type Props = {
  id: number;
  name: string;
  types: PokemonType[];
  src: string | null;
  eager: boolean;
  onNavigate?: () => void;
};

export function PokeSlot({
  id,
  name,
  types,
  src,
  eager,
  onNavigate,
}: Props): ReactNode {
  return (
    <li>
      <Link
        href={`/${id}`}
        prefetch={false}
        onNavigate={onNavigate}
        className="pokeslot relative flex flex-col items-center gap-2 p-3 text-center"
      >
        <span className="pokeslot-number">{formatDexNumber(id)}</span>
        <PokeSprite key={src} src={src} eager={eager} />
        <p className="leading-none">{name}</p>
        <span className="pokeslot-types flex flex-wrap justify-center gap-0.5">
          {types.map((pokemonType) => (
            <PokemonTypeBadge key={pokemonType.id} type={pokemonType} />
          ))}
        </span>
      </Link>
    </li>
  );
}
