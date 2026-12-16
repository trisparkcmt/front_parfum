'use client';

/**
 * @file components/ui/ProductCard.tsx
 * @description Editorial product card — matches favorites page design.
 *
 * Layout:
 * - Full-bleed 4:5 image with hover-zoom & secondary image crossfade
 * - Small gold category/volume label above name
 * - Serif product name with hover gold transition
 * - Price line with optional strikethrough for reductions
 * - Full-width solid gold "Add to Cart" button (or "Notify me" if sold out)
 * - Favorite heart + Share icons overlaid top-right on the image
 *
 * Sizing is responsive across breakpoints so cards stay legible when
 * more columns are packed into a row on larger screens.
 *
 * NOTE: the Share/Favorite buttons are siblings of the <Link>, not
 * descendants of it. A <button> nested inside an <a> is invalid HTML and
 * iOS Safari in particular can fail to register taps on the inner button
 * (the outer anchor swallows the tap). Keeping them as separately
 * positioned overlays avoids that class of bug entirely.
 */

import Link from 'next/link';
import AppImage from '@/components/ui/AppImage';
import { LazyProductVideo } from '@/components/ui/LazyProductVideo';
import { Heart, ShoppingBag, Share2, ImageOff } from 'lucide-react';
import { cn, formatPrice, sharePage, resolveImageUrl, isProductSoldOut } from '@/lib/utils';
import type { Product } from '@/types';
import { useTranslation } from 'react-i18next';
import { useState, type MouseEvent, type ReactNode } from 'react';
import { useToastStore } from '@/store/useToastStore';
import { getLocalizedToast } from '@/lib/toastMessages';

interface ProductCardProps {
  product: Product;
  onAddToCart?: (product: Product) => void;
  onToggleFavorite?: (product: Product) => void;
  isFavorite?: boolean;
  className?: string;
  /** If true, renders a "Notify me" button instead of "Add to Cart" */
  soldOut?: boolean;
  showVideo?: boolean;
  categoryLabelOverride?: string;
  customActions?: ReactNode;
  disableNavigation?: boolean;
  /**
   * When provided, clicking the card image or product name calls this callback
   * instead of navigating to the product URL. Used by the shop catalog to open
   * the full-screen product detail modal without unmounting the catalog.
   */
  onCardClick?: (product: Product) => void;
}

