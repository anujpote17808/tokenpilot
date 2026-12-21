import tseslint from "typescript-eslint";

export function createBaseEslintConfig(ignores = []) {
  return [
    {
      ignores: [
        "dist/**",
        "coverage/**",
        "node_modules/**",
        ...ignores,
      ],
    },
    ...tseslint.configs.recommended,
  ];
}
