module.exports = {
  ci: {
    collect: {
      // Serves the already built dist/ (SPA fallback included, so /v/2026 resolves).
      startServerCommand: "pnpm preview --port 4173 --strictPort",
      startServerReadyPattern: "localhost:4173",
      startServerReadyTimeout: 30000,
      url: ["http://localhost:4173/", "http://localhost:4173/v/2026"],
      numberOfRuns: 3,
      settings: {
        preset: "desktop",
      },
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { minScore: 0.9 }],
        "categories:accessibility": ["error", { minScore: 0.9 }],
        "categories:best-practices": ["error", { minScore: 0.9 }],
        "categories:seo": ["error", { minScore: 0.9 }],
        "categories:pwa": ["warn", { minScore: 0.8 }],
      },
    },
    upload: {
      target: "temporary-public-storage",
    },
  },
};
