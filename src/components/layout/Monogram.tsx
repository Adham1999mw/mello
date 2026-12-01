// The ND monogram in the current text color: the cream logo image is used as a mask
// over a `currentColor` fill, so it turns burgundy with the rest of the ivory bar.
// The image's edges are partly see-through, so the mask is stacked 3 times to make it solid.
const monogramMask = Array(3).fill("url(/brand/needle-monogram-cream.webp)").join(", ");

/** `className`: layout only (the width sets the size; default 38px, 46px from md). */
export default function Monogram({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={className ?? "block aspect-[596/389] w-[38px] bg-current md:w-[46px]"}
      style={{
        maskImage: monogramMask,
        maskSize: "contain",
        maskRepeat: "no-repeat",
        maskComposite: "add",
      }}
    />
  );
}
