import dotenv from "dotenv";

dotenv.config();

const port = Number(process.env.PORT?.trim() || 3000);

export const PORT: number = Number.isInteger(port) && port >= 0 && port <= 65535 ? port : 3000;
export const { NODE_ENV } = process.env;
