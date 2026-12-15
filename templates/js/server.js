import { createServer } from "node:http";
import { PORT } from "./config/env.js";
import app from "./app.js";
import { installShutdownHandlers } from "./utils/shutdown.js";

const server = createServer(app);
// Pass a cleanup callback to close databases or other resources after requests drain.
installShutdownHandlers(server);

server.listen(PORT, () => {
  const address = server.address();
  if (address && typeof address === "object") {
    console.log(`🚀 Server running at http://localhost:${address.port}`);
  }
});
