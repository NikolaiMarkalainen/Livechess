import { defineConfig } from "vite";

export default defineConfig({
  server: {
    // the rules are shared with the server and live outside this folder
    // the websocket server in ../chess-server
    proxy: { "/ws": { target: "ws://127.0.0.1:3001", ws: true } },
    fs: { allow: [".", "../shared"] },
  },
});
