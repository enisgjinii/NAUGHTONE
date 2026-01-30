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
    '*': [
      'public/models-compressed/**',
      'public/Models [ UK ]/**',
      'public/Models%20[ UK ]/**',
    ],
  },
  experimental: {
    optimizePackageImports: ['@radix-ui/react-icons', 'lucide-react'],
  },
}

export default nextConfig
