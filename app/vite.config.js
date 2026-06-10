import devServer from "@hono/vite-dev-server";
import path from "path";
const __dirname = import.meta.dirname;
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { inspectAttr } from 'kimi-plugin-inspect-react';
import { Server as SocketIOServer } from "socket.io";
import { setupSocketHandlers } from "./api/socket/server";
function socketIOPlugin() {
    return {
        name: 'socket-io',
        configureServer(server) {
            const io = new SocketIOServer(server.httpServer, {
                cors: { origin: "*", methods: ["GET", "POST"] },
            });
            setupSocketHandlers(io);
            console.log('[Vite] Socket.io attached to dev server');
        },
    };
}
// https://vite.dev/config/
export default defineConfig({
    plugins: [
        devServer({ entry: "api/boot.ts", exclude: [/^\/(?!api\/).*$/] }),
        inspectAttr(), react(), socketIOPlugin()
    ],
    server: {
        port: 3000,
    },
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
            "@contracts": path.resolve(__dirname, "./contracts"),
            "@db": path.resolve(__dirname, "./db"),
            "db": path.resolve(__dirname, "./db"),
        },
    },
    envDir: path.resolve(__dirname),
    build: {
        outDir: path.resolve(__dirname, "dist/public"),
        emptyOutDir: true,
    },
});
