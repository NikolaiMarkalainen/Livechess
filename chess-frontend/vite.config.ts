import { defineConfig } from "vite";

export default defineConfig({
  server: {
    // the rules are shared with the server and live outside this folder
    fs: { allow: [".", "../shared"] },
  },
});
