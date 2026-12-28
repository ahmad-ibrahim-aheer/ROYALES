/* The brand logo. The word takes the text colour, so it works on light and dark. Files are in public/brand. */
export const Crown = ({ size = 40 }: { size?: number }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src="/brand/crown.svg" alt="" width={size} height={Math.round(size * 0.729)} />
);
export const Logo = ({ height = 22 }: { height?: number }) => (
  <span className="logo" role="img" aria-label="Royale">
    <Crown size={Math.round(height * 1.9)} />
    <span className="wordmark" style={{ height, width: Math.round(height * 4.955) }} />
  </span>
);
