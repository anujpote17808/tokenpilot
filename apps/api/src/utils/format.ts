export function formatUsd(amount: number, opts?: { decimals?: number }): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const decimals = opts?.decimals ?? (Math.abs(safe) > 0 && Math.abs(safe) < 1 ? 4 : 2);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatPercent(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return "0%";
  return `${value.toFixed(decimals)}%`;
}
