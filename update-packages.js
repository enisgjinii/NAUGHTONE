const { execSync } = require('child_process');

// List of packages to update
const packages = [
  '@hookform/resolvers',
  '@radix-ui/react-accordion',
  '@radix-ui/react-alert-dialog',
  '@radix-ui/react-aspect-ratio',
  '@radix-ui/react-avatar',
  '@radix-ui/react-checkbox',
  '@radix-ui/react-collapsible',
  '@radix-ui/react-context-menu',
  '@radix-ui/react-dialog',
  '@radix-ui/react-dropdown-menu',
  '@radix-ui/react-hover-card',
  '@radix-ui/react-label',
  '@radix-ui/react-menubar',
  '@radix-ui/react-navigation-menu',
  '@radix-ui/react-popover',
  '@radix-ui/react-progress',
  '@radix-ui/react-radio-group',
  '@radix-ui/react-scroll-area',
  '@radix-ui/react-select',
  '@radix-ui/react-separator',
  '@radix-ui/react-slider',
  '@radix-ui/react-slot',
  '@radix-ui/react-switch',
  '@radix-ui/react-tabs',
  '@radix-ui/react-toast',
  '@radix-ui/react-toggle',
  '@radix-ui/react-toggle-group',
  '@radix-ui/react-tooltip',
  'cmdk',
  'embla-carousel-react',
  'input-otp',
  'lucide-react',
  'next',
  'react-day-picker',
  'react-resizable-panels',
  'recharts',
  'sonner',
  'tailwind-merge',
  'zod',
  '@types/node',
  'tw-animate-css'
];

console.log('Updating packages to their latest versions...');

// Update packages
packages.forEach(pkg => {
  try {
    console.log(`Updating ${pkg}...`);
    execSync(`pnpm add ${pkg}@latest`, { stdio: 'inherit' });
  } catch (error) {
    console.error(`Failed to update ${pkg}:`, error.message);
  }
});

console.log('Package update completed!');
