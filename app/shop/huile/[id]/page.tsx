import { Metadata } from 'next';
import { productService } from '@/services/productService';
import { resolveImageUrl } from '@/lib/utils';
import HuileClientRedirect from './HuileClientRedirect';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  try {
    const { id } = await params;
    const product = await productService.getProductById(id, 'essence');

    if (!product || product.category !== 'huile') {
      return {
        title: 'Huile de Parfum | Accessoires Exclusifs',
        description: "Découvrez notre collection d'huiles de parfum 100% pures.",
        openGraph: {
          title: 'Huile de Parfum',
          description: "Découvrez notre collection d'huiles de parfum 100% pures.",
          url: `https://accessoiresexclusifs.com/shop/huile/${encodeURIComponent(id)}`,
          type: 'website',
        },
        twitter: {
          card: 'summary_large_image',
          title: 'Huile de Parfum',
          description: "Découvrez notre collection d'huiles de parfum 100% pures.",
        },
      };
    }

    const rawImage = product.image_principale || (product.images && product.images[0]) || '';
    const mainImage = rawImage ? resolveImageUrl(rawImage) : undefined;

    const productUrl = `https://accessoiresexclusifs.com/shop/huile/${encodeURIComponent(product.slug || product.id)}`;

    return {
      title: { default: product.name, template: '%s | Accessoires Exclusifs' },
      description: product.description || `Huile essentielle ${product.name}`,
      openGraph: {
        title: product.name,
        description: product.description || `Découvrez l'huile ${product.name}`,
        url: productUrl,
        ...(mainImage ? { images: [{ url: mainImage, width: 800, height: 800, alt: product.name }] } : {}),
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: product.name,
        description: product.description || `Découvrez l'huile ${product.name}`,
        ...(mainImage ? { images: [mainImage] } : {}),
      },
    };
  } catch {
    return {
      title: 'Huile de Parfum | Accessoires Exclusifs',
      openGraph: {
        title: 'Huile de Parfum',
        description: "Découvrez notre collection d'huiles de parfum 100% pures.",
      },
      twitter: {
        card: 'summary_large_image',
      },
    };
  }
}

/**
 * When a user opens a shared /shop/huile/[id] link, redirect them to the
 * perfumes shop with the huile tab active and the modal pre-opened via ?huile=.
 */
export default async function HuileDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <HuileClientRedirect id={id} />;
}
