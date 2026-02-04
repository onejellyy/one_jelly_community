import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cloudflare Pages 호환 설정
  experimental: {
    // Edge 런타임 사용
  },
  // 이미지 최적화 비활성화 (Cloudflare Pages에서는 별도 설정 필요)
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
