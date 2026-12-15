import { STATUS_CODES } from "node:http";
import type { NextFunction, Request, Response } from "express";

export class AppError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

export { AppError as ApiError };

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, "Not Found"));
}

export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  const candidate = error && typeof error === "object"
    ? ("statusCode" in error ? error.statusCode : undefined) ?? ("status" in error ? error.status : undefined)
    : undefined;
  const statusCode = typeof candidate === "number" && Number.isInteger(candidate) && candidate >= 400 && candidate < 600
    && (candidate < 500 || error instanceof AppError) ? candidate : 500;
  const message = statusCode >= 500
    ? "Internal Server Error"
    : error instanceof AppError ? error.message : STATUS_CODES[statusCode] ?? "Request Error";
  res.status(statusCode).json({ error: message });
}
