import { getStatus } from "../services/status.service.js";

export function statusController(_req, res) {
  res.json(getStatus());
}
