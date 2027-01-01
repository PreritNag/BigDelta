export default {
  poweredByHeader: false,
  serverExternalPackages: [
    "@libsql/client",
    "libsql",
    "pdfjs-dist",
    "@napi-rs/canvas",
  ],
  devIndicators: false,
  outputFileTracingIncludes: {
    "/api/*": [
      "./migrations/*.sql",
      "./fixtures/*.pdf",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/standard_fonts/**/*",
      "./node_modules/pdfjs-dist/cmaps/**/*",
      "./node_modules/pdfjs-dist/wasm/**/*",
    ],
    "/report": ["./migrations/*.sql"],
  },
  experimental: { cpus: 2 },
};
