'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Loader2,
  RefreshCw,
  ArrowLeft,
  Sparkles,
  MapPin,
  Clock,
  Tag,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { productService } from '@/services/productService';
import { formatPrice } from '@/lib/utils';
import type { Product } from '@/types';

function getLowestFormatPrice(oil: Product): number {
  const activeVariants = (oil.produits_finis || []).filter(
    (pf) => pf.actif !== false && pf.prix_actuel > 0
  );
  if (activeVariants.length > 0) {
    return Math.min(...activeVariants.map((pf) => pf.prix_actuel));
  }
  return oil.price || 0;
}

async function fetchAllMotherBoutiqueOils(): Promise<Product[]> {
  const collected: Product[] = [];
  const seen = new Set<string>();

  const first = await productService.getEssencesAsProducts({
    page: 1,
    ordering: 'nom',
  });

  const addUnique = (items: Product[]) => {
    for (const item of items) {
      const key = String(item.essence_id ?? item.id);
      if (!seen.has(key)) {
        seen.add(key);
        collected.push(item);
      }
    }
  };

  if (Array.isArray(first)) {
    addUnique(first);
    return collected;
  }

  addUnique(first.results);
  const totalPages = Math.max(1, first.pages || 1);

  if (totalPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        productService.getEssencesAsProducts({
          page: i + 2,
          ordering: 'nom',
        })
      )
    );
    for (const res of restPages) {
      addUnique(Array.isArray(res) ? res : res.results);
    }
  }

  return collected;
}

const PAGE_SIZE = 100;

