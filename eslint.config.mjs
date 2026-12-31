import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Règles d'interface (design-system/REGLES_UI.md §3) : une seule confirmation, `useConfirm`, jamais la fenêtre du navigateur.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-alert": "error",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Film produit Remotion : projet autonome (video/package.json), hors build Next.
    "video/**",
  ]),
]);

export default eslintConfig;
