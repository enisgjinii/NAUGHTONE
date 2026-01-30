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
      'node_modules/next/**',
      'node_modules/react/**',
      'node_modules/react-dom/**',
    ],
    '*': [
      'public/Models [ UK ]',
      'public/MG Design UK Materials Jan 28 2026',
      'public/models-compressed',
      'public/textures',
      'public/thumbnails',
      'reports',
    ],
  },
  experimental: {
    optimizePackageImports: ['@radix-ui/react-icons', 'lucide-react'],
  },
}

export default nextConfig
