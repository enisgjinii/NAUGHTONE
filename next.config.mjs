/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: false,
    tsconfigPath: './tsconfig.json',
  },
  images: {
    unoptimized: true,
  },

  productionBrowserSourceMaps: false,
  outputFileTracingExcludes: {
    '/**': [
      'public/Models [ UK ]/**',
      'public/MG Design UK Materials Jan 28 2026/**',
      'public/models-compressed/**',
      'public/textures/**',
      'public/thumbnails/**',
      'reports/**',
    ],
  },
  experimental: {
    optimizePackageImports: ['@radix-ui/react-icons', 'lucide-react'],
  },
}

export default nextConfig
