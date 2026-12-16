import { randomUUID } from "node:crypto";
import { AppError } from "../../utils/error.js";

export type ItemInput = { name: string; value: string };
export type Item = ItemInput & { id: string };

const items = new Map<string, Item>();

export function list(): Item[] {
  return [...items.values()];
}

export function create(input: ItemInput): Item {
  const item = { ...input, id: randomUUID() };
  items.set(item.id, item);
  return item;
}

export function get(id: string): Item {
  const item = items.get(id);
  if (!item) throw new AppError(404, "Not Found");
  return item;
}

export function replace(id: string, input: ItemInput): Item {
  get(id);
  const item = { ...input, id };
  items.set(id, item);
  return item;
}

export function remove(id: string): void {
  if (!items.delete(id)) throw new AppError(404, "Not Found");
}
