'use client';

import { useEffect, useState } from 'react';
import { productService } from '@/services/productService';
import { getCartLineTarget } from '@/lib/utils';
import type { CartLine } from '@/store/useCartStore';

const resolvedImageCache = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string | undefined>>();

async function fetchHuileImage(productId: string): Promise<string | undefined> {
  const cached = resolvedImageCache.get(productId);
  if (cached) return cached;

  const existing = inFlightRequests.get(productId);
  if (existing) return existing;

  const promise = productService
    .getProductById(productId, 'essence')
    .then((product) => {
      const img = product?.images?.[0];
      if (img) {
        resolvedImageCache.set(productId, img);
      }
      return img;
    })
    .catch(() => undefined)
    .finally(() => {
      inFlightRequests.delete(productId);
    });

  inFlightRequests.set(productId, promise);
  return promise;
}

/**
 * Returns the cart line image URL, falling back to fetching the oil/essence
 * product image when a `produit-fini-essence` line arrives without an image.
 */
export function useCartLineImage(line: CartLine): string | undefined {
  const target = line.type === 'produit-fini-essence' ? getCartLineTarget(line) : null;
  const targetId = target?.kind === 'huile' ? target.productId : undefined;

  const [, setImageVersion] = useState(0);

  useEffect(() => {
    if (line.image || !targetId) return;

    if (resolvedImageCache.has(targetId)) return;

    let cancelled = false;
    fetchHuileImage(targetId).then((img) => {
      if (!cancelled && img) {
        setImageVersion((version) => version + 1);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [line.image, targetId]);

  return line.image || (targetId ? resolvedImageCache.get(targetId) : undefined);
}
