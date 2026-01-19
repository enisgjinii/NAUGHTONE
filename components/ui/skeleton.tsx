'use client'

import React from 'react'
import { Box } from '@radix-ui/themes'

// Skeleton shimmer animation styles (inline CSS)
const shimmerAnimation = `
@keyframes skeleton-shimmer {
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
}
`

interface SkeletonProps {
  width?: string | number
  height?: string | number
  borderRadius?: string | number
  className?: string
  style?: React.CSSProperties
}

// Base Skeleton component with shimmer effect
export function Skeleton({
  width = '100%',
  height = '20px',
  borderRadius = '6px',
  className,
  style,
}: SkeletonProps) {
  return (
    <>
      <style>{shimmerAnimation}</style>
      <Box
        className={className}
        style={{
          width: typeof width === 'number' ? `${width}px` : width,
          height: typeof height === 'number' ? `${height}px` : height,
          borderRadius: typeof borderRadius === 'number' ? `${borderRadius}px` : borderRadius,
          background: 'linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)',
          backgroundSize: '200% 100%',
          animation: 'skeleton-shimmer 1.5s ease-in-out infinite',
          ...style,
        }}
      />
    </>
  )
}

// Product Card Skeleton
export function ProductCardSkeleton() {
  return (
    <Box
      style={{
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '8px',
        border: '2px solid #e5e5e5',
        overflow: 'hidden',
        backgroundColor: '#f8f8f8',
      }}
    >
      {/* Image skeleton */}
      <Skeleton width="100%" height="140px" borderRadius="0" style={{ aspectRatio: '1' }} />
      {/* Content skeleton */}
      <Box p="2" style={{ backgroundColor: 'white' }}>
        <Skeleton width="80%" height="16px" style={{ marginBottom: '6px' }} />
        <Skeleton width="60%" height="12px" />
      </Box>
    </Box>
  )
}

// Product Grid Skeleton (shows multiple product card skeletons)
export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <Box className="product-grid">
      {Array.from({ length: count }).map((_, index) => (
        <ProductCardSkeleton key={index} />
      ))}
    </Box>
  )
}

// Viewer Skeleton (for 3D viewer loading state)
export function ViewerSkeleton() {
  return (
    <Box
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fafafa',
        gap: '16px',
      }}
    >
      {/* Circular loader placeholder */}
      <Skeleton width={120} height={120} borderRadius="50%" />
      {/* Loading text placeholder */}
      <Skeleton width={150} height={20} />
    </Box>
  )
}

// Fabric Selector Skeleton
export function FabricSelectorSkeleton({ count = 8 }: { count?: number }) {
  return (
    <Box
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '8px',
        padding: '8px',
      }}
    >
      {Array.from({ length: count }).map((_, index) => (
        <Skeleton key={index} width="100%" height="50px" borderRadius="8px" />
      ))}
    </Box>
  )
}

// Text Line Skeleton
export function TextLineSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <Box style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} width={index === lines - 1 ? '60%' : '100%'} height="14px" />
      ))}
    </Box>
  )
}

// Modal Content Skeleton
export function ModalContentSkeleton() {
  return (
    <Box style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px' }}>
      <Skeleton width="40%" height="24px" /> {/* Title */}
      <TextLineSkeleton lines={4} />
      <Box style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
        <Skeleton width="100px" height="36px" borderRadius="6px" />
        <Skeleton width="100px" height="36px" borderRadius="6px" />
      </Box>
    </Box>
  )
}

// Button Skeleton
export function ButtonSkeleton({ width = 100, height = 36 }: { width?: number; height?: number }) {
  return <Skeleton width={width} height={height} borderRadius="6px" />
}

// QR Code Skeleton
export function QRCodeSkeleton() {
  return (
    <Box
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '12px',
      }}
    >
      <Skeleton width={200} height={200} borderRadius="12px" />
      <Skeleton width={150} height="14px" />
    </Box>
  )
}

// Material Grid Skeleton (for material picker loading)
export function MaterialGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <Box
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '12px',
      }}
    >
      {Array.from({ length: count }).map((_, index) => (
        <Box
          key={index}
          style={{
            borderRadius: '8px',
            overflow: 'hidden',
            border: '2px solid #e5e5e5',
          }}
        >
          <Skeleton width="100%" height="80px" borderRadius="0" style={{ aspectRatio: '1' }} />
          <Box style={{ padding: '4px', background: '#f5f5f5' }}>
            <Skeleton width="70%" height="12px" style={{ margin: '0 auto' }} />
          </Box>
        </Box>
      ))}
    </Box>
  )
}

// App-level Skeleton (full layout placeholder)
export function AppSkeleton() {
  return (
    <Box
      style={{
        width: '100vw',
        height: '100vh',
        backgroundColor: '#f7f7f7',
        padding: '20px',
        boxSizing: 'border-box',
        display: 'flex',
        gap: '16px',
      }}
    >
      {/* Logo placeholder */}
      <Box
        style={{
          position: 'fixed',
          top: '20px',
          left: '20px',
          zIndex: 2,
        }}
      >
        <Skeleton width={160} height={36} borderRadius="6px" />
      </Box>

      {/* Left sidebar */}
      <Box
        style={{
          width: '64px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          paddingTop: '80px',
        }}
      >
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} width={44} height={44} borderRadius="10px" />
        ))}
      </Box>

      {/* Main viewer */}
      <Box style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Skeleton width="100%" height="100%" borderRadius="16px" />
      </Box>

      {/* Right panel */}
      <Box
        style={{
          width: '360px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >
        <Skeleton width="70%" height={28} borderRadius="8px" />
        <TextLineSkeleton lines={3} />
        <Skeleton width="100%" height={140} borderRadius="12px" />
        <Skeleton width="60%" height={20} borderRadius="8px" />
        <TextLineSkeleton lines={4} />
        <Skeleton width="100%" height={220} borderRadius="12px" />
      </Box>
    </Box>
  )
}

export default Skeleton
