import { createApp } from "./app.js";

export function startServer(port = Number(process.env.PORT) || 3000) {
  const app = createApp();

  return app.listen(port, () => {
    console.log(`Backend listening on port ${port}`);
  });
}
