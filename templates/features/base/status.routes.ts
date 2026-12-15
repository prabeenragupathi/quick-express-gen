import { Router } from "express";
import { statusController } from "../controllers/status.controller.js";

const statusRouter = Router();
statusRouter.get("/status", statusController);

export default statusRouter;
