export default {
  serverExternalPackages: [
    "@libsql/client",
    "libsql",
    "pdfjs-dist",
    "@napi-rs/canvas",
  ],
  devIndicators: false,
  experimental: { cpus: 2 },
};
