import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 일본어 독음 사전은 번들에 넣지 않고 파일 그대로 서버에 올린다.
  serverExternalPackages: ["kuroshiro", "kuroshiro-analyzer-kuromoji", "kuromoji"],
  outputFileTracingIncludes: { "/api/translate": ["./node_modules/kuromoji/dict/**"] },
};

export default nextConfig;
