export default function TokenIcon({ token, size = "md" }) {
  const className = `token-logo token-logo-${size} token-logo-${
    token.kind || "erc20"
  }`;

  if (token.logoURI) {
    return (
      <span className={className} aria-hidden="true">
        <img src={token.logoURI} alt="" />
      </span>
    );
  }

  return (
    <span className={className} aria-hidden="true">
      {(token.symbol || "?").slice(0, 4)}
    </span>
  );
}