export default function TabletteOilsPage() {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');
  const [oils, setOils] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedOil, setSelectedOil] = useState<Product | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;
    fetchAllMotherBoutiqueOils()
      .then((items) => {
        if (!active) return;
        setOils(items);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError('Impossible de charger la liste des huiles disponibles.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshTick]);

  const handleRefresh = () => {
    setLoading(true);
    setError(null);
    setCurrentPage(1);
    setRefreshTick((t) => t + 1);
  };

  const filteredOils = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return oils;

    return oils.filter((oil) => {
      const haystack = [
        oil.name,
        oil.nom,
        oil.brand,
        oil.code_reference,
        oil.categorie,
        oil.description,
        ...(oil.famille_olfactive || []),
        ...(oil.notes?.top || []),
        ...(oil.notes?.middle || []),
        ...(oil.notes?.base || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [oils, search]);

  const totalPages = Math.max(1, Math.ceil(filteredOils.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedOils = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredOils.slice(start, start + PAGE_SIZE);
  }, [filteredOils, safePage]);

  const handlePageChange = (page: number) => {
    const next = Math.max(1, Math.min(page, totalPages));
    setCurrentPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      {/* Sticky Top Header & Search */}
      <header className="sticky top-0 z-30 w-full bg-background/95 backdrop-blur-md border-b border-foreground/10">
        <div className="w-full px-4 sm:px-6 py-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/dashboard/profile"
                className="p-2.5 rounded-xl border border-foreground/10 hover:bg-foreground/5 text-foreground/70 transition-colors shrink-0"
                title="Retour au profil"
              >
                <ArrowLeft size={18} />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Droplets size={18} className="text-gold shrink-0" />
                  <h1 className="text-lg sm:text-xl font-bold tracking-tight truncate">
                    Huiles Disponibles
                  </h1>
                </div>
                <p className="text-xs text-foreground/50">
                  Boutique mère ·{' '}
                  {loading
                    ? 'Chargement...'
                    : `${filteredOils.length} huile${
                        filteredOils.length > 1 ? 's' : ''
                      } disponible${filteredOils.length > 1 ? 's' : ''}`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-foreground/10 text-xs font-semibold text-foreground/75 hover:bg-foreground/5 transition-colors disabled:opacity-50 shrink-0"
            >
              <RefreshCw
                size={15}
                className={loading ? 'animate-spin text-gold' : ''}
              />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
          </div>

          {/* Full-width Search Bar */}
          <div className="relative w-full">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-foreground/40 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Rechercher une huile par nom, marque, note ou famille..."
              className="w-full bg-foreground/5 border border-foreground/10 rounded-2xl pl-11 pr-11 py-3.5 text-base text-foreground placeholder:text-foreground/35 outline-none focus:border-gold transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCurrentPage(1);
                }}
                aria-label="Effacer la recherche"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-foreground/45 hover:text-foreground hover:bg-foreground/10 transition-colors"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Full-width Vertical List */}
      <main className="flex-1 w-full">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3 text-foreground/50">
            <Loader2 size={28} className="animate-spin text-gold" />
            <p className="text-sm">Chargement des huiles disponibles...</p>
          </div>
        ) : error ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm text-red-400">{error}</p>
            <button
              type="button"
              onClick={handleRefresh}
              className="px-4 py-2 rounded-xl bg-gold text-black text-xs font-semibold"
            >
              Réessayer
            </button>
          </div>
        ) : filteredOils.length === 0 ? (
          <div className="py-20 px-6 text-center text-foreground/45">
            <p className="text-base font-medium">
              {search
                ? `Aucune huile trouvée pour « ${search} »`
                : 'Aucune huile disponible actuellement.'}
            </p>
          </div>
        ) : (
          <>
            <ul className="w-full px-4 sm:px-6 py-4 space-y-2">
              {paginatedOils.map((oil) => {
              const families = oil.famille_olfactive || [];
              const minPrice = getLowestFormatPrice(oil);
              return (
                <li key={oil.id} className="w-full">
                  <button
                    type="button"
                    onClick={() => setSelectedOil(oil)}
                    className="w-full text-left px-4 sm:px-5 py-4 rounded-lg border border-foreground/10 bg-foreground/[0.015] flex items-center justify-between gap-4 hover:bg-foreground/[0.04] hover:border-gold/30 active:bg-foreground/[0.08] transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-base sm:text-lg font-semibold text-foreground">
                          {oil.name}
                        </span>
                        {oil.code_reference && (
                          <span className="text-[11px] font-mono text-gold bg-gold/10 border border-gold/20 px-2 py-0.5 rounded">
                            {oil.code_reference}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap text-xs text-foreground/55">
                        {oil.brand && <span>{oil.brand}</span>}
                        {oil.genre_cible && (
                          <>
                            <span>·</span>
                            <span className="capitalize">{oil.genre_cible}</span>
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
                      <ChevronRight
                        size={20}
                        className="text-foreground/30 shrink-0"
                      />
                    </div>
                  </button>
                </li>
              );
            })}
            </ul>

            {totalPages > 1 && (
              <div className="px-4 sm:px-6 pb-8 pt-2 flex items-center justify-between gap-4 border-t border-foreground/10">
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage <= 1}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-foreground/10 text-xs font-semibold text-foreground/75 hover:bg-foreground/5 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft size={16} />
                  {isEn ? 'Previous' : 'Précédent'}
                </button>
                <span className="text-xs font-medium text-foreground/60 tabular-nums">
                  {isEn
                    ? `Page ${safePage} of ${totalPages}`
                    : `Page ${safePage} sur ${totalPages}`}
                </span>
                <button
                  type="button"
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage >= totalPages}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-foreground/10 text-xs font-semibold text-foreground/75 hover:bg-foreground/5 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  {isEn ? 'Next' : 'Suivant'}
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Oil Detail Modal */}
      {selectedOil && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedOil(null)}
        >
          <div
            className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl bg-background border border-foreground/15 shadow-2xl p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-foreground/10 pb-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-bold text-foreground">
                    {selectedOil.name}
                  </h2>
                  {selectedOil.code_reference && (
                    <span className="text-xs font-mono text-gold bg-gold/10 border border-gold/20 px-2 py-0.5 rounded">
                      {selectedOil.code_reference}
                    </span>
                  )}
                </div>
                <p className="text-xs text-foreground/55">
                  {selectedOil.brand}
                  {selectedOil.genre_cible
                    ? ` · ${selectedOil.genre_cible}`
                    : ''}
                  {selectedOil.intensite ? ` · Intensité ${selectedOil.intensite}` : ''}
                </p>
                {getLowestFormatPrice(selectedOil) > 0 && (
                  <p className="text-sm font-semibold text-gold tabular-nums pt-0.5">
                    {isEn ? 'From ' : 'À partir de '}
                    {formatPrice(getLowestFormatPrice(selectedOil))}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedOil(null)}
                aria-label="Fermer"
                className="p-2 rounded-xl border border-foreground/10 text-foreground/60 hover:text-foreground hover:bg-foreground/5 transition-colors shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            {/* Description */}
            {(selectedOil.description_longue || selectedOil.description) && (
              <div className="space-y-1.5">
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-foreground/45">
                  Description
                </h3>
                <p className="text-sm text-foreground/80 leading-relaxed whitespace-pre-line">
                  {selectedOil.description_longue || selectedOil.description}
                </p>
              </div>
            )}

            {/* Available Formats */}
            {(() => {
              const availableFormats = (selectedOil.produits_finis || [])
                .filter((pf) => pf.actif !== false && pf.stock_disponible > 0)
                .sort((a, b) => a.taille_ml - b.taille_ml);
              if (availableFormats.length === 0) return null;
              return (
                <div className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-widest text-foreground/45">
                    {isEn ? 'Available Formats' : 'Formats disponibles'}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {availableFormats.map((pf) => {
                      const promoOld = pf.prix_promotionnel
                        ? parseFloat(pf.prix_promotionnel)
                        : 0;
                      const hasDiscount = promoOld > pf.prix_actuel;
                      return (
                        <div
                          key={pf.id}
                          className="rounded-lg border border-foreground/10 bg-foreground/[0.02] px-3 py-2.5 flex flex-col gap-0.5"
                        >
                          <span className="text-xs font-bold text-foreground">
                            {pf.taille_ml} ml
                          </span>
                          <div className="flex items-baseline gap-1.5 flex-wrap">
                            <span className="text-xs font-semibold text-gold tabular-nums">
                              {formatPrice(pf.prix_actuel)}
                            </span>
                            {hasDiscount && (
                              <span className="text-[10px] text-foreground/40 line-through tabular-nums">
                                {formatPrice(promoOld)}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Olfactory Families */}
            {selectedOil.famille_olfactive &&
              selectedOil.famille_olfactive.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-widest text-foreground/45 flex items-center gap-1.5">
                    <Tag size={12} className="text-gold" />
                    Familles olfactives
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedOil.famille_olfactive.map((fam) => (
                      <span
                        key={fam}
                        className="px-2.5 py-1 rounded-full bg-gold/10 border border-gold/25 text-xs font-medium text-gold"
                      >
                        {fam}
                      </span>
                    ))}
                  </div>
                </div>
              )}

            {/* Olfactory Notes */}
            {selectedOil.notes &&
              (selectedOil.notes.top?.length ||
                selectedOil.notes.middle?.length ||
                selectedOil.notes.base?.length) && (
                <div className="space-y-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.02] p-4">
                  <h3 className="text-[11px] font-bold uppercase tracking-widest text-foreground/45 flex items-center gap-1.5">
                    <Sparkles size={12} className="text-gold" />
                    Pyramide olfactive
                  </h3>
                  <div className="space-y-2 text-xs">
                    {selectedOil.notes.top && selectedOil.notes.top.length > 0 && (
                      <div>
                        <span className="font-semibold text-foreground/60">
                          Notes de tête :{' '}
                        </span>
                        <span className="text-foreground/85">
                          {selectedOil.notes.top.join(', ')}
                        </span>
                      </div>
                    )}
                    {selectedOil.notes.middle &&
                      selectedOil.notes.middle.length > 0 && (
                        <div>
                          <span className="font-semibold text-foreground/60">
                            Notes de cœur :{' '}
                          </span>
                          <span className="text-foreground/85">
                            {selectedOil.notes.middle.join(', ')}
                          </span>
                        </div>
                      )}
                    {selectedOil.notes.base &&
                      selectedOil.notes.base.length > 0 && (
                        <div>
                          <span className="font-semibold text-foreground/60">
                            Notes de fond :{' '}
                          </span>
                          <span className="text-foreground/85">
                            {selectedOil.notes.base.join(', ')}
                          </span>
                        </div>
                      )}
                  </div>
                </div>
              )}

            {/* Additional Attributes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {selectedOil.origine_pays && (
                <div className="rounded-xl border border-foreground/10 p-3 flex items-center gap-2.5">
                  <MapPin size={15} className="text-gold shrink-0" />
                  <div>
                    <p className="text-foreground/45 text-[10px] uppercase font-bold">
                      Origine
                    </p>
                    <p className="font-medium text-foreground">
                      {selectedOil.origine_pays}
                    </p>
                  </div>
                </div>
              )}
              {selectedOil.duree && (
                <div className="rounded-xl border border-foreground/10 p-3 flex items-center gap-2.5">
                  <Clock size={15} className="text-gold shrink-0" />
                  <div>
                    <p className="text-foreground/45 text-[10px] uppercase font-bold">
                      Tenue
                    </p>
                    <p className="font-medium text-foreground">
                      {selectedOil.duree}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {((selectedOil.saisons_compatibles?.length ?? 0) > 0 ||
              (selectedOil.occasions?.length ?? 0) > 0 ||
              (selectedOil.humeurs_compatibles?.length ?? 0) > 0) && (
              <div className="space-y-2 text-xs text-foreground/70 border-t border-foreground/10 pt-3">
                {selectedOil.saisons_compatibles &&
                  selectedOil.saisons_compatibles.length > 0 && (
                    <p>
                      <span className="font-semibold text-foreground/50">
                        Saisons :{' '}
                      </span>
                      {selectedOil.saisons_compatibles.join(', ')}
                    </p>
                  )}
                {selectedOil.occasions && selectedOil.occasions.length > 0 && (
                  <p>
                    <span className="font-semibold text-foreground/50">
                      Occasions :{' '}
                    </span>
                    {selectedOil.occasions.join(', ')}
                  </p>
                )}
                {selectedOil.humeurs_compatibles &&
                  selectedOil.humeurs_compatibles.length > 0 && (
                    <p>
                      <span className="font-semibold text-foreground/50">
                        Humeurs :{' '}
                      </span>
                      {selectedOil.humeurs_compatibles.join(', ')}
                    </p>
                  )}
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setSelectedOil(null)}
                className="w-full py-3 rounded-xl bg-gold text-black text-sm font-bold hover:bg-gold/90 transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
