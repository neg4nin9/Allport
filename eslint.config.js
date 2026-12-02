import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: [
      "**/dist/*",
      "**/node_modules/*",
      "**/build/*",
      "client/dist/**/*",
      "server/dist/**/*",
      "client/dist/**",
      "server/dist/**",
      "client/build/**/*",
      "server/build/**/*"
    ],
    rules: {
      "no-unused-vars": "warn",
      "no-console": "off",
      "@typescript-eslint/no-unused-vars": "warn"
    }
  }
);
