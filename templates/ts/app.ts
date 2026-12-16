import express, { type Request, type Response, type Application } from "express";
/* @xpress:middleware-import */
import { requestLogger } from "./utils/requestLogger.js";
import { statusController } from "./controllers/status.controller.js";
import moduleRouter from "./modules/index.js";
import { errorHandler, notFoundHandler } from "./utils/error.js";

const app: Application = express();

app.use(requestLogger);
/* @xpress:middleware */

app.get("/", (req: Request, res: Response) => {
  res.json({ message: "Hello from Express !" });
});

app.get("/health", statusController);
app.use("/api/v1", moduleRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
