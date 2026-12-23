'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, ShoppingBag, Loader2, RefreshCw, Filter, RotateCcw, X } from 'lucide-react';
import { ProductCard } from '@/components/ui/ProductCard';
import { ProductGridSkeleton } from '@/components/ui/Skeletons';
import { formatPrice } from '@/lib/utils';
import { extractCatalogMeta } from '@/lib/catalogUtils';
import { extractApiError } from '@/lib/apiError';
import { shopService, type WholesaleConfiguration, type WholesaleEssenceFormat, type WholesalePriceCalculation } from '@/services/apiService';
import { useCartStore } from '@/store/useCartStore';
import { useToastStore } from '@/store/useToastStore';
import { useTranslation } from 'react-i18next';
import type { Product } from '@/types';

type WholesaleProductType = 'parfum' | 'huile' | 'format_essence';

interface WholesaleProduct {
  id: number;
  type: WholesaleProductType;
  name: string;
  image?: string;
  price: number;
  stock?: number;
  volumeMl?: number;
  brand?: string;
  categoryId?: number;
  gender?: string;
  intensity?: string;
}

interface CategoryOption {
  id: number;
  nom: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function responseItems(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.map(asRecord);
  const data = asRecord(value);
  const rows = data.results ?? data.resultats;
  return Array.isArray(rows) ? rows.map(asRecord) : [];
}

function readNumber(value: unknown): number | undefined {
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function toPerfume(record: Record<string, unknown>): WholesaleProduct | null {
  const id = readNumber(record.id);
  if (!id) return null;
  const category = asRecord(record.categorie);
  const categoryDetails = asRecord(record.categorie_details ?? record.categorie_parfum);
  return {
    id,
    type: 'parfum',
    name: String(record.nom ?? record.name ?? ''),
    image: typeof record.image_principale === 'string' ? record.image_principale : undefined,
    price: Number(record.prix_unitaire ?? record.prix ?? 0),
    stock: readNumber(record.stock_quantite ?? record.stock_disponible),
    brand: typeof record.marque === 'string' ? record.marque : undefined,
    categoryId: readNumber(category.id ?? categoryDetails.id ?? record.categorie_id ?? record.category_id ?? record.categorie),
    gender: String(record.genre_cible ?? record.genre ?? ''),
    intensity: String(record.intensite ?? ''),
  };
}

function toOil(record: Record<string, unknown>): WholesaleProduct | null {
  const id = readNumber(record.id);
  if (!id) return null;
  const essence = asRecord(record.essence_details ?? record.essence);
  return {
    id,
    type: 'huile',
    name: String(record.nom ?? essence.nom ?? record.essence_nom ?? ''),
    image: typeof record.image_principale === 'string' ? record.image_principale : undefined,
    price: Number(record.prix_actuel ?? record.prix_promotionnel ?? record.prix ?? 0),
    stock: readNumber(record.stock_disponible),
    volumeMl: readNumber(record.taille_ml),
    brand: typeof essence.marque === 'string' ? essence.marque : undefined,
  };
}

function toBulkFormat(format: WholesaleEssenceFormat): WholesaleProduct {
  return {
    id: format.id,
    type: 'format_essence',
    name: format.nom || format.essence_nom,
    price: Number(format.prix_unitaire),
    stock: Math.floor(Number(format.stock_disponible_ml) / format.volume_ml),
    volumeMl: format.volume_ml,
    brand: format.essence_nom,
  };
}

function productTypeLabel(type: WholesaleProductType, isEn: boolean) {
  if (type === 'huile') return isEn ? 'Perfume oil' : 'Huile de parfum';
  if (type === 'format_essence') return isEn ? 'Essence' : 'Essence';
  return isEn ? 'Perfume' : 'Parfum';
}

function WholesaleProductCard({
  product,
  isEn,
}: {
  product: WholesaleProduct;
  isEn: boolean;
}) {
  const [quantity, setQuantity] = useState('');
  const parsedQuantity = Number(quantity);
  const hasValidQuantity = quantity.trim() !== ''
    && Number.isInteger(parsedQuantity)
    && parsedQuantity >= 1
    && (product.stock === undefined || parsedQuantity <= product.stock);
  const [calculation, setCalculation] = useState<WholesalePriceCalculation | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState('');
  const addPerfume = useCartStore(state => state.addPerfume);
  const addFinishedEssence = useCartStore(state => state.addFinishedEssence);
  const addWholesaleEssenceFormat = useCartStore(state => state.addWholesaleEssenceFormat);

  const calculate = async () => {
    setIsCalculating(true);
    setError('');
    try {
      const result = await shopService.calculateWholesalePrice({
        type_produit: product.type,
        produit_id: product.id,
        quantite: parsedQuantity,
      });
      setCalculation(result);
    } catch (error) {
      setError(extractApiError(error, isEn ? 'Unable to calculate wholesale pricing.' : 'Impossible de calculer le prix de gros.'));
    } finally {
      setIsCalculating(false);
    }
  };

  const addToCart = async () => {
    if (!hasValidQuantity) return;
    setIsAdding(true);
    setError('');
    try {
      if (product.type === 'parfum') {
        await addPerfume(product.id, parsedQuantity, { vente_gros: true });
      } else if (product.type === 'huile') {
        await addFinishedEssence(product.id, parsedQuantity, undefined, { vente_gros: true });
      } else {
        await addWholesaleEssenceFormat(product.id, parsedQuantity);
      }
      const cartError = useCartStore.getState().error;
      if (cartError) throw new Error(cartError);
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : (isEn ? 'Unable to add this item.' : 'Impossible d’ajouter cet article.'));
    } finally {
      setIsAdding(false);
    }
  };

  const totalPrice = calculation ? Number(calculation.total) : null;
  const cardProduct: Product = {
    id: String(product.id),
    name: product.name,
    description: '',
    price: product.price,
    category: product.type === 'parfum' ? 'perfume-brand' : 'huile',
    images: product.image ? [product.image] : [],
    image_principale: product.image,
    brand: product.brand,
    inStock: product.stock === undefined || product.stock > 0,
    stock_quantite: product.stock,
    volume: product.volumeMl ? `${product.volumeMl} ml` : undefined,
    createdAt: '',
  };
  const categoryLabel = product.volumeMl
    ? `${productTypeLabel(product.type, isEn)} • ${product.volumeMl.toLocaleString()} ml`
    : productTypeLabel(product.type, isEn);
  const actions = (
    <div className="space-y-2.5">
      <label className="flex items-center justify-between gap-3 text-xs text-foreground/60">
        {isEn ? 'Quantity' : 'Quantité'}
        <input
          type="number"
          min={1}
          max={product.stock}
          value={quantity}
          onChange={event => {
            setQuantity(event.target.value);
            setCalculation(null);
            setError('');
          }}
          className="w-20 rounded-md border border-white/10 bg-transparent px-2 py-1.5 text-right text-xs text-foreground outline-none focus:border-gold/50"
        />
      </label>

      {calculation && (
        <div className="rounded-md border border-gold/15 bg-gold/5 p-2 text-[10px]">
          <div className="flex justify-between text-foreground/60">
            <span>{isEn ? 'Unit price' : 'Prix unitaire'}</span>
            <span>{formatPrice(Number(calculation.prix_unitaire))}</span>
          </div>
          <div className="mt-1 flex justify-between font-semibold text-gold">
            <span>{isEn ? 'Total' : 'Total'}</span>
            <span>{formatPrice(totalPrice || 0)}</span>
          </div>
          {Number(calculation.economie) > 0 && (
            <p className="mt-1 text-emerald-400">
              {isEn ? 'You save' : 'Économie'}: {formatPrice(Number(calculation.economie))}
            </p>
          )}
          {!calculation.minimum_atteint_pour_ce_produit && (
            <p className="mt-1 text-amber-400">
              {isEn ? 'Wholesale minimum is checked across your cart at checkout.' : 'Le minimum de gros est vérifié sur l’ensemble du panier au paiement.'}
            </p>
          )}
        </div>
      )}

      {error && <p className="text-[10px] text-red-400" role="alert">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            if (hasValidQuantity) void calculate();
          }}
          disabled={!hasValidQuantity || isCalculating || isAdding}
          className="inline-flex items-center justify-center gap-1 rounded-md border border-white/10 px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-foreground/65 transition-colors hover:border-gold/35 hover:text-gold disabled:opacity-50"
        >
          {isCalculating && <Loader2 size={11} className="animate-spin" />}
          {isEn ? 'Calculate' : 'Calculer'}
        </button>
        <button
          type="button"
          onClick={() => void addToCart()}
          disabled={!hasValidQuantity || isAdding || isCalculating}
          className="inline-flex items-center justify-center gap-1 rounded-md border border-[var(--t-btn-ghost-border)] px-2 py-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--t-btn-ghost-text)] transition-colors hover:bg-[var(--t-btn-ghost-hover-bg)] hover:text-[var(--t-btn-ghost-hover-text)] disabled:opacity-50"
        >
          {isAdding ? <Loader2 size={11} className="animate-spin" /> : <ShoppingBag size={11} />}
          {isEn ? 'Add' : 'Ajouter'}
        </button>
      </div>
    </div>
  );

