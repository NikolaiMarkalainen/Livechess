import { startServer } from "./server.ts";

const port = Number(process.env.PORT ?? 3001);
// only this machine by default, set HOST=0.0.0.0 to accept connections from others
const host = process.env.HOST ?? "127.0.0.1";
await startServer({ port, host });
console.log(`Chess server listening on ${host}:${port}`);
