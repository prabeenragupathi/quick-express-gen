import { randomUUID } from "node:crypto";
import cors from "cors";
import express, { type Application, type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { z } from "zod";
import { AppError } from "./utils/error.js";

const echoBody = z.strictObject({ message: z.string().max(1000).regex(/\S/) });
const json = (schema: object) => ({ "application/json": { schema } });
const errorResponse = (description: string) => ({
  description,
  content: json({
    type: "object",
    required: ["error"],
    properties: { error: { type: "string" } },
  }),
});

const statusResponse = {
  description: "The application is running",
  content: json({
    type: "object",
    required: ["status"],
    properties: { status: { const: "ok" } },
  }),
};

const openApi = {
  openapi: "3.1.0",
  info: { title: "Express API", version: "1.0.0" },
  paths: {
    "/health": {
      get: { summary: "Check application health", responses: { 200: statusResponse } },
    },
    "/api/v1/status": {
      get: {
        summary: "Get API status",
        responses: { 200: statusResponse, 429: errorResponse("Rate limit exceeded") },
      },
    },
    "/api/v1/echo": {
      post: {
        summary: "Echo a nonblank message",
        requestBody: { required: true, content: json(z.toJSONSchema(echoBody)) },
        responses: {
          200: { description: "The echoed message", content: json(z.toJSONSchema(echoBody)) },
          400: errorResponse("Malformed JSON or invalid request body"),
          413: errorResponse("Request body exceeds 16 KB"),
          415: errorResponse("Unsupported media type, charset, or encoding"),
          429: errorResponse("Rate limit exceeded"),
        },
      },
    },
  },
};

export function configureApi(app: Application): void {
  const allowedOrigins = new Set(process.env.CORS_ORIGINS?.split(",").map((origin) => origin.trim()).filter(Boolean));

  app.use(pinoHttp({
    ...(process.env.NODE_ENV === "test" && { level: "silent" }),
    genReqId(_req, res) {
      const id = randomUUID();
      res.setHeader("X-Request-Id", id);
      return id;
    },
    // Log the path and status, not query strings, headers, or bodies.
    serializers: {
      req: ({ id, method, url }) => ({ id, method, path: url?.split("?", 1)[0] }),
      res: ({ statusCode }) => ({ statusCode }),
    },
  }));
  app.use(helmet());
  app.use(cors({
    origin: (origin, callback) => callback(null, origin !== undefined && allowedOrigins.has(origin)),
    exposedHeaders: ["X-Request-Id"],
  }));

  app.get("/openapi.json", (_req, res) => res.json(openApi));
  app.use("/api/v1", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, "Too many requests. Please try again later.")),
  }));
  app.post("/api/v1/echo", express.json({ limit: "16kb" }), (error: unknown, _req: Request, _res: Response, next: NextFunction) => {
    const status = error && typeof error === "object" && "status" in error ? error.status : undefined;
    switch (status) {
      case 400:
        next(new AppError(400, "Malformed JSON request body."));
        return;
      case 413:
        next(new AppError(413, "Request body exceeds 16 KB."));
        return;
      case 415:
        next(new AppError(415, "Unsupported charset or encoding."));
        return;
      default:
        next(error);
    }
  }, (req: Request, res: Response, next: NextFunction) => {
    const mediaType = req.get("Content-Type")?.split(";", 1)[0].trim().toLowerCase();
    if (mediaType !== "application/json") {
      next(new AppError(415, "Content-Type must be application/json."));
      return;
    }
    const result = echoBody.safeParse(req.body);
    if (!result.success) {
      next(new AppError(400, "Expected a nonblank message of at most 1000 characters."));
      return;
    }
    res.json(result.data);
  });
}
