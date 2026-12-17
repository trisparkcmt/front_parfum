'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Search, Plus, Edit2, Trash2, Loader2, RefreshCw, Filter, AlertCircle, X, UploadCloud, ShoppingBag } from 'lucide-react';
import { InlineCell } from '@/components/admin/InlineCell';
import { InlineWholesaleTierPriceCell } from '@/components/admin/InlineWholesaleTierPriceCell';
import { TablePagination } from '@/components/admin/TablePagination';
import { useTranslation } from 'react-i18next';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { getLocalizedToast } from '@/lib/toastMessages';

/* ── Inline translations ─────────────────────────────────────────────────── */
const T = {
  fr: {
    title: 'Produits Essence', subtitle: "Formats prêts à la vente (`/shop/produits-essence/`)",
    add: 'Ajouter', refresh: 'Actualiser',
    col_image: 'Image', col_name: 'Nom', col_essence: 'Essence',
    col_size: 'Taille', col_price: 'Prix actuel', col_stock: 'Stock', col_status: 'Statut', col_actions: 'Actions',
    active: 'Actif', inactive: 'Inactif',
    loading: 'Chargement...', no_results: 'Aucun produit essence trouvé.',
    filter_size_all: 'Toutes tailles', filter_btn: 'Filtres', filter_size_label: 'Taille',
    modal_new: 'Nouveau', modal_edit: 'Modifier',
    modal_desc: 'Formulaire complet, sans popup ni défilement gênant.',
    field_essence: 'Essence *', field_size: 'Taille (ml) *', field_price: 'Prix (FCFA) *',
    field_promo: 'Prix promotionnel (FCFA)', field_stock: 'Stock disponible *',
    field_active: 'Produit actif', field_image: 'Image principale',
    global_image_title: 'Image globale des huiles',
    global_image_description: 'Cette image sera appliquée comme image principale à toutes les essences.',
    global_image_current: 'Image actuellement utilisée',
    global_image_choose: 'Choisir une image',
    global_image_none: 'Aucune image globale trouvée',
    global_image_apply: 'Appliquer à toutes les essences',
    global_image_saving: 'Application en cours…',
    global_image_success: 'Image appliquée à toutes les essences',
    global_image_error: 'Erreur lors de l’application de l’image',
    confirm_delete: 'Supprimer ce produit essence ?',
    toast_load_error: 'Erreur lors du chargement des produits essence',
    toast_create_ok: 'Produit essence créé', toast_update_ok: 'Produit essence mis à jour',
    toast_save_error: 'Erreur lors de la sauvegarde', toast_delete_ok: 'Produit supprimé',
    toast_delete_error: 'Erreur lors de la suppression', toast_patch_error: 'Erreur lors de la mise à jour',
    toast_required: 'Veuillez corriger les champs obligatoires.',
    toast_duplicate: 'Un produit fini existe déjà pour cette essence et cette taille.',
  },
  en: {
    title: 'Essence Products', subtitle: 'Ready-to-sell formats (`/shop/produits-essence/`)',
    add: 'Add', refresh: 'Refresh',
    col_image: 'Image', col_name: 'Name', col_essence: 'Essence',
    col_size: 'Size', col_price: 'Current price', col_stock: 'Stock', col_status: 'Status', col_actions: 'Actions',
    active: 'Active', inactive: 'Inactive',
    loading: 'Loading...', no_results: 'No essence products found.',
    filter_size_all: 'All sizes', filter_btn: 'Filters', filter_size_label: 'Size',
    modal_new: 'New', modal_edit: 'Edit',
    modal_desc: 'Full form with no popup or scroll issues.',
    field_essence: 'Essence *', field_size: 'Size (ml) *', field_price: 'Price (FCFA) *',
    field_promo: 'Promotional price (FCFA)', field_stock: 'Available stock *',
    field_active: 'Active product', field_image: 'Main image',
    global_image_title: 'Global oil image',
    global_image_description: 'This image will be applied as the main image for every essence.',
    global_image_current: 'Image currently in use',
    global_image_choose: 'Choose an image',
    global_image_none: 'No global image found',
    global_image_apply: 'Apply to all essences',
    global_image_saving: 'Applying…',
    global_image_success: 'Image applied to all essences',
    global_image_error: 'Error applying the image',
    confirm_delete: 'Delete this essence product?',
    toast_load_error: 'Error loading essence products',
    toast_create_ok: 'Essence product created', toast_update_ok: 'Essence product updated',
    toast_save_error: 'Error saving', toast_delete_ok: 'Product deleted',
    toast_delete_error: 'Error deleting', toast_patch_error: 'Error updating',
    toast_required: 'Please fix the required fields.',
    toast_duplicate: 'A finished product already exists for this essence and size.',
  },
} as const;
type TKey = keyof typeof T.fr;
import { shopService, labService, adminService as adm } from '@/services/apiService';
import { useToastStore } from '@/store/useToastStore';
import { useCatalogPermissions } from '@/hooks/useCatalogPermissions';
import CatalogAccessNotice from '@/components/catalog/CatalogAccessNotice';
import AppImage from '@/components/ui/AppImage';
import { extractCatalogList, fetchAllCatalogPages, extractCatalogMeta } from '@/lib/catalogUtils';
import { extractApiError } from '@/lib/apiError';
import { SlideOver } from '@/components/ui/SlideOver';

