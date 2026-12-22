import Image from "next/image";
import { type ReactNode, useCallback, useState } from "react";

const PLACEHOLDER_DELAY_MS = 120;

type Props = {
  src: string | null;
  eager: boolean;
};

export default function PokeSprite({ src, eager }: Props): ReactNode {
  const [showPlaceholder, setShowPlaceholder] = useState(!src);

  const checkArtwork = useCallback((image: HTMLImageElement | null) => {
    if (!image) return;
    // Both cache hits and failures can finish before hydration.
    if (image.complete) {
      setShowPlaceholder(image.naturalWidth === 0);
      return;
    }

    const timer = window.setTimeout(() => {
      if (!image.complete) setShowPlaceholder(true);
    }, PLACEHOLDER_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <span
      className="pokeslot-image"
      data-placeholder={showPlaceholder || undefined}
      aria-hidden="true"
    >
      {src && (
        <Image
          ref={checkArtwork}
          src={src}
          alt=""
          width={88}
          height={88}
          sizes="88px"
          loading={eager ? "eager" : "lazy"}
          // Handle each native event, including a change of srcset candidate.
          onLoadCapture={() => setShowPlaceholder(false)}
          onErrorCapture={() => setShowPlaceholder(true)}
        />
      )}
    </span>
  );
}
