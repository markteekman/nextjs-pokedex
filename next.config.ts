import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Footprints, 70px list rows, 88px cards and 160–224px detail artwork.
    // The original PokéAPI illustrations are 475px square.
    imageSizes: [32, 64, 70, 88, 140, 160, 176, 210, 224, 264, 320, 384, 448],
    deviceSizes: [475],
    minimumCacheTTL: 7 * 24 * 60 * 60,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "raw.githubusercontent.com",
        pathname: "/PokeAPI/sprites/master/sprites/**",
        search: "",
      },
    ],
  },
};

export default nextConfig;
