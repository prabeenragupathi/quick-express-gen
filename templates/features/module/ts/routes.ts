import express from "express";
import { create, get, list, remove, replace } from "./__MODULE_NAME__.controller.js";

const router = express.Router();
const parseJson = express.json();

router.get("/", list);
router.post("/", parseJson, create);
router.get("/:id", get);
router.put("/:id", parseJson, replace);
router.delete("/:id", remove);

export default router;
