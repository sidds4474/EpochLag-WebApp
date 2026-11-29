import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const API_UPSTREAM =
  process.env.NEXT_PUBLIC_API_UPSTREAM ||
  process.env.NEXT_PUBLIC_API_URL ||
  "https://dev.epochlag.com";

/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: false,
  outputFileTracingRoot: __dirname,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${API_UPSTREAM}/api/:path*`,
      },
    ];
  },
  // Universal / App Link verification files. Apple is strict about
  // Content-Type — the file at /.well-known/apple-app-site-association
  // MUST be application/json or iOS refuses to claim the domain and
  // taps fall back to the browser. Same for Android's assetlinks.json.
  async headers() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
      {
        source: "/.well-known/assetlinks.json",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
    ];
  },
};

export default nextConfig;
