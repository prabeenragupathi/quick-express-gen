import dotenv from "dotenv";

dotenv.config();

const rawPort = process.env.PORT ?? "3000";
const port = Number(rawPort);
if (rawPort === "" || /[^0-9]/.test(rawPort) || port > 65535) {
  throw new Error("PORT must be a decimal integer between 0 and 65535.");
}

const nodeEnv = process.env.NODE_ENV ?? "development";
if (nodeEnv !== "development" && nodeEnv !== "test" && nodeEnv !== "production") {
  throw new Error("NODE_ENV must be development, test, or production.");
}

export const PORT = port;
export const NODE_ENV = nodeEnv;
