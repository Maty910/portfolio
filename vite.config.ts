import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

// https://viteplus.dev/config/
export default defineConfig({
  plugins: lazyPlugins(() => [react(), tailwindcss()]),
  build: {
    rolldownOptions: {
      output: {
        // Drop console/debugger in production (replaces esbuild.drop)
        minify: {
          compress: { dropConsole: true, dropDebugger: true },
        },
        // Manual vendor chunks (replaces object-form manualChunks)
        codeSplitting: {
          groups: [
            {
              name: "react-icons",
              test: /node_modules[\\/]react-icons/,
              priority: 3,
            },
            {
              name: "mui-vendor",
              test: /node_modules[\\/]@mui[\\/](material|icons-material)/,
              priority: 2,
            },
            {
              name: "react-vendor",
              test: /node_modules[\\/](react|react-dom)[\\/]/,
              priority: 1,
            },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 1000,
    // Source maps disabled in production
    sourcemap: false,
    // Inline assets smaller than 4kb
    assetsInlineLimit: 4096,
  },
  server: {
    open: true,
  },
  preview: {
    port: 4173,
  },
  fmt: {
    semi: true,
    trailingComma: "es5",
    singleQuote: false,
    printWidth: 100,
    tabWidth: 2,
    useTabs: false,
    arrowParens: "always",
    endOfLine: "lf",
    bracketSpacing: true,
    ignorePatterns: [
      "dist",
      "build",
      ".vite",
      ".vercel",
      "coverage",
      "pnpm-lock.yaml",
      // TODO(integrator): legacy files not yet formatted with Oxfmt. Run `vp fmt`
      // once all parallel workstreams are merged, then delete these entries.
      // (content/projects.ts and features/version-switch were already unformatted on the
      // integration branch.)
      "src/application/duration.ts",
      "src/versions/classic/components/Home.tsx",
      "src/versions/classic/components/Navbar.tsx",
      "src/versions/classic/components/ProjectCardSkeleton.tsx",
      "src/versions/classic/hooks/useCopyToClipboard.ts",
      "src/versions/classic/hooks/useReveal.tsx",
      "src/versions/classic/hooks/useTilt.tsx",
      "src/versions/classic/hooks/useTypewriter.ts",
      "src/versions/classic/utils/addTilt.tsx",
      "src/types/view-transitions.d.ts",
      "src/content/projects.ts",
      "src/features/version-switch",
    ],
  },
  lint: {
    plugins: ["oxc", "typescript", "react"],
    categories: {
      correctness: "error",
    },
    env: {
      browser: true,
      es2022: true,
    },
    ignorePatterns: ["dist", "build", "node_modules", "coverage", ".vercel", ".vite"],
    rules: {
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "warn",
      "react/only-export-components": ["warn", { allowConstantExport: true }],
      // New rules with no ESLint equivalent in the old setup; kept visible as warnings
      "react/purity": "warn",
      "react/set-state-in-effect": "warn",
      "typescript/no-floating-promises": "warn",
      "typescript/no-redundant-type-constituents": "warn",
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
});
