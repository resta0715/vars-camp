/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react"],
    // 動的ページを遷移のたびに取り直すと、クリックのたびにサーバー往復になる。
    staleTimes: {
      dynamic: 30,
      static: 300,
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
      },
      {
        protocol: "https",
        hostname: "profile.line-scdn.net",
      },
      {
        protocol: "https",
        hostname: "sprofile.line-scdn.net",
      },
    ],
  },
  webpack: (config) => {
    // Zoom Meeting SDK が参照する未公開/任意モジュールを空モジュールに解決
    config.resolve.fallback = {
      ...config.resolve.fallback,
      "@zoom/download-manager": false,
    };
    return config;
  },
  async headers() {
    // Zoom Web SDK の画面共有・スピーカー表示は SharedArrayBuffer が必要。
    // credentialless なら YouTube やフォントなど第三者リソースも読み込める。
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), display-capture=(self)",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
