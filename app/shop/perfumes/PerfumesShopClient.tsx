'use client';

/**
 * @file app/shop/perfumes/PerfumesShopClient.tsx
 * @description Client-side marketplace catalog for brand perfumes, dupes and finished essences.
 */
import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, SlidersHorizontal, X, RotateCcw, ChevronDown, ChevronLeft, ChevronRight, LayoutGrid, List, ShoppingBag } from 'lucide-react';
import { ProductCard } from '@/components/ui/ProductCard';
import { ProductGridSkeleton } from '@/components/ui/Skeletons';
import { useCartStore } from '@/store/useCartStore';
import { useFavoritesStore } from '@/store/useFavoritesStore';
import { useToastStore } from '@/store/useToastStore';
import { useTranslation } from 'react-i18next';
import { productService } from '@/services/productService';
import { shuffleArray, interleaveArraysWithRatio, formatPrice } from '@/lib/utils';
import type { Product, ProduitFiniEssence } from '@/types';
import { EssenceSizePickerModal } from '@/components/ui/EssenceSizePickerModal';
import { ProductDetailModal } from '@/components/ui/ProductDetailModal';
import { HuileDetailModal } from '@/components/ui/HuileDetailModal';
import { OilsCatalogView } from '@/components/shop/OilsCatalogView';

