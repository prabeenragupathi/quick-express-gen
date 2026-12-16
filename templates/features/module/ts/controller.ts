import type { Request, Response } from "express";
import { AppError } from "../../utils/error.js";
import * as service from "./__MODULE_NAME__.service.js";

type ItemParams = { id: string };

function parseInput(body: unknown): service.ItemInput {
  if (!body || typeof body !== "object" || Array.isArray(body)
    || !("name" in body) || typeof body.name !== "string" || !body.name.trim()
    || !("value" in body) || typeof body.value !== "string") {
    throw new AppError(400, "Expected a nonblank name and a string value.");
  }

  return { name: body.name, value: body.value };
}

export function list(_req: Request, res: Response): void {
  res.json(service.list());
}

export function create(req: Request<Record<string, never>, service.Item, unknown>, res: Response<service.Item>): void {
  const item = service.create(parseInput(req.body));
  res.status(201).json(item);
}

export function get(req: Request<ItemParams>, res: Response): void {
  res.json(service.get(req.params.id));
}

export function replace(req: Request<ItemParams, service.Item, unknown>, res: Response<service.Item>): void {
  res.json(service.replace(req.params.id, parseInput(req.body)));
}

export function remove(req: Request<ItemParams>, res: Response): void {
  service.remove(req.params.id);
  res.status(204).end();
}
