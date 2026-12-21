import { loadEnvConfig } from "./config/env.js";
import { buildApp } from "./app.js";

async function start() {
  const config = loadEnvConfig();
  const app = await buildApp({ config });

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Shutting down TokenPilot API gracefully");
    try {
      await app.close();
      process.exit(0);
    } catch (err) {
      app.log.error({ err }, "Error during graceful shutdown");
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  try {
    await app.listen({ port: config.port, host: config.host });
    app.log.info(
      { port: config.port, host: config.host, corsOrigins: config.corsOrigins },
      "TokenPilot API listening"
    );
  } catch (err) {
    app.log.error({ err }, "Failed to start TokenPilot API");
    process.exit(1);
  }
}

void start();
