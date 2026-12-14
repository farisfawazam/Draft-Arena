import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  // Declare your Neon services here
  auth: false,
  functions: {
    api: {
      name: "DraftArena API & WebSocket Server",
      source: "functions/api/index.ts",
      env: {
        JWT_SECRET: { value: process.env.JWT_SECRET, required: true },
        CORS_ORIGIN: {
          value: process.env.NEON_CORS_ORIGIN ?? "*",
          required: false,
        },
        GEMINI_API_KEY: {
          value: process.env.GEMINI_API_KEY,
          required: false,
          onUndefined: "skip",
        },
        GEMINI_MODEL: {
          value: process.env.GEMINI_MODEL ?? "gemini-3.1-flash-lite",
          required: false,
        },
        GEMINI_BOT_MODEL: {
          value: process.env.GEMINI_BOT_MODEL ?? "gemini-3.1-flash-lite",
          required: false,
        },
      },
    },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    const base = {
      functions: {
        api: {
          runtime: "nodejs24" as const,
        },
      },
    };
    if (branch.isDefault) {
      return base;
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      return { ttl: "7d", ...base };
    }
    return base;
  },
});
