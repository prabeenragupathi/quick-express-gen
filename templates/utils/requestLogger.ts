import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";

import type { RequestHandler } from "express";

export const requestLogger: RequestHandler = (req, res, next) => {
  const requestId = randomUUID();
  res.setHeader("X-Request-Id", requestId);
  if (process.env.NODE_ENV === "test") return next();

  const start = performance.now();
  const path = req.originalUrl
    .split("?", 1)[0]
    .replace(/[\s\p{Cc}\p{Cf}]/gu, encodeURIComponent);
  const log = (event: string, status?: number | "-") => {
    const line = `${new Date().toISOString()} ${event} ${requestId} ${req.method} ${path}`;
    const text =
      status === undefined
        ? line
        : `${line} ${status} ${Math.round(performance.now() - start)}ms`;
    if (!process.stdout.isTTY || process.env.NO_COLOR !== undefined) {
      console.log(text);
      return;
    }
    const color =
      event === "request.received"
        ? process.stdout.hasColors?.(256)
          ? "38;5;214"
          : "93"
        : event === "request.completed" &&
            typeof status === "number" &&
            status < 400
          ? "92"
          : "91";
    console.log(`\x1b[${color}m${text}\x1b[0m`);
  };

  const onFinish = () => {
    res.off("close", onClose);
    log("request.completed", res.statusCode);
  };
  const onClose = () => {
    res.off("finish", onFinish);
    log("request.aborted", res.headersSent ? res.statusCode : "-");
  };
  res.once("finish", onFinish);
  res.once("close", onClose);
  log("request.received");
  next();
};
