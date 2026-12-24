'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, Plus, RefreshCw, Save, Trash2, Edit2, Settings2, Search } from 'lucide-react';
import { shopService, labService, type WholesaleConfiguration, type WholesaleEssenceFormat, type WholesalePriceTier } from '@/services/apiService';
import type { Essence } from '@/types';
import { SlideOver } from '@/components/ui/SlideOver';
import { TablePagination } from '@/components/admin/TablePagination';
import { InlineCell } from '@/components/admin/InlineCell';
import { useToastStore } from '@/store/useToastStore';
import { useTranslation } from 'react-i18next';
import { extractCatalogMeta, fetchAllCatalogPages } from '@/lib/catalogUtils';
import { extractApiError } from '@/lib/apiError';

type WholesaleType = WholesalePriceTier['type_produit'];
type AdminProductOption = {
  id: number;
  label: string;
  currentPrice?: number;
  purchasePrice?: number;
  stock?: number;
  volumeMl?: number;
  essenceId?: number;
  brand?: string;
};
type FormatForm = {
  essence: string;
  nom: string;
  volume_ml: string;
  prix_unitaire: string;
  marge_minimale_pct: string;
  actif: boolean;
};
type TierForm = {
  quantite_min: string;
  prix_unitaire: string;
  marge_minimale_pct: string;
  actif: boolean;
};

type PerfumeCategoryOption = {
  id: number;
  label: string;
};

const emptyFormatForm: FormatForm = {
  essence: '',
  nom: '',
  volume_ml: '',
  prix_unitaire: '',
  marge_minimale_pct: '20.00',
  actif: true,
};
const emptyTierForm: TierForm = {
  quantite_min: '',
  prix_unitaire: '',
  marge_minimale_pct: '20.00',
  actif: true,
};
const productPageSize = 50;

function records(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object');
  if (!value || typeof value !== 'object') return [];
  const data = value as Record<string, unknown>;
  const result = data.results ?? data.resultats;
  return Array.isArray(result) ? result.filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object') : [];
}

function toOptions(value: unknown, fallbackName: (record: Record<string, unknown>) => string): AdminProductOption[] {
  return records(value)
    .map(record => {
      const essence = record.essence_details && typeof record.essence_details === 'object'
        ? record.essence_details as Record<string, unknown>
        : record.essence && typeof record.essence === 'object'
          ? record.essence as Record<string, unknown>
          : {};
      return {
        id: Number(record.id),
        label: fallbackName(record),
        currentPrice: readPrice(record.prix_actuel, record.prix_promotionnel, record.prix_unitaire, record.prix),
        purchasePrice: readPrice(record.prix_achat, record.cout_achat, record.cout_unitaire, essence.prix_achat, essence.cout_achat),
        stock: readPrice(record.stock_quantite, record.stock_disponible, record.stock_disponible_ml),
        volumeMl: readPrice(record.volume_ml, record.taille_ml),
      };
    })
    .filter(option => Number.isInteger(option.id) && option.id > 0 && option.label);
}

function unwrapEssenceName(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return String(record.nom ?? '');
  }
  return '';
}

function readPrice(...values: unknown[]): number | undefined {
  for (const value of values) {
    if (value === null || value === undefined || value === '') continue;
    const price = Number(value);
    if (Number.isFinite(price)) return price;
  }
  return undefined;
}

function normalizeEligibleCategoryIds(categories: WholesaleConfiguration['categories_parfum_eligibles']): number[] {
  return (categories ?? [])
    .map(category => typeof category === 'number' ? category : category.id)
    .filter((id): id is number => Number.isInteger(id) && id > 0);
}

function formatPrice(value: string | number) {
  return `${Number(value).toLocaleString('fr-FR')} FCFA`;
}

