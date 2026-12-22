"use client";

import Image from "next/image";
import { useState } from "react";
import { usePokedexPreferences } from "@/hooks/use-pokedex-preferences";

// Stack at 340px of screen content. Otherwise split the remaining width
// after the case, screen padding and column gap, up to 14rem per image.
const ARTWORK_SIZES = [
  "(max-width: calc(340px + 5.75rem)) 10rem",
  "(max-width: 700px) min(14rem, calc((100vw - 7.25rem) / 2))",
  "min(14rem, calc((90vw - 18.75rem) / 2))",
].join(", ");

type Props = {
  src: string;
  alt: string;
  preload: boolean;
};

export default function PokemonDetailSprite({ src, alt, preload }: Props) {
  const { ready, reduceMotion } = usePokedexPreferences();
  const [loaded, setLoaded] = useState(false);
  const [hasBounced, setHasBounced] = useState(false);

  return (
    <Image
      src={src}
      alt={alt}
      width={224}
      height={224}
      sizes={ARTWORK_SIZES}
      className="pokemon-detail-artwork"
      preload={preload}
      data-entrance={
        ready && loaded && !reduceMotion && !hasBounced ? "bounce" : undefined
      }
      onLoad={() => setLoaded(true)}
      onAnimationEnd={(event) => {
        if (event.animationName === "pokemon-detail-bounce")
          setHasBounced(true);
      }}
    />
  );
}
