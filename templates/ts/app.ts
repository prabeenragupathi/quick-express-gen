import express, { type Request, type Response, type Application } from "express";
/* @xpress:middleware-import */
import { statusController } from "./controllers/status.controller.js";
import statusRouter from "./routes/status.routes.js";
import { errorHandler, notFoundHandler } from "./utils/error.js";

const app: Application = express();

/* @xpress:middleware */

app.get("/", (req: Request, res: Response) => {
  res.json({ message: "Hello from Express !" });
});

app.get("/health", statusController);
app.use("/api/v1", statusRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
