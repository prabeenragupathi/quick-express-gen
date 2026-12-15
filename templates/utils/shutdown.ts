import type { Server } from "node:http";

interface ShutdownOptions {
  cleanup?: () => void | Promise<void>;
  timeoutMs?: number;
}

export function installShutdownHandlers(
  server: Server,
  { cleanup = () => {}, timeoutMs = 10_000 }: ShutdownOptions = {},
): void {
  let shuttingDown = false;

  function shutdown(reason: string, failure?: { error: unknown }): void {
    if (failure) {
      process.exitCode = 1;
      console.error(`${reason}:`, failure.error);
    }
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Shutting down (${reason})...`);

    const deadline = setTimeout(() => {
      console.error(`Shutdown timed out after ${timeoutMs} ms.`);
      process.exit(1);
    }, timeoutMs);

    async function drain(): Promise<void> {
      try {
        await new Promise<void>((resolve, reject) => {
          server.close((error: NodeJS.ErrnoException | undefined) => {
            if (error && error.code !== "ERR_SERVER_NOT_RUNNING") reject(error);
            else resolve();
          });
        });
      } catch (error) {
        process.exitCode = 1;
        console.error("Failed to close the HTTP server:", error);
      }

      try {
        await cleanup();
      } catch (error) {
        process.exitCode = 1;
        console.error("Shutdown cleanup failed:", error);
      } finally {
        // Let Node exit naturally, but keep the deadline for leaked handles.
        deadline.unref();
      }
    }

    void drain();
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("uncaughtException", (error) => shutdown("Uncaught exception", { error }));
  process.on("unhandledRejection", (error) => shutdown("Unhandled rejection", { error }));
  server.on("error", (error) => shutdown("HTTP server error", { error }));
}
