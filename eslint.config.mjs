import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["dist/**", "node_modules/**", ".claude/**", ".specify/**", "specs/**"],
  },
  ...tseslint.configs.recommended,
);