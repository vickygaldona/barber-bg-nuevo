import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname) } },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.tsx"],
    setupFiles: ["tests/setup.ts"],
    // Los tests arrancan sin turnos online; los que los necesitan los activan con vi.stubEnv.
    env: { NEXT_PUBLIC_TURNOS: "off" },
  },
});
