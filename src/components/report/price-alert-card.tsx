"use client";

import * as React from "react";
import { Bell, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Input, Label } from "@/components/ui/field";
import type { ProviderId } from "@/lib/schemas/workload";

export function PriceAlertCard({
  reportId,
  watchedProviders,
  persisted,
}: {
  reportId?: string;
  watchedProviders: ProviderId[];
  persisted: boolean;
}) {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!persisted) {
      setError("Price-change alerts require Supabase credentials to be configured.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          reportId: reportId && reportId !== "preview" ? reportId : undefined,
          watchedProviders,
        }),
      });
      const data = (await res.json()) as { subscribed?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to subscribe right now.");
        return;
      }
      setDone(true);
    } catch {
      setError("Network error subscribing to price alerts.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Callout
      tone="warning"
      title="Your workload is already well-optimized (under $50/mo modeled savings)"
    >
      <p className="text-xs leading-relaxed text-ink-secondary">
        Honest verdict: switching models or adding routing right now may not justify the
        engineering effort. Leave your email and we will notify you when verified provider
        prices drop for your stack.
      </p>

      {done ? (
        <p className="mt-3 text-xs font-medium text-emerald-accent">
          You&apos;re subscribed to verified price-change alerts for this stack.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor="alert-email" className="sr-only">
              Email for price-change alerts
            </Label>
            <Input
              id="alert-email"
              type="email"
              required
              placeholder="alerts@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary" disabled={loading || !persisted}>
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Bell className="h-4 w-4" aria-hidden="true" />
            )}
            Notify me on price drops
          </Button>
        </form>
      )}
      {error ? <p className="mt-2 text-xs text-rose-accent">{error}</p> : null}
    </Callout>
  );
}
