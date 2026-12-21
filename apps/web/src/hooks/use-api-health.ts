"use client";

import * as React from "react";
import { apiClient } from "@/services/api-client";
import type { HealthResponse } from "@tokenpilot/shared";

export function useApiHealth() {
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    apiClient
      .getHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "API unreachable");
      });
    return () => {
      active = false;
    };
  }, []);

  return { health, error };
}
