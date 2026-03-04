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
  async redirects() {
    return [
      {
        source: '/product1',
        destination: '/quiver',
        permanent: true,
      },
      {
        source: '/product2',
        destination: '/quill',
        permanent: true,
      },
    ]
  },
}

export default nextConfig
