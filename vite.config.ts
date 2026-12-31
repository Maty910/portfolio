// @ts-expect-error -- Node builtin; this repo does not ship @types/node.
import { execSync as nodeExecSync } from "node:child_process";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";
import { COMMIT_COUNT_COMMAND } from "./src/versions/modern/lib/buildInfo";

type ExecSync = (
  command: string,
  options: { stdio: string[]; timeout: number }
) => { toString(): string };
const execSync = nodeExecSync as ExecSync;

/**
 * Commits of the 2027 rebuild (since the fixed base commit), computed at build time (the 2027
 * "How I work" section is the case study of its own build). Never hard-code the number.
 * Returns "" when git is unavailable or the base commit is missing (typical shallow deploy clone:
 * `rev-list` fails with "bad revision"); the UI then simply omits the number. A shallow clone that
 * still contains the base counts correctly, so shallowness itself is not a reason to omit.
 */
function countRebuildCommits(): string {
  const run = (command: string): string =>
    execSync(command, { stdio: ["ignore", "pipe", "ignore"], timeout: 5000 })
      .toString()
      .trim();
  try {
    return run(COMMIT_COUNT_COMMAND);
  } catch {
    return "";
  }
}

// https://viteplus.dev/config/
export default defineConfig({
  define: {
    __P27_COMMITS__: JSON.stringify(countRebuildCommits()),
  },
  plugins: lazyPlugins(() => [react(), tailwindcss()]),
  build: {
    rolldownOptions: {
      output: {
        // Drop console/debugger in production (replaces esbuild.drop)
        minify: {
          compress: { dropConsole: true, dropDebugger: true },
        },
        // Only React is split manually. MUI/emotion/react-icons are deliberately NOT forced
        // into named groups: they must stay in the lazy classic chunk, off the 2027 entry path.
        codeSplitting: {
          groups: [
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
    ignorePatterns: ["dist", "build", ".vite", ".vercel", "coverage", "pnpm-lock.yaml"],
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