export default function PerfumesShopClient() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en') ?? false;

  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  // Restore frozen products from session cache if returning from product detail
  const [products, setProducts] = useState<Product[]>(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('from_product_detail') === 'true') {
      try {
        const cached = sessionStorage.getItem('perfumes_catalog_cached_products');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return [];
  });

  const [finishedEssenceProducts, setFinishedEssenceProducts] = useState<Product[]>(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('from_product_detail') === 'true') {
      try {
        const cached = sessionStorage.getItem('perfumes_catalog_cached_essence');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return [];
  });

  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('from_product_detail') === 'true') {
      try {
        const cached = sessionStorage.getItem('perfumes_catalog_cached_products');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return false;
        }
      } catch {}
    }
    return true;
  });

  const [finishedEssenceLoading, setFinishedEssenceLoading] = useState(false);
  const [oilLayout, setOilLayout] = useState<'grid' | 'list'>('grid');
  const [showOilsCatalogModal, setShowOilsCatalogModal] = useState(false);

  useEffect(() => {
    if (!showOilsCatalogModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [showOilsCatalogModal]);
  const [backendCategories, setBackendCategories] = useState<{ id: number; name: string }[]>([]);

  const categories = useMemo(() => {
    return [
      {
        id: 'all',
        label: t('all_fragrances', { defaultValue: isEn ? 'All Fragrances' : 'Tous les Parfums' }),
        desc: '',
      },
      {
        id: 'huile',
        label: t('pure_oils', { defaultValue: isEn ? 'Perfume Oils' : 'Huiles de Parfum' }),
        desc: t('pure_oils_desc', {
          defaultValue: isEn
            ? 'Our selection of pure, concentrated perfume oils'
            : "Notre sélection d'huiles de parfum pures et concentrées",
        }),
      },
      ...backendCategories.map((cat) => {
        const isOil = cat.name.toLowerCase() === 'pure oils' || cat.name.toLowerCase() === 'pure oil' || cat.name.toLowerCase() === 'huiles' || cat.name.toLowerCase() === 'huile' || cat.name.toLowerCase() === 'huiles de parfum' || cat.name.toLowerCase() === 'perfume oils';
        return {
          id: cat.id,
          label: isOil ? (isEn ? 'Perfume Oils' : 'Huiles de Parfum') : cat.name,
          desc: isOil ? t('pure_oils_desc', { defaultValue: isEn ? 'Our selection of pure, concentrated perfume oils' : "Notre sélection d'huiles de parfum pures et concentrées" }) : '',
        };
      }),
    ];
  }, [backendCategories, isEn, t, i18n.language]);

  // Track if products were already restored from frozen state so we don't re-fetch or re-shuffle on mount
  const hasRestoredFrozenProducts = useRef<boolean>(
    typeof window !== 'undefined' &&
    sessionStorage.getItem('from_product_detail') === 'true' &&
    !!sessionStorage.getItem('perfumes_catalog_cached_products')
  );
  const hasRestoredFrozenEssence = useRef<boolean>(
    typeof window !== 'undefined' &&
    sessionStorage.getItem('from_product_detail') === 'true' &&
    !!sessionStorage.getItem('perfumes_catalog_cached_essence')
  );

  // Pagination state — driven by backend response
  const [currentPage, setCurrentPage] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const urlPage = Number(sp.get('page'));
      if (Number.isInteger(urlPage) && urlPage > 0) return urlPage;

      if (sessionStorage.getItem('from_product_detail') === 'true') {
        const savedPage = Number(sessionStorage.getItem('perfumes_catalog_page'));
        if (Number.isInteger(savedPage) && savedPage > 0) return savedPage;
      }
    }
    const initialPage = Number(searchParams?.get('page'));
    return Number.isInteger(initialPage) && initialPage > 0 ? initialPage : 1;
  });
  const [jumpModePage, setJumpModePage] = useState<number | null>(null);
  const [jumpValue, setJumpValue] = useState('');
  const pageJumpInputRef = useRef<HTMLInputElement>(null);
  const [totalPages, setTotalPages] = useState<number>(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('from_product_detail') === 'true') {
      const cached = Number(sessionStorage.getItem('perfumes_catalog_cached_total_pages'));
      if (cached > 0) return cached;
    }
    return 1;
  });
  const [totalCount, setTotalCount] = useState<number>(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('from_product_detail') === 'true') {
      const cached = Number(sessionStorage.getItem('perfumes_catalog_cached_total_count'));
      if (cached > 0) return cached;
    }
    return 0;
  });

  // Filter states
  const initialSearchParam = useMemo(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const q = sp.get('search');
      if (q) return q;
    }
    return searchParams?.get('search') || '';
  }, [searchParams]);

  const [search, setSearch] = useState(initialSearchParam);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearchParam);
  const [genre, setGenre] = useState<'all' | 'homme' | 'femme' | 'mixte'>('all');
  const [intensity, setIntensity] = useState<string>('all');
  const [maxPrice, setMaxPrice] = useState<number>(150000);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    const q = searchParams?.get('search');
    if (q !== null && q !== undefined && q !== search) {
      setSearch(q);
      setDebouncedSearch(q);
    }

    // Open modal when arriving via a share link (?product=...)
    const productParam = searchParams?.get('product');
    const typeParam = searchParams?.get('type');
    if (productParam) {
      setModalProductId(productParam);
      setModalProductType(
        typeParam === 'accessory' ? 'accessory'
        : typeParam === 'diffuseur' ? 'diffuseur'
        : 'perfume'
      );
    }

    // Open HuileDetailModal when arriving via a shared /shop/huile/[id] link
    // which redirects here as ?tab=huile&huile={id}
    const huileParam = searchParams?.get('huile');
    if (huileParam) {
      setHuileModalProductId(huileParam);
      setHuileModalInitialProduct(null); // HuileDetailModal fetches the product itself
    }

    // Switch to the huile tab when ?tab=huile is in the URL
    const tabParam = searchParams?.get('tab');
    if (tabParam === 'huile') {
      setActiveTab('huile');
    }
  }, [searchParams]);

  // Initialise activeTab from URL or session storage when returning from product
  const [activeTab, setActiveTab] = useState<string | number>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);

      // ?tab=huile comes from shared /shop/huile/[id] links
      const tabParam = sp.get('tab');
      if (tabParam === 'huile') return 'huile';

      const catParam = sp.get('categorie');
      if (catParam) return Number(catParam);

      if (sessionStorage.getItem('from_product_detail') === 'true') {
        const savedTab = sessionStorage.getItem('perfumes_catalog_tab');
        if (savedTab) return isNaN(Number(savedTab)) ? savedTab : Number(savedTab);
      }
    }
    const tabParam = searchParams?.get('tab');
    if (tabParam === 'huile') return 'huile';
    const catParam = searchParams?.get('categorie');
    return catParam ? Number(catParam) : 'all';
  });

  // Track scroll restoration lifecycle
  const isRestoringScrollRef = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('from_product_detail') === 'true') {
      isRestoringScrollRef.current = true;
    }
  }, []);

  // Monotonically-increasing counters: each new fetch increments these.
  // Both fetch effects read a local snapshot at start; if the global ref has
  // moved on by the time the response arrives, the stale result is discarded.
  const fetchIdRef = useRef(0);
  const essenceFetchIdRef = useRef(0);

  // Ref to track actual user filter changes (avoids resetting page on re-mount or debounce init)
  const prevFiltersRef = useRef({
    genre,
    intensity,
    maxPrice,
    debouncedSearch,
    activeTab,
  });

  // Ref for the scrollable tab bar and individual tab buttons
  const tabBarRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string | number, HTMLButtonElement | null>>({});

  const scrollCatalogToTop = () => {
    if (typeof window === 'undefined') return;

    const performScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      // Fallbacks for older browsers
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    };

    performScroll();
    
    // Slight delays for mobile browsers (like iOS Safari) that might need
    // a moment after DOM changes or while the URL bar is hiding/showing
    setTimeout(performScroll, 10);
    setTimeout(performScroll, 50);
  };

  const goToPage = (page: number) => {
    if (!Number.isInteger(page) || page < 1 || page > totalPages) return;
    try {
      sessionStorage.setItem('perfumes_catalog_scroll', '0');
      sessionStorage.removeItem('perfumes_catalog_cached_products');
      sessionStorage.removeItem('perfumes_catalog_cached_essence');
    } catch {}
    hasRestoredFrozenProducts.current = false;
    hasRestoredFrozenEssence.current = false;
    setJumpModePage(null);
    setJumpValue('');
    scrollCatalogToTop();
    setCurrentPage(page);
  };

  const submitPageJump = () => {
    const page = Number.parseInt(jumpValue, 10);
    if (Number.isInteger(page) && page >= 1 && page <= totalPages) {
      goToPage(page);
      return;
    }
    setJumpModePage(null);
    setJumpValue('');
  };

  useEffect(() => {
    if (jumpModePage !== null) pageJumpInputRef.current?.focus();
  }, [jumpModePage]);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 450);
    return () => clearTimeout(handler);
  }, [search]);

  // Only reset to page 1 if the user actively changes any filter or tab after mount
  useEffect(() => {
    const prev = prevFiltersRef.current;
    const hasChanged =
      prev.genre !== genre ||
      prev.intensity !== intensity ||
      prev.maxPrice !== maxPrice ||
      prev.debouncedSearch !== debouncedSearch ||
      prev.activeTab !== activeTab;

    if (hasChanged) {
      prevFiltersRef.current = {
        genre,
        intensity,
        maxPrice,
        debouncedSearch,
        activeTab,
      };
      hasRestoredFrozenProducts.current = false;
      hasRestoredFrozenEssence.current = false;
      try {
        sessionStorage.removeItem('perfumes_catalog_cached_products');
        sessionStorage.removeItem('perfumes_catalog_cached_essence');
      } catch {}
      setCurrentPage(1);
      scrollCatalogToTop();
    }
  }, [genre, intensity, maxPrice, debouncedSearch, activeTab]);

  // Sync currentPage and activeTab with URL & session storage
  useEffect(() => {
    if (!mounted) return;

    const nextUrl = new URL(window.location.href);
    if (currentPage > 1) {
      nextUrl.searchParams.set('page', String(currentPage));
    } else {
      nextUrl.searchParams.delete('page');
    }
    window.history.replaceState(window.history.state, '', nextUrl);

    try {
      sessionStorage.setItem('perfumes_catalog_page', String(currentPage));
      sessionStorage.setItem('perfumes_catalog_tab', String(activeTab));
      sessionStorage.setItem('last_shop_catalog_url', nextUrl.pathname + nextUrl.search);
    } catch {}
  }, [mounted, currentPage, activeTab]);

  // Record user scroll position safely without overwriting during transitions/restoration
  useEffect(() => {
    if (!mounted) return;

    let ticking = false;
    const saveScrollPosition = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (window.scrollY > 0 && !isRestoringScrollRef.current) {
            try {
              sessionStorage.setItem('perfumes_catalog_scroll', String(window.scrollY));
            } catch {
              // Session storage can be unavailable in privacy-restricted browsers.
            }
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', saveScrollPosition, { passive: true });
    return () => window.removeEventListener('scroll', saveScrollPosition);
  }, [mounted]);

  // Load products when filters, tab, or page changes
  useEffect(() => {
    if (!mounted) return;

    async function fetchData() {
      // The Huile tab must use the public essence endpoint and own pagination metadata.
      if (activeTab === 'huile') {
        setProducts([]);
        setTotalPages(1);
        setTotalCount(0);
        setLoading(false);
        return;
      }

      setLoading(true);

      // Load dynamic categories from backend (once)
      if (backendCategories.length === 0) {
        const backendCats = await productService.getPerfumeCategories();
        setBackendCategories(backendCats);

        const catParam = searchParams?.get('categorie');
        if (catParam) {
          setActiveTab(Number(catParam));
        }
      }

      // If we restored frozen products on return from detail page, skip re-fetching & re-shuffling
      if (hasRestoredFrozenProducts.current) {
        hasRestoredFrozenProducts.current = false;
        setLoading(false);
        return;
      }

      const filters: any = {};
      if (debouncedSearch) filters.search = debouncedSearch;
      if (genre !== 'all') filters.genre = genre;
      if (intensity !== 'all') filters.intensite = intensity;
      if (maxPrice < 150000) filters.prix_max = maxPrice;
      if (activeTab !== 'all' && activeTab !== 'huile') filters.categorie = Number(activeTab);
      if (currentPage > 1) filters.page = currentPage;

      // Race-condition guard: stamp this request so stale responses can be discarded.
      const myFetchId = ++fetchIdRef.current;

      const response = await productService.getPerfumes(filters);

      // A newer fetch started while we were awaiting — drop this stale result.
      if (myFetchId !== fetchIdRef.current) return;

      if (Array.isArray(response)) {
        // Preserve backend ordering when searching; only shuffle on browse
        const shuffledProducts = debouncedSearch ? response : shuffleArray(response);
        setProducts(shuffledProducts);
        setTotalPages(1);
        setTotalCount(response.length);
        try {
          sessionStorage.setItem('perfumes_catalog_cached_products', JSON.stringify(shuffledProducts));
          sessionStorage.setItem('perfumes_catalog_cached_total_pages', '1');
          sessionStorage.setItem('perfumes_catalog_cached_total_count', String(response.length));
        } catch {}
        
        // Track view_item_list event for GA4
          if (shuffledProducts.length > 0) {
          try {
            const { trackViewItemList } = await import('@/lib/gtag');
            trackViewItemList({
              item_list_id: activeTab === 'all' ? 'all_perfumes' : `category_${activeTab}`,
              item_list_name: activeTab === 'all' ? 'All Perfumes' : `Category ${activeTab}`,
              items: shuffledProducts.slice(0, 10).map(p => ({
                item_id: String(p.id),
                item_name: p.name,
                item_category: p.category,
                price: p.price,
                quantity: 1,
              })),
            });
          } catch (error) {
            console.warn('Failed to track view_item_list:', error);
          }
        }
      } else {
        // Preserve backend ordering when searching; only shuffle on browse
        const shuffledProducts = debouncedSearch ? response.results : shuffleArray(response.results);
        setProducts(shuffledProducts);
        setTotalPages(response.pages ?? 1);
        setTotalCount(response.count ?? 0);
        try {
          sessionStorage.setItem('perfumes_catalog_cached_products', JSON.stringify(shuffledProducts));
          sessionStorage.setItem('perfumes_catalog_cached_total_pages', String(response.pages ?? 1));
          sessionStorage.setItem('perfumes_catalog_cached_total_count', String(response.count ?? 0));
        } catch {}
        
        // Track view_item_list event for GA4
        const productList = shuffledProducts;
        if (productList.length > 0) {
          try {
            const { trackViewItemList } = await import('@/lib/gtag');
            trackViewItemList({
              item_list_id: activeTab === 'all' ? 'all_perfumes' : `category_${activeTab}`,
              item_list_name: activeTab === 'all' ? 'All Perfumes' : `Category ${activeTab}`,
              items: productList.slice(0, 10).map(p => ({
                item_id: String(p.id),
                item_name: p.name,
                item_category: p.category,
                price: p.price,
                quantity: 1,
              })),
            });
          } catch (error) {
            console.warn('Failed to track view_item_list:', error);
          }
        }
      }

      setLoading(false);
    }

    fetchData();
  }, [mounted, activeTab, genre, intensity, maxPrice, debouncedSearch, currentPage, backendCategories.length]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || (activeTab !== 'huile' && activeTab !== 'all')) return;

    async function loadEssenceProducts() {
      if (hasRestoredFrozenEssence.current) {
        hasRestoredFrozenEssence.current = false;
        setFinishedEssenceLoading(false);
        return;
      }

      // Race-condition guard for essence fetch
      const myEssenceFetchId = ++essenceFetchIdRef.current;

      setFinishedEssenceLoading(true);
      try {
        const response = await productService.getEssencesAsProducts({
          search: debouncedSearch || undefined,
          genre: genre !== 'all' ? genre : undefined,
          intensite: intensity !== 'all' ? intensity : undefined,
          prix_max: maxPrice < 150000 ? maxPrice : undefined,
          // Always pass the current page so we get the matching slice of essences,
          // not the full list repeated on every perfume page.
          page: currentPage > 1 ? currentPage : undefined,
        });

        // Drop stale result — a newer essence request already replaced us
        if (myEssenceFetchId !== essenceFetchIdRef.current) return;

        const rawEssences = Array.isArray(response) ? response : response.results;
        // Preserve backend ordering when searching; only shuffle on browse
        const essenceItems = debouncedSearch ? rawEssences : shuffleArray(rawEssences);
        setFinishedEssenceProducts(essenceItems);
        try {
          sessionStorage.setItem('perfumes_catalog_cached_essence', JSON.stringify(essenceItems));
        } catch {}

        if (activeTab === 'huile') {
          setTotalPages(Array.isArray(response) ? 1 : response.pages ?? 1);
          setTotalCount(Array.isArray(response) ? essenceItems.length : response.count ?? essenceItems.length);
        }
      } catch (error) {
        console.error('Failed to load essence products:', error);
      } finally {
        setFinishedEssenceLoading(false);
      }
    }

    loadEssenceProducts();
  }, [mounted, activeTab, debouncedSearch, genre, intensity, maxPrice, currentPage]);

  // Scroll active tab to center
  useEffect(() => {
    const bar = tabBarRef.current;
    const activeBtn = tabRefs.current[activeTab];
    if (!bar || !activeBtn) return;

    const barRect = bar.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const offset = activeBtn.offsetLeft - bar.offsetLeft - barRect.width / 2 + btnRect.width / 2;

    bar.scrollTo({ left: offset, behavior: 'smooth' });
  }, [activeTab, categories]);

  const { addProduct } = useCartStore();
  const { addFavorite, removeFavorite, isFavorite } = useFavoritesStore();
  const { addToast } = useToastStore();

  const [selectedEssence, setSelectedEssence] = useState<Product | null>(null);

  // ── Product detail modal ─────────────────────────────────────────────────
  const [modalProductId, setModalProductId] = useState<string | null>(null);
  const [modalProductType, setModalProductType] = useState<'perfume' | 'accessory' | 'diffuseur'>('perfume');

  // ── Huile detail modal (separate, specialised layout) ────────────────────
  const [huileModalProductId, setHuileModalProductId] = useState<string | null>(null);
  const [huileModalInitialProduct, setHuileModalInitialProduct] = useState<Product | null>(null);

  const openHuileModal = useCallback((product: Product) => {
    const productId = String(product.slug || product.id);
    setHuileModalProductId(productId);
    setHuileModalInitialProduct(product);
    window.history.pushState({ modalProductId: productId, isHuile: true }, '', `/shop/huile/${productId}`);
  }, []);

  const closeHuileModal = useCallback(() => {
    setHuileModalProductId(null);
    setHuileModalInitialProduct(null);
  }, []);

  /**
   * Derive the product type hint from the card's productUrl the same way
   * ProductCard does, so we forward the right type to the modal loader.
   */
  const getTypeHint = useCallback((product: Product): 'perfume' | 'accessory' | 'diffuseur' => {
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
    if (isDiffuseur) return 'diffuseur';
    if (product.category === 'accessory') return 'accessory';
    return 'perfume';
  }, []);

  const openProductModal = useCallback((product: Product) => {
    // Huile products have a completely different detail layout — open the dedicated huile modal
    if (product.category === 'huile' || product.produits_finis !== undefined) {
      openHuileModal(product);
      return;
    }

    const typeHint = getTypeHint(product);
    const productId = String(product.slug || product.id);
    // Use ?product= format so the URL is a valid share link that re-opens the modal
    const productUrl = typeHint === 'accessory'
      ? `/shop/accessories?product=${encodeURIComponent(productId)}&type=accessory`
      : typeHint === 'diffuseur'
        ? `/shop/diffuseurs?product=${encodeURIComponent(productId)}&type=diffuseur`
        : `/shop/perfumes?product=${encodeURIComponent(productId)}&type=perfume`;

    setModalProductId(productId);
    setModalProductType(typeHint);

    // Update the address bar without full navigation, so deep-link works and
    // back button pops back to the catalog URL.
    window.history.pushState({ modalProductId: productId, modalProductType: typeHint }, '', productUrl);
  }, [getTypeHint, openHuileModal]);

  const closeProductModal = useCallback(() => {
    if (window.history.state?.modalProductId) {
      window.history.back();
      return;
    }
    setModalProductId(null);
  }, []);

  // Listen for browser back / forward — close modals when user presses back.
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      // If there's no modalProductId in the new state, close both modals.
      if (!e.state?.modalProductId) {
        setModalProductId(null);
        setHuileModalProductId(null);
        setHuileModalInitialProduct(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);


  const handleAddToCart = (product: Product) => {
    if (
      activeTab === 'huile' ||
      product.category === 'huile' ||
      product.category === 'produit-fini-essence' ||
      product.produits_finis !== undefined
    ) {
      setSelectedEssence(product);
    } else {
      addProduct(product, 1);
      import('@/lib/gtag').then(({ trackAddToCart }) => {
        trackAddToCart({
          id: product.id,
          name: product.name,
          price: product.price,
          category: product.category ?? 'Parfum',
          quantity: 1,
        });
      });
    }
  };

  const handleConfirmEssenceSize = async (essence: Product, items: { variant: ProduitFiniEssence; quantity: number }[]) => {
    for (const item of items) {
      const { variant, quantity } = item;
      const cartProduct: Product = {
        id: String(variant.id),
        name: `${essence.name} - ${variant.taille_ml}ml`,
        description: essence.description || '',
        price: variant.prix_actuel,
        originalPrice: variant.prix_promotionnel ? parseFloat(variant.prix_promotionnel) : undefined,
        taux_reduction: variant.prix_promotionnel && parseFloat(variant.prix_promotionnel) > variant.prix_actuel
          ? String(Math.round((1 - variant.prix_actuel / parseFloat(variant.prix_promotionnel)) * 100))
          : undefined,
        category: 'huile',
        images: essence.images,
        brand: essence.brand,
        inStock: true,
        volume: `${variant.taille_ml}ml`,
        taille_ml: variant.taille_ml,
        stock_total_ml: essence.stock_total_ml,
        essence_id: Number(essence.id),
        createdAt: new Date().toISOString(),
      };

      await addProduct(cartProduct, quantity, { silent: true });
      import('@/lib/gtag').then(({ trackAddToCart }) => {
        trackAddToCart({
          id: cartProduct.id,
          name: cartProduct.name,
          price: cartProduct.price,
          category: 'Essence finie',
          quantity,
        });
      }).catch(() => {});
    }

    addToast(isEn ? 'Added' : 'Ajouté', 'success');
  };

  const handleToggleFavorite = (product: Product) => {
    const isFav = isFavorite(product.id, product.category);
    if (isFav) {
      removeFavorite(product.id, product.category);
      addToast(
        t('removed_from_favorites'),
        'info'
      );
    } else {
      addFavorite(product);
      addToast(
        t('added_to_favorites'),
        'success'
      );
    }
  };

  const activeProducts = useMemo(() => {
    if (activeTab === 'huile') return finishedEssenceProducts;
    if (activeTab !== 'all') return products;

    const interleaved = interleaveArraysWithRatio(products, finishedEssenceProducts, 3, 1);
    
    // Ensure the total number of items is even for a perfect 2-column mobile grid
    if (interleaved.length % 2 !== 0) {
      const unusedEssence = finishedEssenceProducts.find(e => !interleaved.includes(e));
      if (unusedEssence) {
        interleaved.push(unusedEssence);
      }
    }
    
    return interleaved;
  }, [activeTab, products, finishedEssenceProducts]);

  const isActiveLoading =
    activeTab === 'huile' || activeTab === 'all'
      ? loading || finishedEssenceLoading
      : loading;

  // Restore scroll position when returning from product detail
  useEffect(() => {
    if (!mounted || isActiveLoading) return;
    if (!isRestoringScrollRef.current) return;

    const isFromProduct = typeof window !== 'undefined' && sessionStorage.getItem('from_product_detail') === 'true';
    if (!isFromProduct) {
      isRestoringScrollRef.current = false;
      return;
    }

    let savedScroll = 0;
    try {
      savedScroll = Number(sessionStorage.getItem('perfumes_catalog_scroll')) || 0;
    } catch {}

    if (savedScroll <= 0) {
      try {
        sessionStorage.removeItem('from_product_detail');
      } catch {}
      isRestoringScrollRef.current = false;
      return;
    }

    let attempts = 0;
    const maxAttempts = 30;

    const performScroll = () => {
      attempts++;
      window.scrollTo({ top: savedScroll, behavior: 'instant' });

      const currentScroll = window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;

      // If document is not tall enough yet to reach savedScroll, retry on next frame
      if (Math.abs(currentScroll - savedScroll) > 20 && attempts < maxAttempts && maxScroll < savedScroll) {
        requestAnimationFrame(performScroll);
      } else {
        window.scrollTo({ top: savedScroll, behavior: 'instant' });
        setTimeout(() => {
          try {
            sessionStorage.removeItem('from_product_detail');
          } catch {}
          isRestoringScrollRef.current = false;
        }, 150);
      }
    };

    requestAnimationFrame(performScroll);
  }, [mounted, isActiveLoading]);

  const resetFilters = () => {
    try {
      sessionStorage.removeItem('perfumes_catalog_cached_products');
      sessionStorage.removeItem('perfumes_catalog_cached_essence');
    } catch {}
    hasRestoredFrozenProducts.current = false;
    hasRestoredFrozenEssence.current = false;
    scrollCatalogToTop();
    setSearch('');
    setGenre('all');
    setIntensity('all');
    setMaxPrice(150000);
  };

  const activeFiltersCount =
    (genre !== 'all' ? 1 : 0) +
    (intensity !== 'all' ? 1 : 0) +
    (maxPrice < 150000 ? 1 : 0);


  if (!mounted) return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pt-24 lg:pt-32 min-h-screen">
      {/* Header & Main Controls */}
      <div className="flex flex-col gap-4 mb-6">
        <div className="space-y-2">
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-foreground">
            {t('perfume_shop_title')}
          </h1>
          <p className="text-sm sm:text-base text-foreground/70 max-w-3xl leading-relaxed">
            {t('perfume_shop_subtitle')}
          </p>
        </div>

        <div className="flex flex-row gap-2 items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-foreground/40 w-4 h-4" />
            <input
              type="text"
              placeholder={t('search_perfumes_placeholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-foreground/5 hover:bg-foreground/10 focus:bg-foreground/10 border border-foreground/10 rounded-xl py-3 pl-12 pr-4 text-sm text-foreground placeholder-foreground/40 outline-none focus:border-gold transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex flex-shrink-0 items-center gap-1.5">
            {activeTab === 'huile' && (
              <button
                type="button"
                onClick={() => setOilLayout((prev) => (prev === 'grid' ? 'list' : 'grid'))}
                title={
                  oilLayout === 'grid'
                    ? (isEn ? 'Switch to listing view' : 'Afficher en liste')
                    : (isEn ? 'Switch to grid view' : 'Afficher en grille')
                }
                className={`flex items-center h-auto gap-2 px-3 sm:px-4 py-3 rounded-xl border text-sm font-semibold uppercase tracking-wider transition-all duration-300 ${
                  oilLayout === 'list'
                    ? 'border-gold text-gold bg-gold/5'
                    : 'border-foreground/10 text-foreground/75 hover:text-foreground hover:bg-foreground/5'
                }`}
              >
                {oilLayout === 'grid' ? <List className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
                <span className="hidden md:block">
                  {oilLayout === 'grid'
                    ? (isEn ? 'Listing' : 'Liste')
                    : (isEn ? 'Grid' : 'Grille')}
                </span>
              </button>
            )}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center h-auto gap-2 px-3 sm:px-5 py-3 rounded-xl border text-sm font-semibold uppercase tracking-wider transition-all duration-300 ${
                showFilters || activeFiltersCount > 0
                  ? 'border-gold text-gold bg-gold/5'
                  : 'border-foreground/10 text-foreground/75 hover:text-foreground hover:bg-foreground/5'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden md:block">{isEn ? 'Filter' : 'Filtres'}</span>
              {activeFiltersCount > 0 && (
                <span className="bg-gold text-black rounded-full w-5 h-5 flex items-center justify-center text-xs font-bold font-sans">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Advanced Collapsible Filter Drawer */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden mb-8"
          >
            <div className="bg-[var(--t-surface-raised)] border border-[var(--t-border)] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 relative shadow-[0_10px_30px_rgba(0,0,0,0.04)] backdrop-blur-sm">
              {/* Gender Filter */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold uppercase tracking-widest text-gold mb-2">
                  {t('gender_profile')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: 'all', label: t('profile_all') },
                    { value: 'homme', label: t('profile_male') },
                    { value: 'femme', label: t('profile_female') },
                    { value: 'mixte', label: t('profile_unisex') },
                  ].map((item) => (
                    <button
                      key={item.value}
                      onClick={() => setGenre(item.value as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all ${
                        genre === item.value
                          ? 'bg-gold text-black shadow-md'
                          : 'bg-[var(--t-hover-bg)] text-foreground/60 hover:text-foreground hover:bg-[var(--t-input-bg)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Intensity Filter */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-bold uppercase tracking-widest text-gold mb-2">
                  {t('intensity')}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { value: 'all', label: t('all') },
                    { value: 'légère', label: t('intensity_subtle') },
                    { value: 'moyenne', label: t('intensity_moderate') },
                    { value: 'forte', label: t('intensity_intense') },
                    { value: 'très forte', label: t('intensity_profound') },
                  ].map((item) => (
                    <button
                      key={item.value}
                      onClick={() => setIntensity(item.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                        intensity === item.value
                          ? 'bg-gold text-black shadow-md'
                          : 'bg-[var(--t-hover-bg)] text-foreground/60 hover:text-foreground hover:bg-[var(--t-input-bg)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range Filter */}
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold uppercase tracking-widest text-gold">
                    {t('max_price')}
                  </span>
                  <span className="text-xs font-mono font-bold text-foreground bg-[var(--t-input-bg)] border border-[var(--t-border)] px-2 py-0.5 rounded-lg">
                    {maxPrice === 150000
                      ? t('unlimited')
                      : `${maxPrice.toLocaleString('fr-FR')} FCFA`}
                  </span>
                </div>
                <div className="px-1 flex flex-col gap-1">
                  <input
                    type="range"
                    min="5000"
                    max="150000"
                    step="5000"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(Number(e.target.value))}
                    className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--t-btn-ghost-border)] bg-[var(--t-border)] outline-none"
                  />
                  <div className="flex justify-between text-[10px] text-foreground/45 mt-1 font-mono">
                    <span>5 000 FCFA</span>
                    <span>150 000+ FCFA</span>
                  </div>
                </div>
              </div>

              {/* Reset Actions */}
              <div className="col-span-full border-t border-white/5 pt-4 mt-2 flex justify-end">
                <button
                  onClick={resetFilters}
                  disabled={activeFiltersCount === 0 && search === ''}
                  className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-foreground/40 hover:text-gold disabled:opacity-30 disabled:hover:text-foreground/40 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t('reset_filters')}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scrollable Category Tabs */}
      <div className="flex flex-col items-center mb-8">
        <div className="relative w-full max-w-xl mb-4">
          <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-background to-transparent z-10 rounded-l-2xl" />
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-background to-transparent z-10 rounded-r-2xl" />

          <div
            ref={tabBarRef}
            className="tab-bar flex items-center gap-1 overflow-x-auto scroll-smooth rounded-2xl p-1 bg-foreground/5 border border-white/5"
            style={{
              scrollbarWidth: 'none',
              msOverflowStyle: 'none',
            }}
          >
            <style>{`.tab-bar::-webkit-scrollbar{display:none}`}</style>

            {categories.map((tab) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                onClick={() => {
                  scrollCatalogToTop();
                  setActiveTab(tab.id as any);
                }}
                className={`flex-shrink-0 rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-all duration-300 whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-gold text-black shadow-lg'
                    : 'text-foreground/60 hover:text-foreground hover:bg-foreground/10'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-foreground/45 tracking-wide italic">
          {categories.find((tab) => tab.id === activeTab)?.desc}
        </p>
      </div>

      {/* Oils Catalog Flyer Banner (only under Huile category) */}
      {activeTab === 'huile' && (
        <div
          role="button"
          tabIndex={0}
          onClick={() => setShowOilsCatalogModal(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setShowOilsCatalogModal(true);
            }
          }}
          className="relative w-full h-[220px] sm:h-[250px] lg:h-[280px] mb-6 rounded-2xl overflow-hidden border border-gold/25 group cursor-pointer shadow-lg"
        >
          <img
            src="/catalogue-huiles-flyer.jpg"
            alt={isEn ? 'Perfume Oils Catalog' : 'Catalogue des huiles de parfum'}
            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15 flex items-end justify-between p-4 sm:p-6">
            <div className="space-y-1 max-w-lg">
              <p className="text-[11px] font-bold uppercase tracking-widest text-gold">
                {isEn ? 'Complete Directory' : 'Répertoire complet'}
              </p>
              <p className="text-sm sm:text-base font-semibold text-white">
                {isEn
                  ? 'Browse all available perfume oils & order your format directly'
                  : 'Consultez toutes les huiles disponibles et commandez directement'}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowOilsCatalogModal(true);
              }}
              className="px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-gold text-black text-xs sm:text-sm font-bold uppercase tracking-wider hover:bg-gold/90 transition-colors shadow-lg shrink-0"
            >
              {isEn ? 'View catalog' : 'Voir catalogue'}
            </button>
          </div>
        </div>
      )}

      {/* Catalog Display */}
      {isActiveLoading ? (
        <ProductGridSkeleton count={8} />
      ) : (
        <div>
          <AnimatePresence mode="wait">
            {activeTab === 'huile' && oilLayout === 'list' ? (
              <motion.div
                key={`huile_list_${currentPage}_${activeProducts.length}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
                className="w-full"
              >
                {activeProducts.length > 0 ? (
                  <ul className="w-full space-y-2">
                    {activeProducts.map((product) => {
                      const families = product.famille_olfactive || [];
                      const activeVariants = (product.produits_finis || []).filter(
                        (pf) => pf.actif !== false && pf.prix_actuel > 0
                      );
                      const minPrice =
                        activeVariants.length > 0
                          ? Math.min(...activeVariants.map((pf) => pf.prix_actuel))
                          : product.price || 0;

                      return (
                        <li key={product.id} className="w-full">
                          <div
                            onClick={() => openProductModal(product)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                openProductModal(product);
                              }
                            }}
                            className="w-full text-left px-4 sm:px-5 py-4 rounded-lg border border-foreground/10 bg-foreground/[0.015] flex items-center justify-between gap-4 hover:bg-foreground/[0.04] hover:border-gold/30 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-2.5 flex-wrap">
                                <span className="text-base sm:text-lg font-semibold text-foreground">
                                  {product.name}
                                </span>
                                {product.code_reference && (
                                  <span className="text-[11px] font-mono text-gold bg-gold/10 border border-gold/20 px-2 py-0.5 rounded">
                                    {product.code_reference}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 flex-wrap text-xs text-foreground/55">
                                {product.brand && <span>{product.brand}</span>}
                                {product.genre_cible && (
                                  <>
                                    <span>·</span>
                                    <span className="capitalize">{product.genre_cible}</span>
                                  </>
                                )}
                                {families.length > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="text-foreground/70">
                                      {families.join(', ')}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              {minPrice > 0 && (
                                <span className="text-xs sm:text-sm font-semibold text-gold tabular-nums whitespace-nowrap">
                                  {isEn ? 'From ' : 'À partir de '}
                                  {formatPrice(minPrice)}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddToCart(product);
                                }}
                                aria-label={isEn ? 'Add to cart' : 'Ajouter au panier'}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-gold text-black text-xs font-bold hover:bg-gold/90 transition-colors shrink-0"
                              >
                                <ShoppingBag size={14} />
                                <span className="hidden sm:inline">
                                  {isEn ? 'Add to cart' : 'Ajouter'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="w-full py-20 text-center border border-white/5 rounded-2xl bg-white/[0.02]">
                    <div className="text-foreground/30 text-3xl mb-4 font-light">∅</div>
                    <div className="text-foreground/50 text-sm font-medium tracking-wide">
                      {t('no_perfumes_matched')}
                    </div>
                    {(activeFiltersCount > 0 || search !== '') && (
                      <button
                        onClick={resetFilters}
                        className="mt-4 text-xs text-gold underline hover:text-gold/80 font-bold uppercase tracking-wider"
                      >
                        {t('clear_active_filters')}
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            ) : (
            <motion.div
              key={`${activeTab}_${currentPage}_${activeProducts.length}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 md:gap-6"
            >
              {activeProducts.map((product, index) => (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.03 }}
                  className="min-w-0"
                >
                  <ProductCard
                    product={product}
                    onAddToCart={handleAddToCart}
                    onToggleFavorite={handleToggleFavorite}
                    isFavorite={isFavorite(product.id, product.category)}
                    onCardClick={openProductModal}
                  />
                </motion.div>
              ))}


              {activeProducts.length === 0 && (
                <div className="col-span-full w-full py-20 text-center border border-white/5 rounded-2xl bg-white/[0.02]">
                  <div className="text-foreground/30 text-3xl mb-4 font-light">∅</div>
                  <div className="text-foreground/50 text-sm font-medium tracking-wide">
                    {t('no_perfumes_matched')}
                  </div>
                  {(activeFiltersCount > 0 || search !== '') && (
                    <button
                      onClick={resetFilters}
                      className="mt-4 text-xs text-gold underline hover:text-gold/80 font-bold uppercase tracking-wider"
                    >
                      {t('clear_active_filters')}
                    </button>
                  )}
                </div>
              )}
            </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Pagination Controls */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 sm:gap-3 mt-12 flex-wrap">
          <button
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage === 1}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl border border-foreground/10 text-xs font-bold uppercase tracking-wider text-foreground/60 hover:text-foreground hover:bg-foreground/5 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            aria-label={t('prev')}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('prev')}</span>
          </button>

          <div className="flex items-center gap-1 sm:gap-1.5">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
              const isVisible =
                page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1;

              const isEllipsisBefore = page === currentPage - 2 && page > 2;
              const isEllipsisAfter = page === currentPage + 2 && page < totalPages - 1;

              if (isEllipsisBefore || isEllipsisAfter) {
                if (jumpModePage === page) {
                  return (
                    <input
                      key={`page-jump-${page}`}
                      ref={pageJumpInputRef}
                      type="number"
                      min={1}
                      max={totalPages}
                      value={jumpValue}
                      onChange={(e) => setJumpValue(e.target.value)}
                      onBlur={submitPageJump}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') submitPageJump();
                        if (e.key === 'Escape') {
                          setJumpModePage(null);
                          setJumpValue('');
                        }
                      }}
                      className="w-10 h-8 sm:h-9 rounded-xl border border-gold/40 bg-background px-1 text-center text-[11px] text-foreground outline-none focus:border-gold"
                      aria-label={isEn ? 'Go to page number' : 'Aller à la page numéro'}
                    />
                  );
                }
                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => {
                      setJumpValue('');
                      setJumpModePage(page);
                    }}
                    className="text-foreground/50 text-xs px-0.5 sm:px-1 hover:text-gold transition-colors"
                    title={isEn ? 'Jump to a specific page' : 'Aller à une page spécifique'}
                    aria-label={isEn ? 'Enter a page number' : 'Saisir un numéro de page'}
                  >
                    …
                  </button>
                );
              }

              if (!isVisible) return null;

              return (
                <button
                  key={page}
                  onClick={() => goToPage(page)}
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-xs font-bold transition-all duration-200 ${
                    page === currentPage
                      ? 'bg-gold text-black shadow-md'
                      : 'border border-foreground/10 text-foreground/60 hover:text-foreground hover:bg-foreground/5'
                  }`}
                >
                  {page}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-2.5 rounded-xl border border-foreground/10 text-xs font-bold uppercase tracking-wider text-foreground/60 hover:text-foreground hover:bg-foreground/5 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            aria-label={t('next')}
          >
            <span className="hidden sm:inline">{t('next')}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pagination Metadata Counter */}
      {!loading && totalCount > 0 && (
        <p className="text-center text-xs text-foreground/35 mt-4 font-mono tracking-wide">
          {t('pagination_info', { 
            defaultValue: `Affichage de la page {{page}} sur {{totalPages}} ({{count}} résultats)`,
            count: totalCount, 
            page: currentPage, 
            totalPages 
          })}
        </p>
      )}

      {selectedEssence && (
        <EssenceSizePickerModal
          product={selectedEssence}
          onConfirm={handleConfirmEssenceSize}
          onClose={() => setSelectedEssence(null)}
        />
      )}

      {/* ── Product detail modal overlay ────────────────────────────────── */}
      <AnimatePresence>
        {modalProductId && (
          <ProductDetailModal
            productId={modalProductId}
            productType={modalProductType}
            onClose={closeProductModal}
            onRelatedCardClick={openProductModal}
          />
        )}
      </AnimatePresence>

      {/* ── Huile (essential oil) detail modal — specialised layout ────── */}
      <AnimatePresence>
        {huileModalProductId && (
          <HuileDetailModal
            productId={huileModalProductId}
            initialProduct={huileModalInitialProduct}
            onClose={closeHuileModal}
            onRelatedHuileClick={openHuileModal}
          />
        )}
      </AnimatePresence>

      {/* ── Full-screen Oils Catalog Modal ──────────────────────────────── */}
      {showOilsCatalogModal && (
        <div className="fixed inset-0 z-[120] overflow-y-auto bg-background">
          <OilsCatalogView onClose={() => setShowOilsCatalogModal(false)} />
        </div>
      )}
    </div>
  );
}
