'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ShoppingBag, Package, Loader2, RefreshCw, Droplets } from 'lucide-react';
import AppImage from '@/components/ui/AppImage';
import { formatPrice } from '@/lib/utils';
import { API_ROOT } from '@/services/api';
import { fetchAllCatalogPages } from '@/lib/catalogUtils';
import { extractApiError } from '@/lib/apiError';
import { shopService, type WholesaleConfiguration, type WholesaleEssenceFormat, type WholesalePriceCalculation } from '@/services/apiService';
import { useCartStore } from '@/store/useCartStore';
import { useToastStore } from '@/store/useToastStore';
import { useTranslation } from 'react-i18next';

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
  return {
    id,
    type: 'parfum',
    name: String(record.nom ?? record.name ?? ''),
    image: typeof record.image_principale === 'string' ? record.image_principale : undefined,
    price: Number(record.prix_unitaire ?? record.prix ?? 0),
    stock: readNumber(record.stock_quantite ?? record.stock_disponible),
    brand: typeof record.marque === 'string' ? record.marque : undefined,
    categoryId: readNumber(category.id ?? record.categorie_id),
  };
}

function toOil(record: Record<string, unknown>): WholesaleProduct | null {
  const id = readNumber(record.id);
  if (!id) return null;
  const essence = asRecord(record.essence_details ?? record.essence);
  return {
    id,
    type: 'huile',
    name: `${String(essence.nom ?? record.essence_nom ?? '')} - ${Number(record.taille_ml ?? 0)} ml`,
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
  if (type === 'huile') return isEn ? 'Bottled oil' : 'Huile conditionnée';
  if (type === 'format_essence') return isEn ? 'Bulk essence' : 'Essence en vrac';
  return isEn ? 'Perfume' : 'Parfum';
}

function WholesaleProductCard({
  product,
  isEn,
}: {
  product: WholesaleProduct;
  isEn: boolean;
}) {
  const [quantity, setQuantity] = useState(1);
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
        quantite: quantity,
      });
      setCalculation(result);
    } catch (error) {
      setError(extractApiError(error, isEn ? 'Unable to calculate wholesale pricing.' : 'Impossible de calculer le prix de gros.'));
    } finally {
      setIsCalculating(false);
    }
  };

  const addToCart = async () => {
    setIsAdding(true);
    setError('');
    try {
      if (product.type === 'parfum') {
        await addPerfume(product.id, quantity, { vente_gros: true });
      } else if (product.type === 'huile') {
        await addFinishedEssence(product.id, quantity, undefined, { vente_gros: true });
      } else {
        await addWholesaleEssenceFormat(product.id, quantity);
      }
      const cartError = useCartStore.getState().error;
      if (cartError) throw new Error(cartError);
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : (isEn ? 'Unable to add this item.' : 'Impossible d’ajouter cet article.'));
    } finally {
      setIsAdding(false);
    }
  };

  const image = product.image?.startsWith('http') ? product.image : product.image ? `${API_ROOT}${product.image}` : undefined;
  const totalPrice = calculation ? Number(calculation.total) : null;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition-colors hover:border-gold/30">
      <div className="relative aspect-[4/3] bg-black/20">
        {image ? (
          <AppImage src={image} alt={product.name} fill className="object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-gold/50">
            {product.type === 'format_essence' ? <Droplets size={36} /> : <Package size={36} />}
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full border border-gold/25 bg-background/90 px-2.5 py-1 text-[10px] font-semibold text-gold">
          {productTypeLabel(product.type, isEn)}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h2 className="line-clamp-2 text-sm font-semibold text-foreground">{product.name}</h2>
          {product.brand && <p className="mt-1 text-xs text-foreground/40">{product.brand}</p>}
          {product.volumeMl && product.type === 'format_essence' && (
            <p className="mt-1 text-xs text-foreground/45">{product.volumeMl.toLocaleString()} ml / {isEn ? 'container' : 'contenant'}</p>
          )}
        </div>
        <p className="text-sm font-bold text-gold">{formatPrice(product.price)}</p>
        {product.stock !== undefined && (
          <p className="text-[11px] text-foreground/40">
            {isEn ? 'Available' : 'Disponible'}: {product.stock}
            {product.type === 'format_essence' ? (isEn ? ' containers' : ' contenants') : ''}
          </p>
        )}
        <div className="mt-auto space-y-3">
          <label className="flex items-center justify-between gap-3 text-xs text-foreground/60">
            {isEn ? 'Quantity' : 'Quantité'}
            <input
              type="number"
              min={1}
              max={product.stock}
              value={quantity}
              onChange={event => {
                setQuantity(Math.max(1, Number(event.target.value) || 1));
                setCalculation(null);
                setError('');
              }}
              className="w-24 rounded-lg border border-white/10 bg-black/20 px-2.5 py-2 text-right text-sm text-foreground outline-none focus:border-gold/50"
            />
          </label>

          {calculation && (
            <div className="rounded-lg border border-gold/15 bg-gold/5 p-2.5 text-xs">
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

          {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void calculate()}
              disabled={isCalculating || isAdding}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 px-2 py-2.5 text-[11px] font-semibold text-foreground/65 transition-colors hover:border-gold/35 hover:text-gold disabled:opacity-50"
            >
              {isCalculating && <Loader2 size={12} className="animate-spin" />}
              {isEn ? 'Calculate' : 'Calculer'}
            </button>
            <button
              type="button"
              onClick={() => void addToCart()}
              disabled={isAdding || isCalculating}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gold px-2 py-2.5 text-[11px] font-bold text-black transition-colors hover:bg-gold/85 disabled:opacity-50"
            >
              {isAdding ? <Loader2 size={12} className="animate-spin" /> : <ShoppingBag size={12} />}
              {isEn ? 'Add' : 'Ajouter'}
            </button>
          </div>
        </div>
      </div>
    </article>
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
  const [activeType, setActiveType] = useState<WholesaleProductType | 'tous'>('tous');
  const [activeCategory, setActiveCategory] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchAllCatalogPages<Record<string, unknown>>(page => shopService.getPerfumes({ page, limit: 100 })),
      fetchAllCatalogPages<Record<string, unknown>>(page => shopService.getFinishedEssences({ page })),
      shopService.getWholesaleEssenceFormats({ actif: true }),
      shopService.getPerfumeCategories(),
      shopService.getWholesaleConfiguration(),
    ]).then(([perfumeData, oilData, formats, categoryData, config]) => {
      if (!active) return;
      setPerfumes(responseItems(perfumeData).map(toPerfume).filter((item): item is WholesaleProduct => item !== null));
      setOils(responseItems(oilData).map(toOil).filter((item): item is WholesaleProduct => item !== null));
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
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, activeType, bulkEssences, oils, perfumes, search]);

  const typeTabs: { id: WholesaleProductType | 'tous'; label: string }[] = [
    { id: 'tous', label: isEn ? 'All products' : 'Tous les produits' },
    { id: 'parfum', label: isEn ? 'Perfumes' : 'Parfums' },
    { id: 'huile', label: isEn ? 'Bottled oils' : 'Huiles conditionnées' },
    { id: 'format_essence', label: isEn ? 'Bulk essences' : 'Essences en vrac' },
  ];

  return (
    <main className="min-h-screen bg-background px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-col gap-5 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-gold">
              {isEn ? 'Professional catalogue' : 'Catalogue professionnel'}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-foreground sm:text-4xl">
              {isEn ? 'Wholesale shop' : 'Boutique grossiste'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-foreground/55">
              {isEn ? 'Browse perfumes, bottled oils and bulk essences with tiered pricing.' : 'Découvrez parfums, huiles conditionnées et essences en vrac avec leurs tarifs dégressifs.'}
            </p>
          </div>
          <Link href="/cart" className="inline-flex items-center justify-center gap-2 rounded-xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm font-semibold text-gold transition-colors hover:bg-gold/15">
            <ShoppingBag size={16} />
            {isEn ? 'View cart' : 'Voir le panier'}
          </Link>
        </header>

        {configuration && (
          <section className="grid gap-3 rounded-2xl border border-gold/20 bg-gold/[0.04] p-4 sm:grid-cols-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/40">{isEn ? 'Perfumes minimum' : 'Minimum parfums'}</p>
              <p className="mt-1 text-lg font-bold text-gold">{configuration.minimum_parfums} {isEn ? 'units' : 'unités'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/40">{isEn ? 'Bottled oils minimum' : 'Minimum huiles conditionnées'}</p>
              <p className="mt-1 text-lg font-bold text-gold">{configuration.minimum_huiles} {isEn ? 'bottles' : 'flacons'}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/40">{isEn ? 'Bulk essence minimum' : 'Minimum essences en vrac'}</p>
              <p className="mt-1 text-lg font-bold text-gold">{configuration.minimum_essences_ml.toLocaleString()} ml</p>
            </div>
          </section>
        )}

        <div className="space-y-4">
          <div className="flex gap-2 overflow-x-auto border-b border-white/10 pb-1">
            {typeTabs.map(tab => (
              <button
                type="button"
                key={tab.id}
                onClick={() => {
                  setActiveType(tab.id);
                  setActiveCategory(null);
                }}
                className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors ${
                  activeType === tab.id ? 'border-gold text-gold' : 'border-transparent text-foreground/50 hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeType === 'parfum' && categories.length > 0 && (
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

        <div className="flex w-full items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 sm:max-w-sm">
          <Search size={15} className="text-foreground/40" />
          <input
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder={isEn ? 'Search wholesale products…' : 'Rechercher dans le catalogue…'}
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-foreground/35"
          />
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20 text-gold" role="status"><Loader2 size={28} className="animate-spin" /></div>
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
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map(product => (
              <WholesaleProductCard key={`${product.type}-${product.id}`} product={product} isEn={isEn} />
            ))}
          </section>
        )}

        <footer className="border-t border-white/10 pt-5 text-xs text-foreground/40">
          {configuration?.autoriser_panier_mixte
            ? (isEn ? 'Wholesale and regular products may be combined in one cart.' : 'Les achats simples et en gros peuvent être combinés dans le même panier.')
            : (isEn ? 'Wholesale and regular products must be ordered separately.' : 'Les achats simples et en gros doivent être commandés séparément.')}
        </footer>
      </div>
    </main>
  );
}
