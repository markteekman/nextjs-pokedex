import Image from "next/image";
import { type ReactNode, useCallback, useState } from "react";

const PLACEHOLDER_DELAY_MS = 120;
// The catalog switches to rows below 17.5rem, plus 5.75rem for the case and screen.
const ARTWORK_SIZES = "(width < 23.25rem) 4.375rem, 88px";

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
          sizes={ARTWORK_SIZES}
          loading={eager ? "eager" : "lazy"}
          // Handle each native event, including a change of srcset candidate.
          onLoadCapture={() => setShowPlaceholder(false)}
          onErrorCapture={() => setShowPlaceholder(true)}
        />
      )}
    </span>
  );
}
