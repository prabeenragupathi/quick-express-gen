import express, { type Request, type Response, type Application } from "express";
import cors from "cors";
import { errorHandler } from "./utils/error.js";

const app: Application = express();

app.use(cors());
app.use(express.json());

app.get("/", (req: Request, res: Response) => {
  res.json({ message: "Hello from Express !" });
});

//! error handler middleware
app.use(errorHandler);

export default app;
