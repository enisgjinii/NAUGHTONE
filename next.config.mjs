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
      'node_modules/@babylonjs/**',
      'node_modules/jspdf/**',
      'node_modules/recharts/**',
      'node_modules/sonner/**',
    ],
    '*': [
      'public/models-compressed/**',
      'public/Models [ UK ]/**',
      'public/Models%20[ UK ]/**',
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
