import { randomUUID } from "node:crypto";
import { AppError } from "../../utils/error.js";

const items = new Map();

export function list() {
  return [...items.values()];
}

export function create(input) {
  const item = { ...input, id: randomUUID() };
  items.set(item.id, item);
  return item;
}

export function get(id) {
  const item = items.get(id);
  if (!item) throw new AppError(404, "Not Found");
  return item;
}

export function replace(id, input) {
  get(id);
  const item = { ...input, id };
  items.set(id, item);
  return item;
}

export function remove(id) {
  if (!items.delete(id)) throw new AppError(404, "Not Found");
}
