import { getApp } from "./bootstrap.js";
import { env } from "./config/env.js";

async function bootstrap(): Promise<void> {
  const { app, dbMode } = await getApp();

  app.listen(env.port, "0.0.0.0", () => {
    console.log(
      `[TravelHub] Server listening on http://0.0.0.0:${env.port} (${dbMode})`
    );
  });
}

bootstrap().catch((err) => {
  console.error("[TravelHub] Fatal startup error:", err);
  process.exit(1);
});