export function ProductCard({
  product,
  onAddToCart,
  onToggleFavorite,
  isFavorite,
  className,
  soldOut = false,
  showVideo = false,
  categoryLabelOverride,
  customActions,
  disableNavigation = false,
  onCardClick,
}: ProductCardProps) {
  const { t, i18n } = useTranslation();
  const { addToast } = useToastStore();
  const [isHovered, setIsHovered] = useState(false);

  const isEn = i18n.language?.startsWith('en');
  const isSoldOut = isProductSoldOut(product, soldOut);
  const inspiredBy = product.inspire_de?.trim();

  const perfumeText = t('perfume_label', { defaultValue: isEn ? 'Perfume' : 'Parfum' });
  const oilText = t('pure_oils', { defaultValue: isEn ? 'Oil' : 'Huile' });
  const accessoryText = t('accessory_label', { defaultValue: isEn ? 'Accessory' : 'Accessoire' });
  const diffuserText = t('diffuser_label', { defaultValue: isEn ? 'Diffuser' : 'Diffuseur' });

  const isDiffuseur =
    product.category === 'accessory' &&
    !!(
      product.type_technologie ||
      product.capacite_reservoir_ml !== undefined ||
      product.est_connecte !== undefined ||
      product.a_jeux_de_lumiere !== undefined ||
      (product.name || '').toLowerCase().includes('diffuseur') ||
      (product.description || '').toLowerCase().includes('diffuseur')
    );

  const isEssenceProduct =
    product.category === 'huile' ||
    product.category === 'produit-fini-essence' ||
    product.essence_id !== undefined ||
    product.produits_finis !== undefined ||
    product.prix_par_ml !== undefined;
  const productImage = product.image_principale || (product.images && product.images[0]) || '';
  const mainImage = productImage;
  const secondImage = product.image_supp_1 || (product.images && product.images[1]) || '';
  const mainImageSrc = productImage ? resolveImageUrl(productImage) : '';
  const productVideoSrc =
    showVideo && product.category === 'accessory' && product.video
      ? resolveImageUrl(product.video)
      : '';

  const productUrl = isDiffuseur
    ? `/shop/diffuseurs?product=${encodeURIComponent(product.slug || product.id)}&type=diffuseur`
    : isEssenceProduct
    ? `/shop/huile/${product.slug || product.id}`
    : product.category === 'accessory'
    ? `/shop/accessories?product=${encodeURIComponent(product.slug || product.id)}&type=accessory`
    : `/shop/product/${product.slug || product.id}?type=perfume`;

  const shareUrl = isEssenceProduct || product.category === 'accessory'
    ? productUrl
    : `/shop/perfumes?product=${encodeURIComponent(product.slug || product.id)}&type=perfume`;

  // Derive category label
  const categoryLabel = categoryLabelOverride ?? (isDiffuseur
    ? (product.type_technologie === 'ultrasons' ? (isEn ? 'Ultrasonic' : 'Ultrasons')
      : product.type_technologie === 'nebulisation' ? (isEn ? 'Nebulization' : 'Nébulisation')
      : product.type_technologie === 'chaleur' ? (isEn ? 'Gentle Heat' : 'Chaleur douce')
      : product.type_technologie === 'connecte' ? (isEn ? 'Connected' : 'Connecté')
      : diffuserText)
    : isEssenceProduct
    ? `${oilText}${product.volume ? ` • ${product.volume}` : ''}`
    : product.category === 'accessory'
    ? accessoryText
    : `${perfumeText}${product.volume ? ` • ${product.volume}` : ''}`);

  const handleShare = async (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const result = await sharePage(
      shareUrl,
      product.name,
      `Découvrez ${product.name} sur Accessories Exclusif`
    );
    if (result === 'shared' || result === 'copied') {
      try {
        const { trackShare } = await import('@/lib/gtag');
        trackShare({
          id: product.id,
          name: product.name,
          category: categoryLabel,
          method: result === 'shared' ? 'Web Share API' : 'Clipboard',
        });
      } catch (err) {
        console.warn('[ProductCard] Failed to track share event:', err);
      }
    }
    if (result === 'shared') addToast(getLocalizedToast('Link shared', 'Lien partagé'), 'success');
    else if (result === 'copied') addToast(getLocalizedToast('Link copied to clipboard', 'Lien copié dans le presse-papiers'), 'success');
    else addToast(getLocalizedToast("Sharing isn't available on this browser", "Le partage n'est pas disponible sur ce navigateur"), 'error');
  };

  const handleToggleFavorite = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleFavorite?.(product);
  };

  const handleProductLinkClick = (e?: MouseEvent<HTMLAnchorElement>) => {
    if (onCardClick) {
      e?.preventDefault();
      onCardClick(product);
      return;
    }
    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('from_product_detail', 'true');
        sessionStorage.setItem('perfumes_catalog_scroll', String(window.scrollY));
        sessionStorage.setItem('last_shop_catalog_url', window.location.pathname + window.location.search);
      } catch {}
    }
  };

  const hasReduction = !!(product.originalPrice && product.taux_reduction && parseFloat(product.taux_reduction) > 0);
  const showPriceFrom =
    isEssenceProduct &&
    (product.produits_finis?.length
      ? true
      : product.category === 'huile' && product.taille_ml === undefined);

  return (
    <div className={cn('group relative flex h-full flex-col', className)}>

      {/* ─── Image Block ─────────────────────────────────────── */}
      <div
        className="relative aspect-[4/5] overflow-hidden bg-white/[0.03]"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        <Link 
          href={productUrl} 
          onClick={(e) => {
            if (disableNavigation) {
              e.preventDefault();
              return;
            }
            handleProductLinkClick(e);
          }}
          aria-disabled={disableNavigation}
          className={`absolute inset-0 z-0 block ${disableNavigation ? 'cursor-default' : 'cursor-pointer'}`}
          tabIndex={-1} 
          aria-hidden="true"
        >
          {/* Sold out badge */}
          {isSoldOut ? (
            <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 z-20 bg-black/85 text-white border border-white/20 text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 uppercase tracking-wider backdrop-blur-sm shadow-sm">
              {isEn ? 'Sold Out' : 'Épuisé'}
            </div>
          ) : hasReduction ? (
            <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 z-20 bg-red-600 text-white text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 uppercase tracking-wider">
              -{parseFloat(product.taux_reduction!)}%
            </div>
          ) : product.is_new ? (
            <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 z-20 bg-gold/90 text-black text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 uppercase tracking-wider">
              Nouveau
            </div>
          ) : null}

          {/* Product video loads when its card scrolls into view */}
          {productVideoSrc ? (
            <LazyProductVideo
              src={productVideoSrc}
              poster={mainImageSrc || undefined}
              alt={product.name}
              className={cn(
                'h-full w-full object-cover',
                isSoldOut && 'blur-[3px] grayscale-[30%] opacity-85'
              )}
            />
          ) : mainImage ? (
            <AppImage
              src={mainImageSrc}
              alt={product.name}
              fill
              className={cn(
                'object-cover transition-all duration-500 ease-out',
                isSoldOut && 'blur-[3px] grayscale-[30%] opacity-85',
                isHovered && secondImage ? 'opacity-0 scale-[1.04]' : 'opacity-100 scale-100 group-hover:scale-[1.04]'
              )}
              priority={false}
              loading="lazy"
              sizes="(max-width: 480px) 46vw, (max-width: 768px) 31vw, (max-width: 1024px) 23vw, 210px"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center select-none bg-foreground/[0.02]">
              <ImageOff className="w-6 h-6 sm:w-7 sm:h-7 text-foreground/20 mb-2" strokeWidth={1.5} />
              <span className="text-[10px] sm:text-[11px] text-foreground/40 font-light tracking-wide max-w-[140px] leading-snug">
                {isEn ? 'No image available for this product' : 'Aucune image disponible pour ce produit'}
              </span>
            </div>
          )}

          {/* Secondary image crossfade */}
          {!productVideoSrc && mainImage && secondImage && (
            <AppImage
              src={resolveImageUrl(secondImage)}
              alt={`${product.name} - vue 2`}
              fill
              className={cn(
                'object-cover transition-all duration-500 ease-out absolute inset-0',
                isSoldOut && 'blur-[3px] grayscale-[30%] opacity-85',
                isHovered ? 'opacity-100 scale-[1.04]' : 'opacity-0 scale-100'
              )}
              priority={false}
              loading="lazy"
              sizes="(max-width: 480px) 46vw, (max-width: 768px) 31vw, (max-width: 1024px) 23vw, 210px"
            />
          )}
        </Link>

        {/* Overlay actions — Share & Favorite. Siblings of the Link, NOT
            descendants, so taps register reliably on iOS Safari. */}
        <div className="absolute right-1.5 top-1.5 sm:right-2 sm:top-2 z-30 flex flex-col gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={handleShare}
            aria-label="Partager ce produit"
            className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-black/50 text-white/80 backdrop-blur-sm transition-colors hover:bg-black/70 hover:text-white"
          >
            <Share2 size={12} className="sm:hidden" />
            <Share2 size={13} className="hidden sm:block" />
          </button>
          {onToggleFavorite && (
            <button
              type="button"
              onClick={handleToggleFavorite}
              aria-label="Toggle favourite"
              className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-black/50 text-white/80 backdrop-blur-sm transition-colors hover:bg-black/70 hover:text-white"
            >
              <Heart
                size={12}
                className={cn(
                  'sm:hidden transition-all duration-300',
                  isFavorite ? 'fill-red-500 stroke-red-500' : 'stroke-white/80'
                )}
              />
              <Heart
                size={13}
                className={cn(
                  'hidden sm:block transition-all duration-300',
                  isFavorite ? 'fill-red-500 stroke-red-500' : 'stroke-white/80'
                )}
              />
            </button>
          )}
        </div>
      </div>

      {/* ─── Info Block ──────────────────────────────────────── */}
      <div className="mt-2 sm:mt-3 flex flex-1 flex-col">

        {/* Category / volume label — always occupies one line so cards align */}
        <p className="h-4 text-[9px] sm:text-[10px] font-medium uppercase tracking-[0.12em] sm:tracking-[0.15em] text-gold truncate">
          {categoryLabel}
        </p>

        <p className="h-4 text-[9px] sm:text-[10px] font-medium text-foreground/45 truncate">
          {product.brand || '\u00a0'}
        </p>
        {inspiredBy && (
          <p className="text-[9px] text-foreground/40 truncate">
            {isEn ? 'Inspired by' : 'Inspiré de'} {inspiredBy}
          </p>
        )}

        {/* Product name — clamped to 2 lines, fixed min-height reserves space */}
        <Link
          href={productUrl}
          onClick={(e) => {
            if (disableNavigation) {
              e.preventDefault();
              return;
            }
            handleProductLinkClick(e);
          }}
          aria-disabled={disableNavigation}
          tabIndex={disableNavigation ? -1 : undefined}
          className={`mt-0.5 min-h-[2.2rem] sm:min-h-[2.6rem] font-serif font-bold text-[13px] sm:text-[14px] leading-[1.3] text-foreground uppercase transition-colors ${
            disableNavigation ? 'cursor-default' : 'hover:text-gold'
          }`}
        >
          {product.name}
        </Link>

        {/* Price — always one line, mt-auto pushes it away from name */}
        <p className=" text-sm font-medium sm:text-md text-foreground">
          {showPriceFrom ? (
            <span className="text-gold">
              {t('price_from', { defaultValue: 'À partir de' })} {formatPrice(product.price)}
            </span>
          ) : hasReduction ? (
            <>
              <span className="line-through text-foreground/40 mr-1 sm:mr-1.5">{formatPrice(product.originalPrice!)}</span>
              <span className="text-gold">{formatPrice(product.price)}</span>
            </>
          ) : (
            formatPrice(product.price)
          )}
        </p>
      </div>

      {/* ─── CTA Button ──────────────────────────────────────── */}
      <div className="mt-auto pt-2.5 sm:pt-3.5">
        {isSoldOut ? (
          <button 
            disabled 
            aria-disabled="true"
            className="w-full flex items-center justify-center border border-foreground/20 py-2 sm:py-2.5 px-2 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-foreground/50 cursor-not-allowed select-none"
          >
            <span className="truncate">
              {isEn ? 'Out of Stock' : 'En rupture'}
            </span>
          </button>
        ) : customActions !== undefined ? customActions : (
          onAddToCart && (
            <button
              onClick={() => onAddToCart(product)}
              className="w-full flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.15em] bg-transparent border border-[var(--t-btn-ghost-border)] text-[var(--t-btn-ghost-text)] transition-colors duration-200 hover:bg-[var(--t-btn-ghost-hover-bg)] hover:text-[var(--t-btn-ghost-hover-text)] "
            >
              <ShoppingBag size={12} className="sm:hidden" />
              <ShoppingBag size={13} className="hidden sm:block" />
              {t('add_to_cart') ?? 'Ajouter au Panier'}
            </button>
          )
        )}
      </div>
    </div>
  );
}