// --- Shared UI Primitives ---

function StatusChip({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${
        active
          ? 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/20'
          : 'bg-red-500/10 text-red-400 ring-red-500/20'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? 'bg-emerald-400' : 'bg-red-400'
        }`}
      />
      {active ? 'Actif' : 'Inactif'}
    </span>
  );
}

function IconButton({
  onClick,
  icon: Icon,
  variant = 'gold',
  title,
}: {
  onClick: () => void;
  icon: any;
  variant?: 'gold' | 'red' | 'blue';
  title?: string;
}) {
  const hoverStyles = {
    gold: 'hover:text-gold hover:bg-gold/10',
    red: 'hover:text-red-400 hover:bg-red-500/10',
    blue: 'hover:text-blue-400 hover:bg-blue-500/10',
  };

  return (
    <button
      onClick={onClick}
      title={title}
      className={`rounded-md p-1.5 text-foreground/45 transition-colors ${hoverStyles[variant]}`}
    >
      <Icon size={14} />
    </button>
  );
}

function getEssenceGroupKey(item: any): string {
  const essence = item.essence_details ?? item.essence;
  if (essence && typeof essence === 'object') {
    return String(essence.id ?? essence.slug ?? essence.nom ?? item.essence_id ?? item.id);
  }
  return String(item.essence_id ?? essence ?? item.id);
}

function orderFinishedEssences(items: any[], previousOrder: string[] = []): any[] {
  const previousPositions = new Map(previousOrder.map((id, index) => [id, index]));
  const responsePositions = new Map(items.map((item, index) => [String(item.id), index]));
  const groupPositions = new Map<string, number>();

  items.forEach((item) => {
    const id = String(item.id);
    const position = previousPositions.get(id) ?? previousOrder.length + (responsePositions.get(id) ?? 0);
    const groupKey = getEssenceGroupKey(item);
    groupPositions.set(groupKey, Math.min(groupPositions.get(groupKey) ?? position, position));
  });

  return [...items].sort((a, b) => {
    const groupDifference = groupPositions.get(getEssenceGroupKey(a))! - groupPositions.get(getEssenceGroupKey(b))!;
    if (groupDifference !== 0) return groupDifference;

    const sizeDifference = Number(a.taille_ml) - Number(b.taille_ml);
    if (Number.isFinite(sizeDifference) && sizeDifference !== 0) return sizeDifference;

    return (responsePositions.get(String(a.id)) ?? 0) - (responsePositions.get(String(b.id)) ?? 0);
  });
}

export default function FinishedEssenceAdminPage() {
  const permissions = useCatalogPermissions('produits_essence');
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en') ?? false;
  const t = (k: TKey) => isEn ? T.en[k] : T.fr[k];
  const [items, setItems] = useState<any[]>([]);
  const [essences, setEssences] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tailleFilter, setTailleFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [wholesaleTierLoading, setWholesaleTierLoading] = useState(false);
  const [wholesaleTierError, setWholesaleTierError] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [tagTypes, setTagTypes] = useState<Array<{ id: number; nom: string; slug?: string }>>([]);
  const [tagValues, setTagValues] = useState<Record<number, string>>({});
  const { addToast } = useToastStore();
  const [globalImage, setGlobalImage] = useState<string | null>(null);
  const [globalImageFile, setGlobalImageFile] = useState<File | null>(null);
  const [applyingGlobalImage, setApplyingGlobalImage] = useState(false);
  const globalImageInputRef = useRef<HTMLInputElement>(null);

  // ── Server-side pagination state ──────────────────────────────────────────
  const ITEMS_PER_PAGE = 50;
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [form, setForm] = useState({
    essence: '',
    taille_ml: '50',
    prix: '',
    prix_promotionnel: '',
    wholesale_prix_unitaire: '',
    wholesale_quantite_min: '',
    actif: true,
    marque: '',
    categorie: '',
  });
  const [essenceSearch, setEssenceSearch] = useState('');
  const [showEssenceDropdown, setShowEssenceDropdown] = useState(false);

  useEffect(() => {
    const productId = Number(editing?.id);
    if (!showModal || !productId) return;

    let active = true;
    shopService.getWholesalePriceTiers({ type_produit: 'huile', produit_id: productId })
      .then(tiers => {
        if (!active) return;
        const minimumTier = [...tiers].sort((a, b) => a.quantite_min - b.quantite_min)[0];
        setForm(previous => ({
          ...previous,
          wholesale_prix_unitaire: minimumTier?.prix_unitaire ?? '',
          wholesale_quantite_min: minimumTier ? String(minimumTier.quantite_min) : '',
        }));
      })
      .catch(() => {
        if (active) {
          setWholesaleTierError(isEn ? 'Wholesale settings could not be loaded.' : 'Les paramètres de gros n’ont pas pu être chargés.');
        }
      })
      .finally(() => {
        if (active) setWholesaleTierLoading(false);
      });

    return () => {
      active = false;
    };
  }, [editing?.id, isEn, showModal]);

  const activeRequestRef = useRef(0);
  const itemOrderByQueryRef = useRef(new Map<string, string[]>());

  const fetchItems = useCallback(async (page = 1) => {
    if (!permissions.canRead) return;
    const requestId = ++activeRequestRef.current;
    try {
      setLoading(true);
      const params: Record<string, unknown> = { page, limit: 50 };
      if (search.trim()) params.search = search.trim();
      if (tailleFilter) params.taille_ml = Number(tailleFilter);

      const data = await shopService.getFinishedEssences(params as Parameters<typeof shopService.getFinishedEssences>[0]);
      if (requestId !== activeRequestRef.current) return;

      const { items, total, pages, currentPage: apiPage } = extractCatalogMeta<any>(data);
      const orderKey = JSON.stringify([page, search.trim(), tailleFilter]);
      const previousOrder = itemOrderByQueryRef.current.get(orderKey) ?? [];
      const orderedItems = orderFinishedEssences(items, previousOrder);
      itemOrderByQueryRef.current.set(orderKey, orderedItems.map(item => String(item.id)));
      setItems(orderedItems);
      setTotalItems(total);
      setTotalPages(pages);
      setCurrentPage(apiPage);
    } catch {
      if (requestId === activeRequestRef.current) {
        addToast(t('toast_load_error'), 'error');
      }
    } finally {
      if (requestId === activeRequestRef.current) {
        setLoading(false);
      }
    }
  }, [search, tailleFilter, addToast, permissions.canRead]);

  const handleApplyGlobalImage = async () => {
    if (!permissions.canUpdate || !globalImageFile) return;

    try {
      setApplyingGlobalImage(true);
      const result = await labService.applyGlobalEssenceImage(globalImageFile);
      setGlobalImage(result.image_principale);
      setEssences((previous: any[]) =>
        previous.map((essence) => ({ ...essence, image_principale: result.image_principale }))
      );
      setGlobalImageFile(null);
      if (globalImageInputRef.current) globalImageInputRef.current.value = '';
      addToast(`${t('global_image_success')} (${result.essences_mises_a_jour})`, 'success');
    } catch (error) {
      console.error('[FinishedEssenceAdminPage] Failed to apply global essence image:', error);
      addToast(extractApiError(error, t('global_image_error')), 'error');
    } finally {
      setApplyingGlobalImage(false);
    }
  };

  // Fetch page 1 when filters or search change
  useEffect(() => {
    setCurrentPage(1);
    const timer = setTimeout(() => fetchItems(1), 300);
    return () => clearTimeout(timer);
  }, [search, tailleFilter, fetchItems]);


  useEffect(() => {
    labService
      .getEssences()
      .then((data) => {
        const loadedEssences = extractCatalogList<{ image_principale?: string | null }>(data);
        setEssences(loadedEssences);
        setGlobalImage(loadedEssences.find((essence: any) => essence.image_principale)?.image_principale || null);
      })
      .catch(() => {});

    shopService.getTags()
      .then((data) => {
        const list = data.results || data.resultats || (Array.isArray(data) ? data : []);
        setTagTypes(list);
      })
      .catch(() => undefined);
  }, []);

  const updateTagValue = (tagId: number, value: string) => {
    setTagValues(prev => ({ ...prev, [tagId]: value }));
  };

  const validateForm = useCallback(() => {
    const errors: Record<string, string> = {};
    if (!form.essence || form.essence === '') errors.essence = 'Une essence doit être sélectionnée';
    if (!form.marque.trim()) errors.marque = 'La marque est requise';
    if (!form.categorie.trim()) errors.categorie = 'La catégorie est requise';
    if (!form.taille_ml || Number(form.taille_ml) <= 0) errors.taille_ml = 'La taille doit être supérieure à 0';
    if (!form.prix || Number(form.prix) <= 0) errors.prix = 'Le prix doit être supérieur à 0';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  }, [form.essence,  form.marque, form.categorie, form.taille_ml, form.prix]);

  const updateFormField = (field: keyof typeof form, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  // When an essence is selected, auto-fill derived fields from its data
  const selectEssence = (e: any) => {
    const essenceId = String(e.id);
    setForm(prev => ({
      ...prev,
      essence: essenceId,
      marque: e.marque || '',
      categorie: e.categorie || '',
    }));
    setFormErrors(prev => {
      const next = { ...prev };
      delete next.essence;
      return next;
    });
    setShowEssenceDropdown(false);
    setEssenceSearch('');
  };

  const openAdd = () => {
    setEditing(null);
    setWholesaleTierLoading(false);
    setWholesaleTierError('');
    setForm({
      essence: '',
      taille_ml: '',
      prix: '',
      prix_promotionnel: '',
      wholesale_prix_unitaire: '',
      wholesale_quantite_min: '',
      actif: true,
      marque: '',
      categorie: '',
    });
    setTagValues({});
    setFormError(null);
    setFormErrors({});
    setWholesaleTierError('');
    setShowModal(true);
  };

  const openEdit = (item: any) => {
    setEditing(item);
    setWholesaleTierLoading(true);
    setWholesaleTierError('');
    const essenceId = item.essence_details?.id ?? item.essence_id ?? item.essence ?? '';
    const priceValue = item.prix_actuel ?? item.prix ?? item.prix_unitaire ?? '';
    setForm({
      essence: String(essenceId ?? ''),
      taille_ml: String(item.taille_ml ?? ''),
      prix: String(priceValue ?? ''),
      prix_promotionnel: item.prix_promotionnel ? String(item.prix_promotionnel) : '',
      wholesale_prix_unitaire: '',
      wholesale_quantite_min: '',
      actif: item.actif !== false,
      marque: item.marque ?? '',
      categorie: item.categorie ?? '',
    });
    const nextTagValues: Record<number, string> = {};
    (Array.isArray(item.tags) ? item.tags : []).forEach((tag: any) => {
      const tagId = Number(tag.tag ?? tag.id ?? 0);
      if (tagId > 0 && tag.valeur !== undefined) nextTagValues[tagId] = String(tag.valeur);
    });
    setTagValues(nextTagValues);
    setFormError(null);
    setFormErrors({});
    setWholesaleTierError('');
    setShowModal(true);
  };

  const hasWholesaleTierInput = Boolean(form.wholesale_prix_unitaire.trim() || form.wholesale_quantite_min.trim());

  const saveWholesaleTier = async (productId: number) => {
    const data = {
      quantite_min: Number(form.wholesale_quantite_min),
      prix_unitaire: form.wholesale_prix_unitaire.trim(),
      actif: true,
    };
    const tiers = await shopService.getWholesalePriceTiers({ type_produit: 'huile', produit_id: productId });
    const minimumTier = [...tiers].sort((a, b) => a.quantite_min - b.quantite_min)[0];
    if (minimumTier) {
      await shopService.updateWholesalePriceTier(minimumTier.id, data);
    } else {
      await shopService.createWholesalePriceTier({
        type_produit: 'huile',
        produit_id: productId,
        ...data,
        marge_minimale_pct: '20.00',
      });
    }
  };

  const handleSave = async () => {
    if (!permissions.canCreate && !permissions.canUpdate) return;
    if (!validateForm()) {
      setFormError('Veuillez corriger les champs obligatoires.');
      return;
    }
    const wholesalePrice = form.wholesale_prix_unitaire.trim();
    const wholesaleMinimum = Number(form.wholesale_quantite_min);
    if ((wholesalePrice && !form.wholesale_quantite_min.trim()) || (!wholesalePrice && form.wholesale_quantite_min.trim())) {
      setFormError(isEn ? 'Enter both the wholesale price and minimum quantity.' : 'Saisissez le prix de gros et la quantité minimale.');
      return;
    }
    if (wholesalePrice && (!Number.isFinite(Number(wholesalePrice)) || Number(wholesalePrice) <= 0 || !Number.isInteger(wholesaleMinimum) || wholesaleMinimum < 1)) {
      setFormError(isEn ? 'Wholesale price and minimum quantity must be greater than zero.' : 'Le prix de gros et la quantité minimale doivent être supérieurs à zéro.');
      return;
    }

    const { adminService } = await import('@/services/apiService');

    const existingItems = await shopService.getFinishedEssences({
      essence: Number(form.essence),
      taille_ml: Number(form.taille_ml),
    });
    const existingList = extractCatalogList(existingItems).filter(
      (item: any) => !editing || String(item.id) !== String(editing.id)
    );
    if (!editing && existingList.length > 0) {
      setFormError('Un produit fini existe déjà pour cette essence et cette taille. Modifiez le produit existant plutôt que d’en créer un doublon.');
      setSaving(false);
      return;
    }

    const normalizedTags = Object.entries(tagValues)
      .filter(([, value]) => typeof value === 'string' && value.trim() !== '')
      .map(([tagId, valeur]) => ({ tag: Number(tagId), valeur: valeur.trim() }));

    const payload = new FormData();
    payload.append('essence', String(Number(form.essence)));
    payload.append('taille_ml', String(Number(form.taille_ml)));
    payload.append('prix', String(form.prix));
    payload.append('prix_promotionnel', form.prix_promotionnel || '');
    payload.append('actif', String(form.actif));
    payload.append('tags', JSON.stringify(normalizedTags));

    try {
      setFormError(null);
      setSaving(true);
      if (editing) {
        const updatedData = await shopService.updateFinishedEssence(editing.id, payload);
        if (hasWholesaleTierInput) {
          await saveWholesaleTier(Number(editing.id));
        }
        const updatedItem = updatedData?.resultat ?? updatedData?.result ?? updatedData;
        setItems(prev => prev.map(item =>
          item.id === editing.id ? { ...item, ...updatedItem } : item
        ));
        setShowModal(false);
        addToast(getLocalizedToast('Finished essence product updated', 'Produit essence mis à jour'), 'success');
      } else {
        const createdResponse = await shopService.createFinishedEssence(payload);
        if (hasWholesaleTierInput) {
          const createdRecord = createdResponse?.resultat ?? createdResponse?.result ?? createdResponse?.produit ?? createdResponse;
          const createdId = Number(createdRecord?.id);
          if (!Number.isInteger(createdId) || createdId < 1) {
            throw new Error(isEn
              ? 'The essence product was saved, but its wholesale price could not be linked. Configure it from Wholesale sales.'
              : 'Le produit essence a été enregistré, mais son prix de gros n’a pas pu être associé. Configurez-le depuis Ventes en gros.');
          }
          await saveWholesaleTier(createdId);
        }
        setShowModal(false);
        addToast(t('toast_create_ok'), 'success');
        fetchItems(1);
      }
    } catch (err: any) {
      setFormError(extractApiError(err, 'Erreur lors de la sauvegarde'));
    } finally {
      setSaving(false);
    }
  };

  const patchProduitEssence = async (id: number, field: string, value: string) => {
    if (!permissions.canUpdate) return;
    try {
      const { adminService: adm } = await import('@/services/apiService');
      const fd = new FormData();
      fd.append(field, value);
      const response = await adm.patchFormData(`shop/produits-essence/${id}/`, fd);
      const updatedData = response?.resultat ?? response?.result ?? response?.data ?? response;
      setItems(prev => prev.map(item => {
        if (String(item.id) !== String(id)) return item;
        const updatedItem = updatedData && typeof updatedData === 'object' ? updatedData : {};
        return {
          ...item,
          ...updatedItem,
          [field]: value,
          ...(field === 'prix' ? { prix_actuel: updatedItem.prix_actuel ?? value } : {}),
        };
      }));
    } catch {
      addToast(t('toast_patch_error'), 'error');
      fetchItems(currentPage);
    }
  };

  const handleDelete = async (id: number) => {
    if (!permissions.canDelete) return;
    if (!confirm(t('confirm_delete'))) return;
    const snapshot = items.find(i => i.id === id);
    setItems(prev => prev.filter(i => i.id !== id));
    try {
      await shopService.deleteFinishedEssence(id);
      addToast(t('toast_delete_ok'), 'success');
    } catch {
      if (snapshot) setItems(prev => [snapshot, ...prev]);
      addToast(t('toast_delete_error'), 'error');
    }
  };

  if (!permissions.canRead) {
    return (
      <div className="space-y-6">
        <CatalogAccessNotice permissions={permissions} resourceLabel="les produits essence" />
      </div>
    );
  }

  const activeFilterCount = tailleFilter ? 1 : 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold text-foreground">{t('title')}</h1>
          <p className="text-sm text-foreground/40 mt-0.5">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchItems(currentPage)}
            className="flex items-center gap-2 border border-white/10 px-3 py-2 rounded-lg text-xs font-medium text-foreground/60 hover:bg-white/[0.06] transition-colors"
          >
            <RefreshCw size={14} />{t('refresh')}
          </button>
          {permissions.canCreate && (
            <button
              onClick={openAdd}
              className="flex items-center gap-2 bg-gold text-black px-3.5 py-2 rounded-lg text-xs font-semibold hover:bg-gold/90 transition-colors"
            >
              <Plus size={15} /> {t('add')}
            </button>
          )}
        </div>
      </div>

      <CatalogAccessNotice permissions={permissions} resourceLabel="les produits essence" />

      {permissions.canUpdate && (
        <section className="flex flex-col gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-white/5">
              {globalImage ? (
                <AppImage
                  src={globalImage}
                  alt={t('global_image_current')}
                  width={80}
                  height={80}
                  fallbackSrc={null}
                  className="h-full w-full object-cover"
                />
              ) : (
                <ShoppingBag size={24} className="text-foreground/30" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">{t('global_image_title')}</h2>
              <p className="mt-1 text-xs text-foreground/50">{t('global_image_description')}</p>
              <p className="mt-1 text-[11px] text-foreground/35">
                {globalImage ? t('global_image_current') : t('global_image_none')}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:min-w-64">
            <label htmlFor="global-essence-image" className="text-xs font-medium text-foreground/70">
              {t('global_image_choose')}
            </label>
            <input
              ref={globalImageInputRef}
              id="global-essence-image"
              type="file"
              accept="image/*"
              disabled={applyingGlobalImage}
              onChange={(event) => setGlobalImageFile(event.target.files?.[0] ?? null)}
              className="w-full text-xs text-foreground/60 file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-medium file:text-foreground hover:file:bg-white/15"
            />
            <button
              type="button"
              onClick={handleApplyGlobalImage}
              disabled={!globalImageFile || applyingGlobalImage}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-3 py-2 text-xs font-semibold text-black transition-colors hover:bg-gold/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {applyingGlobalImage ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
              {applyingGlobalImage ? t('global_image_saving') : t('global_image_apply')}
            </button>
          </div>
        </section>
      )}

      {/* Toolbar / Inline Search & Collapsible Filters */}
      <div className="space-y-3">
        <div className="flex items-center gap-2.5">
          <div className="shadow-black/30 shadow-sm flex items-center gap-2 bg-white/[0.02] border border-white/10 rounded-lg px-3 py-2 flex-1">
            <Search size={14} className="text-foreground/40 shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isEn ? 'Search by name, brand...' : 'Rechercher par nom, marque...'}
              className="text-xs bg-transparent outline-none flex-1 text-foreground placeholder:text-foreground/30"
            />
          </div>
          <button
            onClick={() => setShowFilters((v) => !v)}
            className={`shadow-black/30 shadow-sm flex items-center gap-2 border border-white/10 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
              showFilters || activeFilterCount > 0
                ? 'bg-white/[0.06] text-foreground'
                : 'bg-white/[0.02] text-foreground/60 hover:bg-white/[0.05]'
            }`}
          >
            <Filter size={14} />
            <span>Filtres</span>
            {activeFilterCount > 0 && (
              <span className="flex items-center justify-center rounded-full bg-gold/20 text-gold text-[10px] h-4 w-4 font-semibold">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Filter Panel (Collapsible) */}
        {showFilters && (
          <div className="shadow-black/30 shadow-sm bg-white/[0.02] border border-white/10 rounded-xl p-3 flex items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-foreground/35">
                Taille
              </label>
              <CustomSelect
                value={tailleFilter}
                onChange={(value) => setTailleFilter(value)}
                options={[
                  { value: '', label: 'Toutes tailles' },
                  { value: '10', label: '10 ml' },
                  { value: '30', label: '30 ml' },
                  { value: '50', label: '50 ml' },
                  { value: '100', label: '100 ml' },
                ]}
                size="sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Table Container */}
      <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-20 text-xs text-foreground/40">
            <Loader2 className="animate-spin text-gold" size={16} />
            <span>{t('loading')}</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-white/[0.02] border-b border-white/10 text-[10px] font-semibold uppercase tracking-wider text-foreground/35">
                <tr>
                  <th className="px-4 py-3">{t('col_image')}</th>
                  <th className="px-4 py-3">{t('col_name')}</th>
                  <th className="px-4 py-3">{t('col_essence')}</th>
                  <th className="px-4 py-3">{t('col_size')}</th>
                  <th className="px-4 py-3">{t('col_price')}</th>
                  <th className="px-4 py-3">{isEn ? 'Wholesale price' : 'Prix de gros'}</th>
                  <th className="px-4 py-3">{t('col_stock')}</th>
                  <th className="px-4 py-3">{t('col_status')}</th>
                  <th className="px-4 py-3 text-right">{t('col_actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3">
                      {item.image_principale ? (
                        <AppImage
                          src={item.image_principale}
                          alt={item.nom || 'Produit'}
                          width={32}
                          height={32}
                          className="size-8 rounded-lg object-cover border border-white/10"
                        />
                      ) : (
                        <div className="size-8 rounded-lg bg-white/[0.03] border border-white/10 flex items-center justify-center text-[9px] text-foreground/30">
                          N/A
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      <div>
                        <p className="text-xs font-medium">
                          <InlineCell value={item.nom || ''} onSave={v => patchProduitEssence(item.id, 'nom', v)} disabled={!permissions.canUpdate} className="font-medium text-foreground" />
                        </p>
                        {item.marque && (
                          <p className="text-[10px] text-foreground/40">
                            {item.marque} · {item.categorie}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-foreground/60">
                      {item.essence_details?.nom ??
                        essences.find((e: any) => e.id === item.essence || e.id === item.essence_id)?.nom ??
                        (item.essence ? `Essence #${item.essence}` : '—')}
                    </td>
                    <td className="px-4 py-3 font-mono text-foreground/80">{item.taille_ml} ml</td>
                    <td className="px-4 py-3 font-semibold text-gold tabular-nums">
                      <InlineCell value={String(item.prix_actuel ?? item.prix ?? '')} onSave={v => patchProduitEssence(item.id, 'prix', v)} disabled={!permissions.canUpdate} inputType="number" display={<>{Number(item.prix_actuel ?? item.prix).toLocaleString()} FCFA</>} className="font-semibold text-gold tabular-nums" />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <InlineWholesaleTierPriceCell
                        productType="huile"
                        productId={Number(item.id)}
                        disabled={!permissions.canUpdate || !Number(item.id)}
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-foreground/80">
                      <span className="font-mono text-foreground/80 tabular-nums">{item.stock_disponible ?? 0}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip active={item.actif} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {permissions.canUpdate && (
                          <IconButton
                            onClick={() => openEdit(item)}
                            icon={Edit2}
                            variant="gold"
                        title={isEn ? 'Edit' : 'Modifier'}
                          />
                        )}
                        {permissions.canDelete && (
                          <IconButton
                            onClick={() => handleDelete(item.id)}
                            icon={Trash2}
                            variant="red"
                            title="Supprimer"
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center py-12 text-sm italic text-foreground/30">
                      {t('no_results')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <TablePagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={ITEMS_PER_PAGE}
              onPageChange={(page) => { setCurrentPage(page); fetchItems(page); }}
              itemLabel={isEn ? 'essence products' : 'produits essences'}
            />
          </div>
        )}
      </div>

      {/* Untouched Off-limits Create/Edit Form Modal */}

      <SlideOver
        isOpen={Boolean(showModal && (permissions.canCreate || permissions.canUpdate))}
        onClose={() => setShowModal(false)}
        title={editing ? t('modal_edit') : t('modal_new')}
        description={t('modal_desc')}
        size="lg"
        footer={
          <div className="flex gap-3 pt-2">
            <button onClick={() => setShowModal(false)} disabled={saving} className="flex-1 border border-white/10 rounded-xl py-2.5 text-sm disabled:opacity-50">Annuler</button>
            <button
              onClick={handleSave}
              disabled={saving || wholesaleTierLoading}
              className="flex-1 bg-gold text-black rounded-xl py-2.5 text-sm font-bold disabled:opacity-50"
            >
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        }
      >
        <div className="space-y-5">

          {/* ── 1. Essence selector ─ always at the top ─────────────────── */}
          <div>
            <label className="block text-xs font-bold text-foreground/40 uppercase tracking-wider mb-1.5">
              Essence de base *
            </label>
            <div className="relative">
              <div
                data-field="essence"
                className={`w-full bg-white/5 border rounded-xl px-3 py-2.5 text-sm outline-none cursor-pointer flex items-center justify-between gap-2 ${formErrors.essence ? 'border-red-500/50' : 'border-white/10 hover:border-white/20'}`}
                onClick={() => setShowEssenceDropdown(v => !v)}
              >
                <span className={form.essence ? 'text-foreground' : 'text-foreground/40'}>
                  {form.essence
                    ? (() => {
                        const found = essences.find((e: any) => String(e.id) === form.essence);
                        return found ? `${found.nom}${found.marque ? ` — ${found.marque}` : ''}` : `Essence #${form.essence}`;
                      })()
                    : (isEn ? 'Choose an essence…' : 'Choisir une essence…')}
                </span>
                <Search size={14} className="text-foreground/40 shrink-0" />
              </div>
              {formErrors.essence && <p className="mt-1 text-xs text-red-500">{formErrors.essence}</p>}

              {showEssenceDropdown && (
                <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-neutral-900 border border-white/10 rounded-xl shadow-xl overflow-hidden">
                  <div className="p-2 border-b border-white/10">
                    <input
                      autoFocus
                      value={essenceSearch}
                      onChange={e => setEssenceSearch(e.target.value)}
                      placeholder={isEn ? 'Search essence…' : 'Rechercher une essence…'}
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-foreground outline-none focus:border-gold/50 placeholder:text-foreground/30"
                    />
                  </div>
                  <div className="max-h-52 overflow-y-auto">
                    {essences
                      .filter((e: any) =>
                        !essenceSearch ||
                        e.nom?.toLowerCase().includes(essenceSearch.toLowerCase()) ||
                        e.marque?.toLowerCase().includes(essenceSearch.toLowerCase())
                      )
                      .map((e: any) => (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => selectEssence(e)}
                          className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-white/10 ${String(e.id) === form.essence ? 'text-gold bg-gold/10' : 'text-foreground'}`}
                        >
                          <span className="font-medium">{e.nom}</span>
                          {e.marque && <span className="text-foreground/40 ml-2 text-xs">— {e.marque}</span>}
                          {e.categorie && <span className="ml-2 text-[10px] uppercase tracking-wider text-foreground/30">{e.categorie.replace('_', ' ')}</span>}
                        </button>
                      ))}
                    {essences.filter((e: any) =>
                      !essenceSearch ||
                      e.nom?.toLowerCase().includes(essenceSearch.toLowerCase()) ||
                      e.marque?.toLowerCase().includes(essenceSearch.toLowerCase())
                    ).length === 0 && (
                      <p className="text-center text-xs text-foreground/30 italic py-4">
                        {isEn ? 'No essence found.' : 'Aucune essence trouvée.'}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ── Derived fields (read-only, populated from essence) ─────────── */}
          {form.essence && (
            <div className="rounded-xl border border-white/8 bg-white/[0.02] px-4 py-3 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-foreground/35 mb-2">
                {isEn ? 'Details from selected essence' : 'Détails issus de l\'essence'}
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-foreground/40 mb-0.5">{isEn ? 'Brand' : 'Marque'}</p>
                  <p className="font-medium text-foreground">{form.marque || '—'}</p>
                </div>
                <div>
                  <p className="text-foreground/40 mb-0.5">{isEn ? 'Category' : 'Catégorie'}</p>
                  <p className="font-medium text-foreground capitalize">{form.categorie?.replace('_', ' ') || '—'}</p>
                </div>
                
              </div>
              
            </div>
          )}

          

          {/* ── 3. Size + Stock ────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-foreground/40 uppercase tracking-wider mb-1.5">
                {isEn ? 'Size (ml) *' : 'Taille (ml) *'}
              </label>
              <input
                data-field="taille_ml"
                type="number"
                value={form.taille_ml}
                onChange={(e) => updateFormField('taille_ml', e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold/50"
              />
              {formErrors.taille_ml && <p className="mt-1 text-xs text-red-500">{formErrors.taille_ml}</p>}
            </div>
          </div>

          {/* ── 4. Price + Promo ───────────────────────────────────────────── */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-foreground/40 uppercase tracking-wider mb-1.5">
                {isEn ? 'Price (FCFA) *' : 'Prix (FCFA) *'}
              </label>
              <input
                data-field="prix"
                type="number"
                value={form.prix}
                onChange={(e) => updateFormField('prix', e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold/50"
              />
              {formErrors.prix && <p className="mt-1 text-xs text-red-500">{formErrors.prix}</p>}
            </div>
            <div>
              <label className="block text-xs font-bold text-foreground/40 uppercase tracking-wider mb-1.5">
                {isEn ? 'Promo price' : 'Prix promo'} <span className="text-foreground/30 normal-case font-normal">(optionnel)</span>
              </label>
              <input
                data-field="prix_promotionnel"
                type="number"
                value={form.prix_promotionnel}
                onChange={(e) => updateFormField('prix_promotionnel', e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold/50"
              />
              {formErrors.prix_promotionnel && <p className="mt-1 text-xs text-red-500">{formErrors.prix_promotionnel}</p>}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-gold/20 bg-gold/5 p-4">
            <div>
              <p className="text-xs font-semibold text-gold">{isEn ? 'Wholesale price' : 'Prix de gros'}</p>
              <p className="mt-1 text-[10px] text-foreground/45">
                {isEn ? 'Sets or updates the lowest quantity tier for this bottled oil.' : 'Définit ou modifie le palier de quantité minimal de cette huile conditionnée.'}
              </p>
            </div>
            {wholesaleTierLoading ? (
              <div className="flex items-center gap-2 text-xs text-foreground/45" role="status">
                <Loader2 size={13} className="animate-spin" />
                {isEn ? 'Loading existing wholesale settings…' : 'Chargement des paramètres de gros…'}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-foreground/40">
                    {isEn ? 'Minimum quantity' : 'Quantité minimale'}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.wholesale_quantite_min}
                    onChange={event => updateFormField('wholesale_quantite_min', event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold/50"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-foreground/40">
                    {isEn ? 'Wholesale unit price (FCFA)' : 'Prix unitaire de gros (FCFA)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.wholesale_prix_unitaire}
                    onChange={event => updateFormField('wholesale_prix_unitaire', event.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold/50"
                  />
                </div>
              </div>
            )}
            {wholesaleTierError && <p className="text-xs text-amber-400" role="status">{wholesaleTierError}</p>}
          </div>

          {tagTypes.length > 0 && (
            <div className="space-y-3 rounded-xl border border-white/8 bg-white/[0.02] p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-foreground/35">
                {isEn ? 'Tags' : 'Tags'}
              </p>
              {tagTypes.map((tagType) => (
                <div key={tagType.id}>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-foreground/40">
                    {tagType.nom}
                  </label>
                  <input
                    value={tagValues[tagType.id] ?? ''}
                    onChange={(e) => updateTagValue(Number(tagType.id), e.target.value)}
                    placeholder={tagType.nom}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold/50"
                  />
                </div>
              ))}
            </div>
          )}

          {/* ── 5. Active toggle ──────────────────────────────────────────── */}
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <div
              onClick={() => setForm(f => ({ ...f, actif: !f.actif }))}
              className={`w-10 h-5 rounded-full transition-all relative flex-shrink-0 ${form.actif ? 'bg-gold' : 'bg-white/10'}`}
            >
              <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${form.actif ? 'left-5' : 'left-0.5'}`} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{isEn ? 'Active product' : 'Produit actif'}</p>
              <p className="text-[10px] text-foreground/40">{isEn ? 'Visible in shop' : 'Visible dans la boutique'}</p>
            </div>
          </label>

          {/* ── Error banner ─────────────────────────────────────────────── */}
          {formError && (
            <p className="text-sm font-semibold text-red-500 bg-red-500/10 border border-red-500/20 px-4 py-2.5 rounded-xl text-center whitespace-pre-line">
              {formError}
            </p>
          )}
        </div>
      </SlideOver>
    </div>
  );
}