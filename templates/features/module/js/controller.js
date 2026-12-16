import { AppError } from "../../utils/error.js";
import * as service from "./__MODULE_NAME__.service.js";

function parseInput(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)
    || typeof body.name !== "string" || !body.name.trim() || typeof body.value !== "string") {
    throw new AppError(400, "Expected a nonblank name and a string value.");
  }

  return { name: body.name, value: body.value };
}

export function list(_req, res) {
  res.json(service.list());
}

export function create(req, res) {
  const item = service.create(parseInput(req.body));
  res.status(201).json(item);
}

export function get(req, res) {
  res.json(service.get(req.params.id));
}

export function replace(req, res) {
  res.json(service.replace(req.params.id, parseInput(req.body)));
}

export function remove(req, res) {
  service.remove(req.params.id);
  res.status(204).end();
}
