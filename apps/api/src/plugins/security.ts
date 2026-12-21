import type { FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import type { ApiEnvConfig } from "../config/env.js";

export async function registerSecurityPlugins(
  app: FastifyInstance,
  config: ApiEnvConfig
): Promise<void> {
  await app.register(cors, {
    origin: (origin, cb) => {
      // Allow non-browser requests (curl, server-to-server, healthchecks)
      if (!origin) {
        cb(null, true);
        return;
      }
      if (config.corsOrigins.includes(origin)) {
        cb(null, true);
        return;
      }
      cb(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id", "Retry-After"],
  });

  await app.register(cookie);

  app.addHook("onSend", async (request, reply, payload) => {
    reply.header("X-Request-Id", request.id);
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Frame-Options", "DENY");
    reply.header("Referrer-Policy", "strict-origin-when-cross-origin");
    reply.header("Cache-Control", reply.getHeader("cache-control") ?? "no-store");
    return payload;
  });
}