  return (
    <ProductCard
      product={cardProduct}
      categoryLabelOverride={categoryLabel}
      customActions={actions}
      disableNavigation={product.type === 'format_essence'}
    />
  );
}

export default function WholesaleShopClient() {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en') ?? false;
  const addToast = useToastStore(state => state.addToast);
  const [configuration, setConfiguration] = useState<WholesaleConfiguration | null>(null);
  const [perfumes, setPerfumes] = useState<WholesaleProduct[]>([]);
  const [oils, setOils] = useState<WholesaleProduct[]>([]);
  const [bulkEssences, setBulkEssences] = useState<WholesaleProduct[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [perfumePage, setPerfumePage] = useState(1);
  const [oilPage, setOilPage] = useState(1);
  const [perfumeHasMore, setPerfumeHasMore] = useState(false);
  const [oilHasMore, setOilHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [activeType, setActiveType] = useState<WholesaleProductType | 'tous'>('tous');
  const [activeCategory, setActiveCategory] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [genderFilter, setGenderFilter] = useState('all');
  const [intensityFilter, setIntensityFilter] = useState('all');
  const [maxPrice, setMaxPrice] = useState(150000);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      shopService.getPerfumes({ page: 1, limit: 50, vente_gros: true }),
      shopService.getFinishedEssences({ page: 1, limit: 50, vente_gros: true }),
      shopService.getWholesaleEssenceFormats({ actif: true }),
      shopService.getPerfumeCategories(),
      shopService.getWholesaleConfiguration(),
    ]).then(([perfumeData, oilData, formats, categoryData, config]) => {
      if (!active) return;
      const perfumePageData = extractCatalogMeta<Record<string, unknown>>(perfumeData);
      const oilPageData = extractCatalogMeta<Record<string, unknown>>(oilData);
      setPerfumes(perfumePageData.items.map(toPerfume).filter((item): item is WholesaleProduct => item !== null));
      setOils(oilPageData.items.map(toOil).filter((item): item is WholesaleProduct => item !== null));
      setPerfumePage(1);
      setOilPage(1);
      setPerfumeHasMore(perfumePageData.pages > 1);
      setOilHasMore(oilPageData.pages > 1);
      setBulkEssences(formats.map(toBulkFormat));
      setCategories(responseItems(categoryData)
        .map(row => ({ id: Number(row.id), nom: String(row.nom ?? '') }))
        .filter(category => Number.isFinite(category.id) && category.nom));
      setConfiguration(config);
    }).catch(() => {
      if (active) {
        setLoadError(true);
        addToast(isEn ? 'Unable to load the wholesale catalog.' : 'Impossible de charger le catalogue de gros.', 'error');
      }
    }).finally(() => {
      if (active) setIsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [addToast, isEn, retryKey]);

  const hasMoreProducts = activeType === 'parfum'
    ? perfumeHasMore
    : activeType === 'huile'
      ? oilHasMore
      : activeType === 'format_essence'
        ? false
        : perfumeHasMore || oilHasMore;

  const loadMoreProducts = async () => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const loadPerfumes = (activeType === 'tous' || activeType === 'parfum') && perfumeHasMore;
      const loadOils = (activeType === 'tous' || activeType === 'huile') && oilHasMore;
      const nextPerfumePage = perfumePage + 1;
      const nextOilPage = oilPage + 1;
      const [perfumeData, oilData] = await Promise.all([
        loadPerfumes
          ? shopService.getPerfumes({ page: nextPerfumePage, limit: 50, vente_gros: true })
          : Promise.resolve(null),
        loadOils
          ? shopService.getFinishedEssences({ page: nextOilPage, limit: 50, vente_gros: true })
          : Promise.resolve(null),
      ]);

      if (perfumeData) {
        const pageData = extractCatalogMeta<Record<string, unknown>>(perfumeData);
        const nextProducts = pageData.items.map(toPerfume).filter((item): item is WholesaleProduct => item !== null);
        setPerfumes(previous => [...previous, ...nextProducts.filter(item => !previous.some(existing => existing.id === item.id))]);
        setPerfumePage(nextPerfumePage);
        setPerfumeHasMore(nextPerfumePage < pageData.pages);
      }
      if (oilData) {
        const pageData = extractCatalogMeta<Record<string, unknown>>(oilData);
        const nextProducts = pageData.items.map(toOil).filter((item): item is WholesaleProduct => item !== null);
        setOils(previous => [...previous, ...nextProducts.filter(item => !previous.some(existing => existing.id === item.id))]);
        setOilPage(nextOilPage);
        setOilHasMore(nextOilPage < pageData.pages);
      }
    } catch (error) {
      addToast(extractApiError(error, isEn ? 'Unable to load more products.' : 'Impossible de charger plus de produits.'), 'error');
    } finally {
      setIsLoadingMore(false);
    }
  };

  const products = useMemo(() => {
    const allProducts = activeType === 'parfum'
      ? perfumes
      : activeType === 'huile'
        ? oils
        : activeType === 'format_essence'
          ? bulkEssences
          : [...perfumes, ...oils, ...bulkEssences];
    return allProducts.filter(product => {
      const matchesCategory = activeCategory === null || (product.type === 'parfum' && product.categoryId === activeCategory);
      const matchesSearch = `${product.name} ${product.brand || ''}`.toLocaleLowerCase().includes(search.toLocaleLowerCase());
      const matchesGender = genderFilter === 'all' || (
        product.type === 'parfum' && (product.gender ?? '').toLocaleLowerCase() === genderFilter
      );
      const matchesIntensity = intensityFilter === 'all' || (
        product.type === 'parfum' && (product.intensity ?? '').toLocaleLowerCase() === intensityFilter
      );
      const matchesPrice = maxPrice >= 150000 || product.price <= maxPrice;
      return matchesCategory && matchesSearch && matchesGender && matchesIntensity && matchesPrice;
    });
  }, [activeCategory, activeType, bulkEssences, genderFilter, intensityFilter, maxPrice, oils, perfumes, search]);

  const activeFiltersCount = Number(genderFilter !== 'all') +
    Number(intensityFilter !== 'all') +
    Number(maxPrice < 150000) +
    Number(activeCategory !== null);
  const resetFilters = () => {
    setActiveCategory(null);
    setGenderFilter('all');
    setIntensityFilter('all');
    setMaxPrice(150000);
    setSearch('');
  };

  const typeTabs: { id: WholesaleProductType | 'tous'; label: string }[] = [
    { id: 'tous', label: isEn ? 'All products' : 'Tous les produits' },
    { id: 'parfum', label: isEn ? 'Perfumes' : 'Parfums' },
    { id: 'huile', label: isEn ? 'Perfume oils' : 'Huiles de parfum' },
    { id: 'format_essence', label: isEn ? 'Essences' : 'Essences' },
  ];

  return (
    <div className="mx-auto min-h-screen max-w-7xl px-4 py-12 pt-24 sm:px-6 lg:px-8 lg:pt-32">
      <div className="space-y-8">
        <header className="mb-6 flex flex-col gap-4">
          <div className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-gold">
              {isEn ? 'Professional catalogue' : 'Catalogue professionnel'}
            </p>
            <h1 className="font-serif text-3xl font-bold text-foreground sm:text-4xl">
              {isEn ? 'Wholesale shop' : 'Boutique grossiste'}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-foreground/70 sm:text-base">
              {isEn ? 'Browse perfumes, perfume oils and essences with tiered pricing.' : 'Découvrez parfums, huiles de parfum et essences avec leurs tarifs dégressifs.'}
            </p>
          </div>
        </header>

        {configuration && (
          <section className="grid gap-3 rounded-2xl border border-gold/20 bg-gold/[0.04] p-4 sm:grid-cols-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/40">{isEn ? 'Perfumes minimum' : 'Minimum parfums'}</p>
              <p className="mt-1 text-lg font-bold text-gold">{configuration.minimum_parfums} {isEn ? 'units' : 'unités'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/40">{isEn ? 'Perfume oil minimum' : 'Minimum huiles de parfum'}</p>
              <p className="mt-1 text-lg font-bold text-gold">{configuration.minimum_huiles} {isEn ? 'bottles' : 'flacons'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/40">{isEn ? 'Essence minimum' : 'Minimum essences'}</p>
              <p className="mt-1 text-lg font-bold text-gold">{configuration.minimum_essences_ml.toLocaleString()} ml</p>
            </div>
          </section>
        )}

        <div className="space-y-4">
          <div className="flex flex-col items-center">
            <div className="relative mb-4 w-full max-w-xl">
              <div className="pointer-events-none absolute bottom-0 left-0 top-0 z-10 w-8 rounded-l-2xl bg-gradient-to-r from-background to-transparent" />
              <div className="pointer-events-none absolute bottom-0 right-0 top-0 z-10 w-8 rounded-r-2xl bg-gradient-to-l from-background to-transparent" />
              <div
                className="flex items-center gap-1 overflow-x-auto rounded-2xl border border-white/5 bg-foreground/5 p-1"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {typeTabs.map(tab => (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => {
                      setActiveType(tab.id);
                      setActiveCategory(null);
                    }}
                    className={`flex-shrink-0 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-all duration-300 ${
                      activeType === tab.id ? 'bg-gold text-black shadow-lg' : 'text-foreground/60 hover:bg-foreground/10 hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {(activeType === 'parfum' || activeType === 'tous') && categories.length > 0 && (
            <div className="flex gap-2 overflow-x-auto py-1">
              <button
                type="button"
                onClick={() => setActiveCategory(null)}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                  activeCategory === null ? 'border-gold/40 bg-gold/10 text-gold' : 'border-white/10 text-foreground/50'
                }`}
              >
                {isEn ? 'All categories' : 'Toutes les catégories'}
              </button>
              {categories.map(category => (
                <button
                  type="button"
                  key={category.id}
                  onClick={() => setActiveCategory(category.id)}
                  className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-medium ${
                    activeCategory === category.id ? 'border-gold/40 bg-gold/10 text-gold' : 'border-white/10 text-foreground/50'
                  }`}
                >
                  {category.nom}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
            <input
              type="search"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder={isEn ? 'Search wholesale products…' : 'Rechercher dans le catalogue…'}
              className="w-full rounded-xl border border-foreground/10 bg-foreground/5 py-3 pl-12 pr-10 text-sm text-foreground outline-none transition-all placeholder:text-foreground/40 hover:bg-foreground/10 focus:border-gold focus:bg-foreground/10"
            />
            {search && (
              <button type="button" onClick={() => setSearch('')} aria-label={isEn ? 'Clear search' : 'Effacer la recherche'} className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/45 hover:text-foreground">
                <X size={15} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowFilters(previous => !previous)}
            aria-expanded={showFilters}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold uppercase tracking-wider transition-colors ${
              showFilters || activeFiltersCount > 0
                ? 'border-gold bg-gold/5 text-gold'
                : 'border-foreground/10 text-foreground/70 hover:bg-foreground/5'
            }`}
          >
            <Filter size={15} />
            <span className="hidden sm:inline">{isEn ? 'Filters' : 'Filtres'}</span>
            {activeFiltersCount > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-black">{activeFiltersCount}</span>}
          </button>
        </div>

        {showFilters && (
          <section className="grid gap-5 rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-gold">{isEn ? 'Gender' : 'Genre'}</p>
              <div className="flex flex-wrap gap-2">
                {[
                  ['all', isEn ? 'All' : 'Tous'],
                  ['homme', isEn ? 'Men' : 'Homme'],
                  ['femme', isEn ? 'Women' : 'Femme'],
                  ['mixte', isEn ? 'Unisex' : 'Mixte'],
                ].map(([value, label]) => (
                  <button key={value} type="button" onClick={() => setGenderFilter(value)} className={`rounded-lg px-2.5 py-1.5 text-xs transition-colors ${genderFilter === value ? 'bg-gold text-black' : 'bg-white/5 text-foreground/60 hover:bg-white/10'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-gold">{isEn ? 'Intensity' : 'Intensité'}</p>
              <div className="flex flex-wrap gap-2">
                {[
                  ['all', isEn ? 'All' : 'Toutes'],
                  ['légère', isEn ? 'Light' : 'Légère'],
                  ['moyenne', isEn ? 'Medium' : 'Moyenne'],
                  ['forte', isEn ? 'Strong' : 'Forte'],
                  ['très forte', isEn ? 'Very strong' : 'Très forte'],
                ].map(([value, label]) => (
                  <button key={value} type="button" onClick={() => setIntensityFilter(value)} className={`rounded-lg px-2.5 py-1.5 text-xs transition-colors ${intensityFilter === value ? 'bg-gold text-black' : 'bg-white/5 text-foreground/60 hover:bg-white/10'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-gold">{isEn ? 'Maximum price' : 'Prix maximum'}</span>
                <span className="text-foreground/65">{maxPrice === 150000 ? (isEn ? 'Unlimited' : 'Illimité') : `${maxPrice.toLocaleString('fr-FR')} FCFA`}</span>
              </div>
              <input type="range" min="5000" max="150000" step="5000" value={maxPrice} onChange={event => setMaxPrice(Number(event.target.value))} className="w-full accent-gold" />
              <div className="flex justify-between text-[10px] text-foreground/40"><span>5 000 FCFA</span><span>150 000+ FCFA</span></div>
            </div>
            <div className="flex justify-end sm:col-span-2 lg:col-span-3">
              <button type="button" onClick={resetFilters} disabled={activeFiltersCount === 0 && !search} className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground/45 hover:text-gold disabled:opacity-30">
                <RotateCcw size={13} />{isEn ? 'Reset filters' : 'Réinitialiser les filtres'}
              </button>
            </div>
          </section>
        )}
        </div>

        {isLoading ? (
          <ProductGridSkeleton count={8} />
        ) : loadError ? (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/5 py-16 text-center">
            <p className="text-sm text-red-400">{isEn ? 'The wholesale catalog could not be loaded.' : 'Le catalogue de gros n’a pas pu être chargé.'}</p>
            <button type="button" onClick={() => {
              setIsLoading(true);
              setLoadError(false);
              setRetryKey(value => value + 1);
            }} className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-gold">
              <RefreshCw size={13} />{isEn ? 'Try again' : 'Réessayer'}
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-white/10 py-16 text-center text-sm text-foreground/45">
            {isEn ? 'No products found.' : 'Aucun produit trouvé.'}
          </div>
        ) : (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-6 lg:grid-cols-5">
            {products.map(product => (
              <WholesaleProductCard key={`${product.type}-${product.id}`} product={product} isEn={isEn} />
            ))}
          </section>
        )}
        {!isLoading && !loadError && hasMoreProducts && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => void loadMoreProducts()}
              disabled={isLoadingMore}
              className="inline-flex items-center gap-2 rounded-xl border border-foreground/10 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-foreground/65 transition-colors hover:border-gold/40 hover:text-gold disabled:opacity-50"
            >
              {isLoadingMore && <Loader2 size={13} className="animate-spin" />}
              {isEn ? 'Load 50 more' : 'Charger 50 de plus'}
            </button>
          </div>
        )}

        <footer className="border-t border-white/10 pt-5 text-xs text-foreground/40">
          {configuration?.autoriser_panier_mixte
            ? (isEn ? 'Wholesale and regular products may be combined in one cart.' : 'Les achats simples et en gros peuvent être combinés dans le même panier.')
            : (isEn ? 'Wholesale and regular products must be ordered separately.' : 'Les achats simples et en gros doivent être commandés séparément.')}
        </footer>
      </div>
    </div>
  );
}
