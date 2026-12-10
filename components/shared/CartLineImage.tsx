'use client';

import type { ReactNode } from 'react';
import AppImage from '@/components/ui/AppImage';
import { useCartLineImage } from '@/hooks/useCartLineImage';
import type { CartLine } from '@/store/useCartStore';

interface CartLineImageProps {
  line: CartLine;
  alt: string;
  className: string;
  fallback: ReactNode;
  width?: number;
  height?: number;
  fill?: boolean;
}

export function CartLineImage({
  line,
  alt,
  className,
  fallback,
  width,
  height,
  fill,
}: CartLineImageProps) {
  const image = useCartLineImage(line);

  return image ? (
    <AppImage
      src={image}
      alt={alt}
      className={className}
      width={width}
      height={height}
      fill={fill}
    />
  ) : (
    fallback
  );
}
