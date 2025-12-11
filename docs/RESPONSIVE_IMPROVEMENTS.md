# Responsive Design Improvements

## Overview

Complete responsive design implementation for mobile (320px+), tablets (768px+), and desktop (1024px+) devices.

## Key Changes

### Mobile (< 768px)

- **Bottom Sheet Panel**: Right panel transforms into a swipeable bottom sheet
  - Collapsed state shows 56px peek with tab bar
  - Expands to 65vh when tapped/swiped
  - Smooth drag handle for intuitive interaction
- **Action Buttons**: Repositioned to bottom-left (70px from bottom)
  - Horizontal layout for easy thumb access
  - 44x44px touch targets
  - Reduced gap for compact layout

- **Selection Toolbar**: Optimized for small screens
  - Responsive padding and gaps
  - Icon size reduced to 16px
  - Max-width constraint to prevent overflow
  - 40px buttons on mobile

- **Product Grid**: 2-column layout maintained
  - Optimized spacing (12px gap)
  - Improved card padding
  - Better text sizing (13px/11px)

- **Material Picker**: Bottom sheet style
  - Slides up from bottom
  - 85vh max height
  - Responsive grid (100px min columns)

### Tablet (768px - 1023px)

- **Side Panel**: Fixed right sidebar (340px width)
  - No drag handle (always visible)
  - Vertical scrolling
- **Action Buttons**: Left sidebar with vertical layout
  - Centered vertically
  - White background with border
  - 44x44px buttons

### Desktop (1024px+)

- **Expanded Panel**: 400px width (440px on 1440px+)
- **Larger Touch Targets**: 44px buttons
- **Optimized Spacing**: Increased gaps and padding

## Responsive Features

### Touch Optimizations

- Minimum 44x44px touch targets
- Smooth scrolling with momentum
- Tap highlight removal
- Prevent text selection during drag

### Accessibility

- High contrast mode support
- Reduced motion support
- Proper ARIA labels maintained
- Keyboard shortcuts preserved

### Performance

- Hardware-accelerated transforms
- Optimized scroll performance
- Efficient CSS transitions
- Touch action optimization

### Cross-Device

- Safe area insets for notched devices
- iOS 100vh fix
- Landscape orientation handling
- Very small screen support (360px)

## Breakpoints

- Mobile: 320px - 767px
- Tablet: 768px - 1023px
- Desktop: 1024px+
- Large Desktop: 1440px+

## Testing Recommendations

1. Test on iPhone SE (375px)
2. Test on standard phones (390px - 430px)
3. Test on tablets (768px - 1024px)
4. Test landscape orientations
5. Verify touch interactions
6. Check safe area insets on notched devices
