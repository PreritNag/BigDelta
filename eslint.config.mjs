import { FlatCompat } from "@eslint/eslintrc";
const config = [
  { ignores: [".next/**", "node_modules/**", "data/**", "next-env.d.ts"] },
  ...new FlatCompat({ baseDirectory: process.cwd() }).extends(
    "next/core-web-vitals",
    "next/typescript",
  ),
];
export default config;