export default function WholesaleAdminPage() {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en') ?? false;
  const addToast = useToastStore(state => state.addToast);
  const [configuration, setConfiguration] = useState<WholesaleConfiguration | null>(null);
  const [perfumeCategories, setPerfumeCategories] = useState<PerfumeCategoryOption[]>([]);
  const [formats, setFormats] = useState<WholesaleEssenceFormat[]>([]);
  const [essences, setEssences] = useState<Essence[]>([]);
  const [products, setProducts] = useState<Record<WholesaleType, AdminProductOption[]>>({
    parfum: [],
    huile: [],
    format_essence: [],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isSavingConfiguration, setIsSavingConfiguration] = useState(false);
  const [activeSection, setActiveSection] = useState<'formats' | 'tiers'>('formats');
  const [selectedType, setSelectedType] = useState<WholesaleType>('parfum');
  const [productSearch, setProductSearch] = useState('');
  const [debouncedProductSearch, setDebouncedProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [productPage, setProductPage] = useState(1);
  const [productTotalItems, setProductTotalItems] = useState(0);
  const [productTotalPages, setProductTotalPages] = useState(1);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [productLoadError, setProductLoadError] = useState(false);
  const [tiers, setTiers] = useState<WholesalePriceTier[]>([]);
  const [tiersLoading, setTiersLoading] = useState(false);
  const [isFormatModalOpen, setIsFormatModalOpen] = useState(false);
  const [editingFormat, setEditingFormat] = useState<WholesaleEssenceFormat | null>(null);
  const [formatForm, setFormatForm] = useState<FormatForm>(emptyFormatForm);
  const [formatError, setFormatError] = useState('');
  const [isSavingFormat, setIsSavingFormat] = useState(false);
  const [isLoadingEssences, setIsLoadingEssences] = useState(false);
  const [essencesLoadError, setEssencesLoadError] = useState('');
  const [isTierModalOpen, setIsTierModalOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<WholesalePriceTier | null>(null);
  const [tierForm, setTierForm] = useState<TierForm>(emptyTierForm);
  const [tierError, setTierError] = useState('');
  const [isSavingTier, setIsSavingTier] = useState(false);
  const [essencePurchaseCostPerMl, setEssencePurchaseCostPerMl] = useState<number | null>(null);
  const [essencePurchaseCostLoading, setEssencePurchaseCostLoading] = useState(false);
  const [essencePurchaseCostError, setEssencePurchaseCostError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextSearch = productSearch.trim();
      if (nextSearch === debouncedProductSearch) return;
      setDebouncedProductSearch(nextSearch);
      setProductPage(1);
      setSelectedProductId('');
      setTiers([]);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [debouncedProductSearch, productSearch]);

  useEffect(() => {
    let active = true;
    Promise.all([
      shopService.getWholesaleConfiguration(),
      shopService.getWholesaleEssenceFormats({ actif: true }),
      shopService.getWholesaleEssenceFormats({ actif: false }),
      shopService.getPerfumeCategories(),
    ]).then(([config, activeFormats, inactiveFormats, categoryData]) => {
      if (!active) return;
      const allFormats = [...activeFormats, ...inactiveFormats]
        .filter((format, index, list) => list.findIndex(item => item.id === format.id) === index);
      setConfiguration({
        ...config,
        categories_parfum_eligibles: normalizeEligibleCategoryIds(config.categories_parfum_eligibles),
      });
      const categoryRows = Array.isArray(categoryData)
        ? categoryData
        : records(categoryData);
      setPerfumeCategories(categoryRows
        .map(category => ({
          id: Number(category.id),
          label: String(category.nom ?? category.name ?? ''),
        }))
        .filter(category => Number.isInteger(category.id) && category.id > 0 && category.label));
      setFormats(allFormats);
      const formatOptions = allFormats.map(format => ({
        id: format.id,
        label: `${format.nom || format.essence_nom} - ${format.volume_ml} ml`,
        currentPrice: Number(format.prix_unitaire),
        stock: Number(format.stock_disponible_ml),
        volumeMl: format.volume_ml,
        essenceId: format.essence,
        brand: format.essence_nom,
      }));
      setProducts(previous => ({ ...previous, format_essence: formatOptions }));
      setSelectedProductId('');
    }).catch(() => {
      if (active) {
        setLoadError(true);
        addToast(isEn ? 'Unable to load wholesale settings.' : 'Impossible de charger la configuration de gros.', 'error');
      }
    }).finally(() => {
      if (active) setIsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [addToast, isEn]);

  useEffect(() => {
    if (!isFormatModalOpen || essences.length > 0) return;

    let active = true;
    labService.getEssences()
      .then(data => {
        if (!active) return;
        setEssences(data);
        setEssencesLoadError('');
        setFormatForm(previous => ({
          ...previous,
          essence: previous.essence || String(data[0]?.id ?? ''),
        }));
        setIsLoadingEssences(false);
      })
      .catch(error => {
        if (!active) return;
        const message = extractApiError(error, isEn ? 'Unable to load essences.' : 'Impossible de charger les essences.');
        setEssencesLoadError(message);
        setIsLoadingEssences(false);
        addToast(message, 'error');
      });

    return () => {
      active = false;
    };
  }, [addToast, essences.length, isEn, isFormatModalOpen]);

  useEffect(() => {
    if (activeSection !== 'tiers' || selectedType === 'format_essence') return;

    let active = true;
    const fetchProducts = selectedType === 'parfum'
      ? shopService.getPerfumes({ page: productPage, limit: productPageSize, search: debouncedProductSearch || undefined })
      : shopService.getFinishedEssences({ page: productPage, limit: productPageSize, search: debouncedProductSearch || undefined });

    fetchProducts.then(data => {
      if (!active) return;
      const { items, total, pages } = extractCatalogMeta<Record<string, unknown>>(data);
      const options = selectedType === 'parfum'
        ? toOptions(items, item => String(item.nom ?? item.name ?? ''))
        : toOptions(items, item =>
            `${String(item.essence_nom ?? unwrapEssenceName(item.essence_details ?? item.essence))} - ${item.taille_ml ?? ''} ml`
          );
      setProducts(previous => ({ ...previous, [selectedType]: options }));
      setProductTotalItems(total);
      setProductTotalPages(pages);
    }).catch(error => {
      if (!active) return;
      setProducts(previous => ({ ...previous, [selectedType]: [] }));
      setProductTotalItems(0);
      setProductTotalPages(1);
      setProductLoadError(true);
      addToast(extractApiError(error, isEn ? 'Unable to load products.' : 'Impossible de charger les produits.'), 'error');
    }).finally(() => {
      if (active) setIsLoadingProducts(false);
    });

    return () => {
      active = false;
    };
  }, [activeSection, addToast, debouncedProductSearch, isEn, productPage, selectedType]);

  useEffect(() => {
    if (!selectedProductId) return;
    let active = true;
    shopService.getWholesalePriceTiers({
      type_produit: selectedType,
      produit_id: Number(selectedProductId),
    }).then(data => {
      if (active) setTiers(data);
    }).catch(() => {
      if (active) {
        setTiers([]);
        addToast(isEn ? 'Unable to load price tiers.' : 'Impossible de charger les paliers de prix.', 'error');
      }
    }).finally(() => {
      if (active) setTiersLoading(false);
    });
    return () => {
      active = false;
    };
  }, [addToast, isEn, selectedProductId, selectedType]);

  const currentProducts = products[selectedType];
  const matchingProducts = useMemo(
    () => selectedType === 'format_essence' && debouncedProductSearch
      ? currentProducts.filter(product =>
          `${product.label} ${product.brand ?? ''}`.toLocaleLowerCase().includes(debouncedProductSearch.toLocaleLowerCase())
        )
      : currentProducts,
    [currentProducts, debouncedProductSearch, selectedType]
  );
  const currentProductTotalItems = selectedType === 'format_essence' ? matchingProducts.length : productTotalItems;
  const currentProductTotalPages = selectedType === 'format_essence'
    ? Math.max(1, Math.ceil(matchingProducts.length / productPageSize))
    : productTotalPages;
  const visibleProducts = useMemo(
    () => selectedType === 'format_essence'
      ? matchingProducts.slice((productPage - 1) * productPageSize, productPage * productPageSize)
      : matchingProducts,
    [matchingProducts, productPage, selectedType]
  );
  const selectedProduct = useMemo(
    () => matchingProducts.find(product => String(product.id) === selectedProductId),
    [matchingProducts, selectedProductId]
  );
  const selectProductType = (type: WholesaleType) => {
    if (type === selectedType) return;
    setSelectedType(type);
    setSelectedProductId('');
    setProductPage(1);
    setProductTotalItems(0);
    setProductTotalPages(1);
    setProductLoadError(false);
    setIsLoadingProducts(type !== 'format_essence');
    setTiers([]);
    setTiersLoading(false);
  };
  const changeProductPage = (page: number) => {
    setProductPage(page);
    setSelectedProductId('');
    setTiers([]);
    setTiersLoading(false);
    setProductLoadError(false);
    setIsLoadingProducts(selectedType !== 'format_essence');
  };
  const openTierSection = () => {
    if (activeSection === 'tiers') return;
    setActiveSection('tiers');
    setProductPage(1);
    setSelectedProductId('');
    setTiers([]);
    setTiersLoading(false);
    setProductLoadError(false);
    setIsLoadingProducts(selectedType !== 'format_essence');
  };
  const selectProduct = (product: AdminProductOption) => {
    setSelectedProductId(String(product.id));
    setTiers([]);
    setTiersLoading(true);
  };
  const selectedFormatEssenceId = isFormatModalOpen
    ? Number(formatForm.essence)
    : isTierModalOpen && selectedType === 'format_essence'
      ? selectedProduct?.essenceId ?? 0
      : 0;
  const selectedEssence = essences.find(essence => String(essence.id) === formatForm.essence);

  useEffect(() => {
    if (!selectedFormatEssenceId) return;

    let active = true;
    fetchAllCatalogPages<Record<string, unknown>>(page =>
      labService.getLotsEssence({ essence: selectedFormatEssenceId, actif: true, page })
    )
      .then(lots => {
        if (!active) return;
        const costedLots = lots.map(lot => ({
          unitCost: Number(lot.prix_achat_par_ml),
          stock: Number(lot.stock_ml),
        })).filter(lot => Number.isFinite(lot.unitCost) && lot.unitCost >= 0 && Number.isFinite(lot.stock) && lot.stock > 0);
        const totalStock = costedLots.reduce((total, lot) => total + lot.stock, 0);
        const weightedCost = totalStock > 0
          ? costedLots.reduce((total, lot) => total + lot.unitCost * lot.stock, 0) / totalStock
          : null;
        setEssencePurchaseCostPerMl(weightedCost);
      })
      .catch(error => {
        if (active) {
          setEssencePurchaseCostError(extractApiError(error, isEn ? 'Purchase cost could not be loaded.' : 'Le coût d’achat n’a pas pu être chargé.'));
        }
      })
      .finally(() => {
        if (active) setEssencePurchaseCostLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isEn, selectedFormatEssenceId]);

  const saveConfiguration = async () => {
    if (!configuration) return;
    setIsSavingConfiguration(true);
    try {
      const { minimum_parfums, minimum_huiles, minimum_essences_ml, autoriser_panier_mixte, categories_parfum_eligibles } = configuration;
      const eligibleCategoryIdList = (categories_parfum_eligibles ?? [])
        .map(category => typeof category === 'number' ? category : category.id)
        .filter(id => Number.isInteger(id) && id > 0);
      const updated = await shopService.updateWholesaleConfiguration({
        minimum_parfums,
        minimum_huiles,
        minimum_essences_ml,
        autoriser_panier_mixte,
        categories_parfum_eligibles: eligibleCategoryIdList,
      });
      setConfiguration({
        ...updated,
        categories_parfum_eligibles: normalizeEligibleCategoryIds(updated.categories_parfum_eligibles),
      });
      addToast(isEn ? 'Wholesale rules saved.' : 'Règles de vente en gros enregistrées.', 'success');
    } catch (error) {
      addToast(extractApiError(error, isEn ? 'Unable to save wholesale rules.' : 'Impossible d’enregistrer les règles de gros.'), 'error');
    } finally {
      setIsSavingConfiguration(false);
    }
  };

  const closeFormatModal = () => {
    setIsFormatModalOpen(false);
    setEditingFormat(null);
    setFormatForm(emptyFormatForm);
    setFormatError('');
    setIsLoadingEssences(false);
    setEssencePurchaseCostPerMl(null);
    setEssencePurchaseCostError('');
    setEssencePurchaseCostLoading(false);
  };

  const openNewFormat = () => {
    setIsLoadingEssences(essences.length === 0);
    setEssencesLoadError('');
    setEditingFormat(null);
    setFormatForm({ ...emptyFormatForm, essence: essences[0] ? String(essences[0].id) : '' });
    setFormatError('');
    setEssencePurchaseCostPerMl(null);
    setEssencePurchaseCostError('');
    setEssencePurchaseCostLoading(Boolean(essences[0]));
    setIsFormatModalOpen(true);
  };

  const openEditFormat = (format: WholesaleEssenceFormat) => {
    setIsLoadingEssences(essences.length === 0);
    setEssencesLoadError('');
    setEditingFormat(format);
    setFormatForm({
      essence: String(format.essence),
      nom: format.nom || '',
      volume_ml: String(format.volume_ml),
      prix_unitaire: format.prix_unitaire,
      marge_minimale_pct: format.marge_minimale_pct,
      actif: format.actif,
    });
    setFormatError('');
    setEssencePurchaseCostPerMl(null);
    setEssencePurchaseCostError('');
    setEssencePurchaseCostLoading(true);
    setIsFormatModalOpen(true);
  };

  const saveFormat = async () => {
    const payload = {
      essence: Number(formatForm.essence),
      nom: formatForm.nom.trim(),
      volume_ml: Number(formatForm.volume_ml),
      prix_unitaire: formatForm.prix_unitaire,
      marge_minimale_pct: formatForm.marge_minimale_pct,
      actif: formatForm.actif,
    };
    if (!payload.essence || !Number.isInteger(payload.volume_ml) || payload.volume_ml <= 0 || !payload.prix_unitaire.trim()) {
      setFormatError(isEn ? 'Select an essence, volume and unit price.' : 'Sélectionnez une essence, un volume et un prix unitaire.');
      return;
    }
    setIsSavingFormat(true);
    setFormatError('');
    try {
      if (editingFormat) {
        const updated = await shopService.updateWholesaleEssenceFormat(editingFormat.id, payload);
        setFormats(previous => previous.map(format => format.id === updated.id ? updated : format));
        setProducts(previous => ({
          ...previous,
          format_essence: previous.format_essence.map(product => product.id === updated.id
            ? {
                ...product,
                label: `${updated.nom || updated.essence_nom} - ${updated.volume_ml} ml`,
                currentPrice: Number(updated.prix_unitaire),
                stock: Number(updated.stock_disponible_ml),
                volumeMl: updated.volume_ml,
                essenceId: updated.essence,
              }
            : product),
        }));
      } else {
        const created = await shopService.createWholesaleEssenceFormat(payload);
        setFormats(previous => [...previous, created]);
        setProducts(previous => ({
          ...previous,
          format_essence: [...previous.format_essence, {
            id: created.id,
            label: `${created.nom || created.essence_nom} - ${created.volume_ml} ml`,
            currentPrice: Number(created.prix_unitaire),
            stock: Number(created.stock_disponible_ml),
            volumeMl: created.volume_ml,
            essenceId: created.essence,
          }],
        }));
      }
      closeFormatModal();
      addToast(isEn ? 'Essence format saved.' : 'Format d’essence enregistré.', 'success');
    } catch (error) {
      const message = extractApiError(error, isEn ? 'The format could not be saved. Check stock and margin requirements.' : 'Le format n’a pas pu être enregistré. Vérifiez le stock et la marge minimale.');
      setFormatError(message);
      addToast(message, 'error');
    } finally {
      setIsSavingFormat(false);
    }
  };

  const deleteFormat = async (format: WholesaleEssenceFormat) => {
    if (!window.confirm(isEn ? `Delete ${format.nom || format.essence_nom}?` : `Supprimer ${format.nom || format.essence_nom} ?`)) return;
    try {
      await shopService.deleteWholesaleEssenceFormat(format.id);
      setFormats(previous => previous.filter(item => item.id !== format.id));
      setProducts(previous => ({
        ...previous,
        format_essence: previous.format_essence.filter(item => item.id !== format.id),
      }));
      if (selectedType === 'format_essence' && selectedProductId === String(format.id)) {
        setSelectedProductId('');
      }
      addToast(isEn ? 'Format deleted.' : 'Format supprimé.', 'success');
    } catch {
      addToast(isEn ? 'Unable to delete format. It may be used by a cart or order.' : 'Impossible de supprimer le format. Il est peut-être utilisé dans un panier ou une commande.', 'error');
    }
  };

  const closeTierModal = () => {
    setIsTierModalOpen(false);
    setEditingTier(null);
    setTierForm(emptyTierForm);
    setTierError('');
    setEssencePurchaseCostPerMl(null);
    setEssencePurchaseCostError('');
    setEssencePurchaseCostLoading(false);
  };

  const openNewTier = () => {
    if (!configuration) return;
    setEditingTier(null);
    const minimumQuantity = selectedType === 'parfum'
      ? configuration.minimum_parfums
      : selectedType === 'huile'
        ? configuration.minimum_huiles
        : Math.ceil(configuration.minimum_essences_ml / Math.max(1, selectedProduct?.volumeMl ?? 1));
    setTierForm({ ...emptyTierForm, quantite_min: String(minimumQuantity) });
    setTierError('');
    setEssencePurchaseCostPerMl(null);
    setEssencePurchaseCostError('');
    setEssencePurchaseCostLoading(Boolean(selectedType === 'format_essence' && selectedProduct?.essenceId));
    setIsTierModalOpen(true);
  };

  const saveTier = async () => {
    const quantiteMin = Number(tierForm.quantite_min);
    if (!selectedProductId || !Number.isInteger(quantiteMin) || quantiteMin < 1 || !tierForm.prix_unitaire.trim()) {
      setTierError(isEn ? 'Enter a minimum quantity and unit price.' : 'Saisissez une quantité minimale et un prix unitaire.');
      return;
    }
    setIsSavingTier(true);
    setTierError('');
    try {
      if (editingTier) {
        const updated = await shopService.updateWholesalePriceTier(editingTier.id, {
          quantite_min: quantiteMin,
          prix_unitaire: tierForm.prix_unitaire,
          marge_minimale_pct: tierForm.marge_minimale_pct,
          actif: tierForm.actif,
        });
        setTiers(previous => previous.map(tier => tier.id === updated.id ? updated : tier));
      } else {
        const created = await shopService.createWholesalePriceTier({
          type_produit: selectedType,
          produit_id: Number(selectedProductId),
          quantite_min: quantiteMin,
          prix_unitaire: tierForm.prix_unitaire,
          marge_minimale_pct: tierForm.marge_minimale_pct,
          actif: tierForm.actif,
        });
        setTiers(previous => [...previous, created].sort((a, b) => a.quantite_min - b.quantite_min));
      }
      closeTierModal();
      addToast(isEn ? 'Price tier saved.' : 'Palier de prix enregistré.', 'success');
    } catch (error) {
      const message = extractApiError(error, isEn ? 'The tier could not be saved. Check margin and price order.' : 'Le palier n’a pas pu être enregistré. Vérifiez la marge et la progression des prix.');
      setTierError(message);
      addToast(message, 'error');
    } finally {
      setIsSavingTier(false);
    }
  };

  const deleteTier = async (tier: WholesalePriceTier) => {
    if (!window.confirm(isEn ? 'Delete this price tier?' : 'Supprimer ce palier de prix ?')) return;
    try {
      await shopService.deleteWholesalePriceTier(tier.id);
      setTiers(previous => previous.filter(item => item.id !== tier.id));
      addToast(isEn ? 'Price tier deleted.' : 'Palier supprimé.', 'success');
    } catch {
      addToast(isEn ? 'Unable to delete price tier.' : 'Impossible de supprimer le palier.', 'error');
    }
  };

  const patchTier = async (
    tier: WholesalePriceTier,
    field: 'quantite_min' | 'prix_unitaire' | 'marge_minimale_pct',
    value: string
  ) => {
    try {
      const payload: Partial<Pick<WholesalePriceTier, 'quantite_min' | 'prix_unitaire' | 'marge_minimale_pct'>> =
        field === 'quantite_min'
          ? { quantite_min: Number(value) }
          : { [field]: value };
      const updated = await shopService.updateWholesalePriceTier(tier.id, payload);
      setTiers(previous => previous.map(item => item.id === updated.id ? updated : item)
        .sort((a, b) => a.quantite_min - b.quantite_min));
      addToast(isEn ? 'Price tier updated.' : 'Palier mis à jour.', 'success');
    } catch (error) {
      addToast(extractApiError(error, isEn ? 'Unable to update price tier.' : 'Impossible de mettre à jour le palier.'), 'error');
    }
  };

  const typeLabel = (type: WholesaleType) => type === 'parfum'
    ? (isEn ? 'Perfume' : 'Parfum')
    : type === 'huile'
      ? (isEn ? 'Perfume oil' : 'Huile de parfum')
      : (isEn ? 'Essence' : 'Essence');

  const inputClass = 'w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-foreground outline-none focus:border-gold/50';

  if (isLoading) {
    return <div className="flex min-h-[50vh] items-center justify-center text-gold" role="status"><Loader2 size={30} className="animate-spin" /></div>;
  }

  if (loadError || !configuration) {
    return (
      <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-8 text-center">
        <AlertCircle size={24} className="mx-auto text-red-400" />
        <p className="mt-3 text-sm text-red-300">{isEn ? 'Wholesale settings could not be loaded.' : 'La configuration de gros n’a pas pu être chargée.'}</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-gold">
          <RefreshCw size={13} />{isEn ? 'Reload' : 'Recharger'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-white/10 pb-4">
        <h1 className="text-xl font-semibold text-foreground">{isEn ? 'Wholesale sales' : 'Ventes en gros'}</h1>
        <p className="mt-1 text-sm text-foreground/45">
          {isEn ? 'Configure minimums, bulk formats and decreasing price tiers.' : 'Configurez les minimums, les formats en vrac et les paliers de prix dégressifs.'}
        </p>
      </header>

      <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <div className="mb-5 flex items-center gap-2">
          <Settings2 size={17} className="text-gold" />
          <h2 className="text-sm font-semibold text-foreground">{isEn ? 'Global rules' : 'Règles globales'}</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {([
            ['minimum_parfums', isEn ? 'Perfume minimum (units)' : 'Minimum parfums (unités)'],
            ['minimum_huiles', isEn ? 'Perfume oil minimum (bottles)' : 'Minimum huiles de parfum (flacons)'],
            ['minimum_essences_ml', isEn ? 'Essence minimum (ml)' : 'Minimum essences (ml)'],
          ] as const).map(([field, label]) => (
            <label key={field} className="space-y-1.5">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{label}</span>
              <input
                type="number"
                min={1}
                value={configuration[field]}
                onChange={event => setConfiguration(previous => previous ? { ...previous, [field]: Math.max(1, Number(event.target.value) || 1) } : previous)}
                className={inputClass}
              />
            </label>
          ))}
          <label className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5">
            <input
              type="checkbox"
              checked={configuration.autoriser_panier_mixte}
              onChange={event => setConfiguration(previous => previous ? { ...previous, autoriser_panier_mixte: event.target.checked } : previous)}
              className="h-4 w-4 accent-amber-400"
            />
            <span className="text-xs text-foreground/70">
              {isEn ? 'Allow regular and wholesale items in one cart' : 'Autoriser les achats simples et en gros dans un panier'}
            </span>
          </label>
        </div>
        <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="mb-3">
            <h3 className="text-xs font-semibold text-foreground">
              {isEn ? 'Perfume categories eligible for wholesale' : 'Catégories de parfum éligibles au gros'}
            </h3>
            <p className="mt-1 text-[11px] text-foreground/45">
              {isEn
                ? 'Select the perfume categories that may be sold in wholesale mode.'
                : 'Sélectionnez les catégories de parfum pouvant être vendues en mode gros.'}
            </p>
          </div>
          {perfumeCategories.length === 0 ? (
            <p className="text-xs text-foreground/35">
              {isEn ? 'No perfume categories available.' : 'Aucune catégorie de parfum disponible.'}
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {perfumeCategories.map(category => {
                const selectedIds = normalizeEligibleCategoryIds(configuration.categories_parfum_eligibles);
                const selected = selectedIds.includes(category.id);
                return (
                  <label
                    key={category.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                      selected
                        ? 'border-gold/40 bg-gold/[0.08] text-gold'
                        : 'border-white/10 text-foreground/65 hover:border-white/20'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={event => {
                        setConfiguration(previous => {
                          if (!previous) return previous;
                          const ids = normalizeEligibleCategoryIds(previous.categories_parfum_eligibles);
                          const nextIds = event.target.checked
                            ? [...ids, category.id].filter((id, index, list) => list.indexOf(id) === index)
                            : ids.filter(id => id !== category.id);
                          return { ...previous, categories_parfum_eligibles: nextIds };
                        });
                      }}
                      className="h-4 w-4 accent-gold"
                    />
                    <span className="truncate">{category.label}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => void saveConfiguration()}
          disabled={isSavingConfiguration}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-gold px-4 py-2.5 text-xs font-semibold text-black disabled:opacity-50"
        >
          {isSavingConfiguration ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
          {isEn ? 'Save rules' : 'Enregistrer les règles'}
        </button>
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        <div className="flex gap-5 border-b border-white/10 px-5">
          <button type="button" onClick={() => setActiveSection('formats')} className={`border-b-2 py-4 text-xs font-semibold ${activeSection === 'formats' ? 'border-gold text-gold' : 'border-transparent text-foreground/45'}`}>
            {isEn ? 'Essence formats' : 'Formats d’essence'}
          </button>
          <button type="button" onClick={openTierSection} className={`border-b-2 py-4 text-xs font-semibold ${activeSection === 'tiers' ? 'border-gold text-gold' : 'border-transparent text-foreground/45'}`}>
            {isEn ? 'Price tiers' : 'Paliers de prix'}
          </button>
        </div>

        {activeSection === 'formats' ? (
          <div className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold">{isEn ? 'Essence formats' : 'Formats d’essence'}</h2>
                <p className="mt-1 text-xs text-foreground/40">{isEn ? 'Each format consumes its configured volume from essence stock.' : 'Chaque format consomme son volume dans le stock d’essence.'}</p>
              </div>
              <button type="button" onClick={openNewFormat} className="inline-flex items-center gap-2 rounded-lg bg-gold px-3 py-2 text-xs font-semibold text-black">
                <Plus size={13} />{isEn ? 'Add format' : 'Ajouter un format'}
              </button>
            </div>
            {formats.length === 0 ? (
              <p className="rounded-xl border border-white/10 py-8 text-center text-xs text-foreground/45">{isEn ? 'No bulk formats configured.' : 'Aucun format en vrac configuré.'}</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead><tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-foreground/40">
                    <th className="px-3 py-3">{isEn ? 'Essence / format' : 'Essence / format'}</th>
                    <th className="px-3 py-3">{isEn ? 'Volume' : 'Volume'}</th>
                    <th className="px-3 py-3">{isEn ? 'Unit price' : 'Prix unitaire'}</th>
                    <th className="px-3 py-3">{isEn ? 'Margin floor' : 'Marge minimale'}</th>
                    <th className="px-3 py-3">{isEn ? 'Available ml' : 'Stock disponible (ml)'}</th>
                    <th className="px-3 py-3">{isEn ? 'Status' : 'Statut'}</th>
                    <th className="px-3 py-3 text-right">{isEn ? 'Actions' : 'Actions'}</th>
                  </tr></thead>
                  <tbody className="divide-y divide-white/5">
                    {formats.map(format => (
                      <tr key={format.id}>
                        <td className="px-3 py-3"><span className="font-medium">{format.essence_nom}</span><span className="block text-foreground/40">{format.nom}</span></td>
                        <td className="px-3 py-3">{format.volume_ml.toLocaleString()} ml</td>
                        <td className="px-3 py-3">{formatPrice(format.prix_unitaire)}</td>
                        <td className="px-3 py-3">{format.marge_minimale_pct}%</td>
                        <td className="px-3 py-3">{Number(format.stock_disponible_ml).toLocaleString()} ml</td>
                        <td className="px-3 py-3"><span className={format.actif ? 'text-emerald-400' : 'text-foreground/35'}>{format.actif ? (isEn ? 'Active' : 'Actif') : (isEn ? 'Inactive' : 'Inactif')}</span></td>
                        <td className="px-3 py-3"><div className="flex justify-end gap-1">
                          <button type="button" onClick={() => openEditFormat(format)} aria-label={isEn ? 'Edit format' : 'Modifier le format'} className="rounded-md p-2 text-foreground/45 hover:text-gold"><Edit2 size={13} /></button>
                          <button type="button" onClick={() => void deleteFormat(format)} aria-label={isEn ? 'Delete format' : 'Supprimer le format'} className="rounded-md p-2 text-foreground/45 hover:text-red-400"><Trash2 size={13} /></button>
                        </div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-2 block text-[10px] font-semibold uppercase tracking-wider text-foreground/45">
                  {isEn ? 'Select a product family' : 'Choisir une famille de produits'}
                </p>
                <div className="flex flex-wrap gap-2" role="group" aria-label={isEn ? 'Product family' : 'Famille de produits'}>
                  {(['parfum', 'huile', 'format_essence'] as WholesaleType[]).map(type => (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={selectedType === type}
                      onClick={() => selectProductType(type)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        selectedType === type
                          ? 'border-gold/40 bg-gold/10 text-gold'
                          : 'border-white/10 text-foreground/55 hover:bg-white/[0.04] hover:text-foreground'
                      }`}
                    >
                      {typeLabel(type)}
                    </button>
                  ))}
                </div>
              </div>
              <label className="relative block w-full sm:max-w-xs">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground/40" />
                <input
                  type="search"
                  value={productSearch}
                  onChange={event => setProductSearch(event.target.value)}
                  placeholder={isEn ? 'Search products…' : 'Rechercher un produit…'}
                  aria-label={isEn ? 'Search products' : 'Rechercher un produit'}
                  className="w-full rounded-lg border border-white/10 bg-white/[0.03] py-2 pl-9 pr-3 text-xs text-foreground outline-none placeholder:text-foreground/35 focus:border-gold/50"
                />
              </label>
              <button type="button" onClick={openNewTier} disabled={!selectedProductId} className="inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-3 py-2.5 text-xs font-semibold text-black disabled:opacity-50">
                <Plus size={13} />{isEn ? 'Add tier' : 'Ajouter un palier'}
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-[10px] uppercase tracking-wider text-foreground/40">
                    <th className="px-4 py-3">{isEn ? 'Product' : 'Produit'}</th>
                    <th className="px-4 py-3">{isEn ? 'Purchase price' : 'Prix d’achat'}</th>
                    <th className="px-4 py-3">{isEn ? 'Current selling price' : 'Prix de vente actuel'}</th>
                    <th className="px-4 py-3">{isEn ? 'Available stock' : 'Stock disponible'}</th>
                    <th className="px-4 py-3 text-right">{isEn ? 'Selection' : 'Sélection'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {isLoadingProducts ? (
                    <tr><td colSpan={5} className="px-4 py-10 text-center text-gold"><Loader2 size={18} className="mx-auto animate-spin" /></td></tr>
                  ) : productLoadError ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-xs text-red-400">
                        {isEn ? 'Unable to load products for this family.' : 'Impossible de charger les produits de cette famille.'}
                      </td>
                    </tr>
                  ) : visibleProducts.map(product => {
                    const isSelected = String(product.id) === selectedProductId;
                    return (
                      <tr key={product.id} className={isSelected ? 'bg-gold/[0.05]' : 'hover:bg-white/[0.02]'}>
                        <td className="px-4 py-3 font-medium text-foreground">{product.label}</td>
                        <td className="px-4 py-3 text-foreground/60">
                          {product.purchasePrice === undefined ? '—' : formatPrice(product.purchasePrice)}
                        </td>
                        <td className="px-4 py-3 text-foreground/70">
                          {product.currentPrice === undefined ? '—' : formatPrice(product.currentPrice)}
                        </td>
                        <td className="px-4 py-3 text-foreground/60">
                          {product.stock === undefined
                            ? '—'
                            : `${product.stock.toLocaleString()}${selectedType === 'format_essence' ? ' ml' : ''}`}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => selectProduct(product)}
                            aria-pressed={isSelected}
                            className={`rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                              isSelected
                                ? 'bg-gold/15 text-gold'
                                : 'border border-white/10 text-foreground/60 hover:border-gold/30 hover:text-gold'
                            }`}
                          >
                            {isSelected ? (isEn ? 'Selected' : 'Sélectionné') : (isEn ? 'Select' : 'Choisir')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {!isLoadingProducts && !productLoadError && visibleProducts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-xs text-foreground/45">
                        {isEn ? 'No products in this family.' : 'Aucun produit dans cette famille.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {currentProductTotalItems > 0 && !isLoadingProducts && (
                <TablePagination
                  currentPage={productPage}
                  totalPages={currentProductTotalPages}
                  totalItems={currentProductTotalItems}
                  itemsPerPage={productPageSize}
                  onPageChange={changeProductPage}
                  itemLabel={isEn ? 'products' : 'produits'}
                />
              )}
            </div>
            {selectedProduct && <p className="text-xs text-foreground/45">{typeLabel(selectedType)} · {selectedProduct.label}</p>}
            {tiersLoading ? (
              <div className="flex justify-center py-10 text-gold"><Loader2 size={20} className="animate-spin" /></div>
            ) : !selectedProduct ? (
              <p className="rounded-xl border border-dashed border-white/10 py-8 text-center text-xs text-foreground/45">
                {isEn ? 'Select a product above to view or configure its price tiers.' : 'Sélectionnez un produit ci-dessus pour consulter ou configurer ses paliers de prix.'}
              </p>
            ) : tiers.length === 0 ? (
              <p className="rounded-xl border border-white/10 py-8 text-center text-xs text-foreground/45">{isEn ? 'No price tiers for this product.' : 'Aucun palier pour ce produit.'}</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead><tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-foreground/40">
                    <th className="px-3 py-3">{isEn ? 'Quantity range' : 'Plage de quantité'}</th>
                    <th className="px-3 py-3">{isEn ? 'Unit price' : 'Prix unitaire'}</th>
                    <th className="px-3 py-3">{isEn ? 'Margin floor' : 'Marge minimale'}</th>
                    <th className="px-3 py-3">{isEn ? 'Status' : 'Statut'}</th>
                    <th className="px-3 py-3 text-right">{isEn ? 'Actions' : 'Actions'}</th>
                  </tr></thead>
                  <tbody className="divide-y divide-white/5">
                    {[...tiers].sort((a, b) => a.quantite_min - b.quantite_min).map((tier, index, sortedTiers) => (
                      <tr key={tier.id}>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1">
                            <InlineCell
                              value={String(tier.quantite_min)}
                              onSave={value => void patchTier(tier, 'quantite_min', value)}
                              inputType="number"
                              className="text-foreground/80 tabular-nums"
                            />
                            <span className="text-foreground/35">– {sortedTiers[index + 1] ? sortedTiers[index + 1].quantite_min - 1 : '∞'}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <InlineCell
                            value={tier.prix_unitaire}
                            onSave={value => void patchTier(tier, 'prix_unitaire', value)}
                            inputType="number"
                            display={formatPrice(tier.prix_unitaire)}
                            className="font-semibold text-gold tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <InlineCell
                            value={tier.marge_minimale_pct}
                            onSave={value => void patchTier(tier, 'marge_minimale_pct', value)}
                            inputType="number"
                            display={<>{tier.marge_minimale_pct}%</>}
                            className="text-foreground/80 tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-3"><span className={tier.actif ? 'text-emerald-400' : 'text-foreground/35'}>{tier.actif ? (isEn ? 'Active' : 'Actif') : (isEn ? 'Inactive' : 'Inactif')}</span></td>
                        <td className="px-3 py-3"><div className="flex justify-end gap-1">
                          <button type="button" onClick={() => void deleteTier(tier)} aria-label={isEn ? 'Delete tier' : 'Supprimer le palier'} className="rounded-md p-2 text-foreground/45 hover:text-red-400"><Trash2 size={13} /></button>
                        </div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      <SlideOver
        isOpen={isFormatModalOpen}
        onClose={closeFormatModal}
        title={editingFormat ? (isEn ? 'Edit bulk format' : 'Modifier le format en vrac') : (isEn ? 'New bulk format' : 'Nouveau format en vrac')}
        size="md"
        footer={<div className="flex gap-3">
          <button type="button" onClick={closeFormatModal} disabled={isSavingFormat} className="flex-1 rounded-lg border border-white/10 px-4 py-2 text-xs text-foreground/60 disabled:opacity-50">{isEn ? 'Cancel' : 'Annuler'}</button>
          <button type="button" onClick={() => void saveFormat()} disabled={isSavingFormat} className="flex-1 rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-black disabled:opacity-50">{isSavingFormat ? (isEn ? 'Saving…' : 'Enregistrement…') : (isEn ? 'Save format' : 'Enregistrer le format')}</button>
        </div>}
      >
        <div className="space-y-3">
          <label className="block space-y-1.5"><span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{isEn ? 'Essence' : 'Essence'}</span>
            <select value={formatForm.essence} disabled={isLoadingEssences} onChange={event => {
              setFormatForm(previous => ({ ...previous, essence: event.target.value }));
              setEssencePurchaseCostPerMl(null);
              setEssencePurchaseCostError('');
              setEssencePurchaseCostLoading(Boolean(event.target.value));
            }} className={inputClass}>
              <option value="">{isLoadingEssences ? (isEn ? 'Loading essences…' : 'Chargement des essences…') : (isEn ? 'Select an essence' : 'Choisir une essence')}</option>
              {essences.map(essence => <option key={essence.id} value={essence.id}>{essence.marque} — {essence.nom}</option>)}
            </select>
          </label>
          {essencesLoadError && <p className="text-xs text-red-400" role="alert">{essencesLoadError}</p>}
          {selectedEssence && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-xs font-semibold text-foreground">{selectedEssence.marque} — {selectedEssence.nom}</p>
              <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                <p className="text-foreground/55">
                  {isEn ? 'Purchase cost / ml' : 'Coût d’achat / ml'}:{' '}
                  <span className="font-medium text-foreground">
                    {essencePurchaseCostLoading
                      ? (isEn ? 'Loading…' : 'Chargement…')
                      : essencePurchaseCostPerMl === null
                        ? (isEn ? 'Not provided' : 'Non renseigné')
                        : formatPrice(essencePurchaseCostPerMl)}
                  </span>
                </p>
                <p className="text-foreground/55">
                  {isEn ? 'Current selling price / ml' : 'Prix de vente actuel / ml'}:{' '}
                  <span className="font-medium text-foreground">{formatPrice(selectedEssence.prix_par_ml)}</span>
                </p>
                {essencePurchaseCostError && <p className="text-amber-400 sm:col-span-2">{essencePurchaseCostError}</p>}
              </div>
            </div>
          )}
          <label className="block space-y-1.5"><span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{isEn ? 'Format name (optional)' : 'Nom du format (facultatif)'}</span><input value={formatForm.nom} onChange={event => setFormatForm(previous => ({ ...previous, nom: event.target.value }))} className={inputClass} placeholder={isEn ? '5 L canister' : 'Bidon 5 L'} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5"><span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{isEn ? 'Volume (ml)' : 'Volume (ml)'}</span><input type="number" min={1} value={formatForm.volume_ml} onChange={event => setFormatForm(previous => ({ ...previous, volume_ml: event.target.value }))} className={inputClass} /></label>
            <label className="block space-y-1.5"><span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{isEn ? 'Unit price (FCFA)' : 'Prix unitaire (FCFA)'}</span><input type="number" min={0} step="0.01" value={formatForm.prix_unitaire} onChange={event => setFormatForm(previous => ({ ...previous, prix_unitaire: event.target.value }))} className={inputClass} /></label>
          </div>
          <label className="block space-y-1.5"><span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{isEn ? 'Minimum margin (%)' : 'Marge minimale (%)'}</span><input type="number" min={0} step="0.01" value={formatForm.marge_minimale_pct} onChange={event => setFormatForm(previous => ({ ...previous, marge_minimale_pct: event.target.value }))} className={inputClass} /></label>
          <label className="flex items-center gap-2 text-xs text-foreground/65"><input type="checkbox" checked={formatForm.actif} onChange={event => setFormatForm(previous => ({ ...previous, actif: event.target.checked }))} className="accent-gold" />{isEn ? 'Active and visible in the wholesale shop' : 'Actif et visible dans la boutique de gros'}</label>
          {formatError && <p className="text-xs text-red-400" role="alert">{formatError}</p>}
        </div>
      </SlideOver>

      <SlideOver
        isOpen={isTierModalOpen}
        onClose={closeTierModal}
        title={editingTier ? (isEn ? 'Edit price tier' : 'Modifier le palier') : (isEn ? 'New price tier' : 'Nouveau palier')}
        description={selectedProduct?.label}
        size="md"
        footer={<div className="flex gap-3">
          <button type="button" onClick={closeTierModal} disabled={isSavingTier} className="flex-1 rounded-lg border border-white/10 px-4 py-2 text-xs text-foreground/60 disabled:opacity-50">{isEn ? 'Cancel' : 'Annuler'}</button>
          <button type="button" onClick={() => void saveTier()} disabled={isSavingTier} className="flex-1 rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-black disabled:opacity-50">{isSavingTier ? (isEn ? 'Saving…' : 'Enregistrement…') : (isEn ? 'Save tier' : 'Enregistrer le palier')}</button>
        </div>}
      >
        <div className="space-y-3">
          {selectedProduct && (
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-xs font-semibold text-foreground">{selectedProduct.label}</p>
              <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                <p className="text-foreground/55">
                  {isEn ? 'Purchase cost' : 'Prix d’achat'}:{' '}
                  <span className="font-medium text-foreground">
                    {selectedProduct.purchasePrice !== undefined
                      ? formatPrice(selectedProduct.purchasePrice)
                      : selectedProduct.essenceId && essencePurchaseCostPerMl !== null && selectedProduct.volumeMl
                        ? formatPrice(essencePurchaseCostPerMl * selectedProduct.volumeMl)
                        : essencePurchaseCostLoading
                          ? (isEn ? 'Loading…' : 'Chargement…')
                          : (isEn ? 'Not provided' : 'Non renseigné')}
                  </span>
                </p>
                <p className="text-foreground/55">
                  {isEn ? 'Current selling price' : 'Prix de vente actuel'}:{' '}
                  <span className="font-medium text-foreground">
                    {selectedProduct.currentPrice === undefined
                      ? (isEn ? 'Not provided' : 'Non renseigné')
                      : formatPrice(selectedProduct.currentPrice)}
                  </span>
                </p>
                {selectedProduct.stock !== undefined && (
                  <p className="text-foreground/55">
                    {isEn ? 'Available stock' : 'Stock disponible'}:{' '}
                    <span className="font-medium text-foreground">
                      {selectedProduct.stock.toLocaleString()} {selectedProduct.volumeMl ? 'ml' : ''}
                    </span>
                  </p>
                )}
                {selectedProduct.essenceId && essencePurchaseCostError && (
                  <p className="text-amber-400 sm:col-span-2">{essencePurchaseCostError}</p>
                )}
              </div>
            </div>
          )}
          <label className="block space-y-1.5"><span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{isEn ? 'Minimum quantity' : 'Quantité minimale'}</span><input type="number" min={1} value={tierForm.quantite_min} onChange={event => setTierForm(previous => ({ ...previous, quantite_min: event.target.value }))} className={inputClass} /></label>
          <label className="block space-y-1.5"><span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{isEn ? 'Unit price (FCFA)' : 'Prix unitaire (FCFA)'}</span><input type="number" min={0} step="0.01" value={tierForm.prix_unitaire} onChange={event => setTierForm(previous => ({ ...previous, prix_unitaire: event.target.value }))} className={inputClass} /></label>
          <label className="block space-y-1.5"><span className="text-[10px] font-semibold uppercase tracking-wider text-foreground/45">{isEn ? 'Minimum margin (%)' : 'Marge minimale (%)'}</span><input type="number" min={0} step="0.01" value={tierForm.marge_minimale_pct} onChange={event => setTierForm(previous => ({ ...previous, marge_minimale_pct: event.target.value }))} className={inputClass} /></label>
          <label className="flex items-center gap-2 text-xs text-foreground/65"><input type="checkbox" checked={tierForm.actif} onChange={event => setTierForm(previous => ({ ...previous, actif: event.target.checked }))} className="accent-gold" />{isEn ? 'Active' : 'Actif'}</label>
          {tierError && <p className="text-xs text-red-400" role="alert">{tierError}</p>}
        </div>
      </SlideOver>
    </div>
  );
}
