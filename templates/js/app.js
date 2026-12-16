import express from "express";
/* @xpress:middleware-import */
import { requestLogger } from "./utils/requestLogger.js";
import { statusController } from "./controllers/status.controller.js";
import moduleRouter from "./modules/index.js";
import { errorHandler, notFoundHandler } from "./utils/error.js";

const app = express();

app.use(requestLogger);
/* @xpress:middleware */

app.get("/", (req, res) => {
  res.json({ message: "Hello from Express!" });
});

app.get("/health", statusController);
app.use("/api/v1", moduleRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
