// @ts-expect-error -- Node builtin; this repo does not ship @types/node.
import { execSync as nodeExecSync } from "node:child_process";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

type ExecSync = (
  command: string,
  options: { stdio: string[]; timeout: number }
) => { toString(): string };
const execSync = nodeExecSync as ExecSync;

/**
 * Commits on this branch vs main, computed at build time (the 2027 "How I work" section is the
 * case study of its own build). Returns "" when git or `main` is unavailable on the deploy host;
 * the UI then simply omits the number. Never hard-code it.
 */
function countBranchCommits(): string {
  try {
    return execSync("git rev-list --count main..HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000,
    })
      .toString()
      .trim();
  } catch {
    return "";
  }
}

// https://viteplus.dev/config/
export default defineConfig({
  define: {
    __P27_COMMITS__: JSON.stringify(countBranchCommits()),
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
