import { getStatus } from "./status.service.js";

export function statusController(_req, res) {
  res.json(getStatus());
}
