'use client';

import { useEffect, useState } from 'react';
import { productService } from '@/services/productService';
import { getCartLineTarget } from '@/lib/utils';
import type { CartLine } from '@/store/useCartStore';

const inFlightRequests = new Map<string, Promise<string | undefined>>();

async function fetchHuileImage(productId: string): Promise<string | undefined> {
  const existing = inFlightRequests.get(productId);
  if (existing) return existing;

  const promise = productService
    .getProductById(productId, 'essence')
    .then((product) => product?.image_principale || product?.images?.[0])
    .catch(() => undefined)
    .finally(() => {
      inFlightRequests.delete(productId);
    });

  inFlightRequests.set(productId, promise);
  return promise;
}

/**
 * Returns the cart line image URL, fetching the backend oil/essence image when
 * a `produit-fini-essence` line arrives without one.
 */
export function useCartLineImage(line: CartLine): string | undefined {
  const target = line.type === 'produit-fini-essence' ? getCartLineTarget(line) : null;
  const targetId = target?.kind === 'huile' ? target.productId : undefined;
  const [backendImage, setBackendImage] = useState<{ productId: string; image?: string }>();

  useEffect(() => {
    if (!targetId) return;

    let cancelled = false;
    fetchHuileImage(targetId).then((img) => {
      if (!cancelled) {
        setBackendImage({ productId: targetId, image: img });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [targetId]);

  return (targetId && backendImage && backendImage.productId === targetId ? backendImage.image : undefined) || line.image;
}
