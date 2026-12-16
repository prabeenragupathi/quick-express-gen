import type { Request, Response } from "express";
import { getStatus } from "./status.service.js";

export function statusController(_req: Request, res: Response): void {
  res.json(getStatus());
}
