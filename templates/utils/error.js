import { STATUS_CODES } from "node:http";

export class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

export { AppError as ApiError };

export function notFoundHandler(_req, _res, next) {
  next(new AppError(404, "Not Found"));
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  const candidate = error?.statusCode ?? error?.status;
  const statusCode = Number.isInteger(candidate) && candidate >= 400 && candidate < 600
    && (candidate < 500 || error instanceof AppError) ? candidate : 500;
  const message = statusCode >= 500
    ? "Internal Server Error"
    : error instanceof AppError ? error.message : STATUS_CODES[statusCode] ?? "Request Error";
  res.status(statusCode).json({ error: message });
}
