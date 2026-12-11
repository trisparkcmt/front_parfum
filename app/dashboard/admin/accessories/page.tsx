'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Search, Plus, Edit2, Trash2, Loader2, SlidersHorizontal, X, Tag, Layers, Palette, DollarSign, Boxes, AlertCircle, ChevronDown, Video } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { shopService, adminService, boutiqueService } from '@/services/apiService';
import { useToastStore } from '@/store/useToastStore';
import { useCatalogPermissions } from '@/hooks/useCatalogPermissions';
import CatalogAccessNotice from '@/components/catalog/CatalogAccessNotice';
import { extractCatalogList, fetchAllCatalogPages, extractCatalogMeta } from '@/lib/catalogUtils';
import { MultiImageUpload } from '@/components/MultiImageUpload';
import { VideoUploadField } from '@/components/admin/VideoUploadField';
import { CreateCategoryModal } from '@/components/CreateCategoryModal';
import { useAuthStore } from '@/store/useAuthStore';
import AppImage from '@/components/ui/AppImage';
import { SlideOver } from '@/components/ui/SlideOver';
import { InlineCell } from '@/components/admin/InlineCell';
import { TablePagination } from '@/components/admin/TablePagination';
import { useTranslation } from 'react-i18next';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

/* ── Inline translations ─────────────────────────────────────────────────── */
const T = {
  fr: {
    title: 'Accessoires',
    subtitle: 'Bijoux, montres et autres accessoires',
    add: 'Ajouter',
    all: 'Tous',
    delete_selected: 'Supprimer',
    search_placeholder: 'Rechercher par nom…',
    filter_brand: 'Marque',
    filter_all: 'Toutes',
    filter_material: 'Matière',
    filter_color: 'Couleur',
    filter_stock: 'Stock',
    filter_in_stock: 'En stock',
    filter_low_stock: 'Stock faible',
    col_accessory: 'Accessoire',
    col_type: 'Type',
    col_price: 'Prix vente',
    col_margin: 'Bénéfice unitaire',
    col_stock: 'Stock',
    col_actions: 'Actions',
    no_results: 'Aucun accessoire trouvé.',
    loading: 'Chargement des accessoires…',
    not_defined: 'Non défini',
    units: 'unités',
    modal_title_edit: "Modifier l'accessoire",
    modal_title_new: 'Ajouter un accessoire',
    section_id: 'Identification',
    section_pricing: 'Tarification & réduction',
    section_stock: 'Stock & logistique',
    section_specs: 'Caractéristiques & stock',
    section_media: 'Visuels',
    section_desc: 'Descriptions',
    field_brand: 'Marque *',
    field_name: 'Nom *',
    field_sku: 'SKU / Référence',
    field_type: "Type d'accessoire *",
    field_price: 'Prix unitaire (FCFA) *',
    field_purchase: "Prix d'achat (FCFA)",
    field_promo: 'Prix promotionnel (FCFA)',
    field_stock: 'Quantité en stock *',
    field_alert: "Seuil d'alerte",
    field_weight: 'Poids (g)',
    field_material: 'Matière',
    field_color: 'Couleur',
    field_size: 'Taille',
    field_desc_short: 'Description courte',
    field_desc_long: 'Description longue',
    field_desc_ai: 'Description IA',
    margin_label: 'Bénéfice estimé :',
    active_label: 'Actif / visible dans la boutique',
    choose_type: 'Choisir un type',
    confirm_delete: 'Voulez-vous vraiment supprimer cet accessoire ?',
    confirm_bulk: 'Supprimer',
    accessory: 'accessoire(s)',
    toast_load_error: 'Erreur lors du chargement des accessoires',
    toast_types_error: "Erreur lors du chargement des types d'accessoires",
    toast_create_ok: 'Accessoire créé avec succès',
    toast_update_ok: 'Accessoire mis à jour avec succès',
    toast_save_error: 'Erreur lors de la sauvegarde',
    toast_delete_ok: 'Accessoire supprimé avec succès',
    toast_delete_error: 'Erreur lors de la suppression',
    toast_patch_error: 'Erreur lors de la mise à jour',
    toast_bulk_ok: 'supprimé(s)',
    toast_bulk_error: 'Erreur lors de la suppression en masse',
    toast_type_added: "Type d'accessoire ajouté avec succès",
    err_brand: 'La marque est requise',
    err_name: 'Le nom est requis',
    err_price: 'Le prix unitaire est requis',
    err_type: "Le type d'accessoire est requis",
    err_stock: 'La quantité en stock est requise',
    new_type: 'Nouveau type…',
    manage_types: 'Gérer les types',
    admin_badge: 'Admin',
  },
  en: {
    title: 'Accessories',
    subtitle: 'Jewellery, watches and other accessories',
    add: 'Add',
    all: 'All',
    delete_selected: 'Delete',
    search_placeholder: 'Search by name…',
    filter_brand: 'Brand',
    filter_all: 'All',
    filter_material: 'Material',
    filter_color: 'Color',
    filter_stock: 'Stock',
    filter_in_stock: 'In stock',
    filter_low_stock: 'Low stock',
    col_accessory: 'Accessory',
    col_type: 'Type',
    col_price: 'Sale price',
    col_margin: 'Unit margin',
    col_stock: 'Stock',
    col_actions: 'Actions',
    no_results: 'No accessories found.',
    loading: 'Loading accessories…',
    not_defined: 'Not defined',
    units: 'units',
    modal_title_edit: 'Edit accessory',
    modal_title_new: 'Add accessory',
    section_id: 'Identification',
    section_pricing: 'Pricing & discount',
    section_stock: 'Stock & logistics',
    section_specs: 'Specs & stock',
    section_media: 'Visuals',
    section_desc: 'Descriptions',
    field_brand: 'Brand *',
    field_name: 'Name *',
    field_sku: 'SKU / Reference',
    field_type: 'Accessory type *',
    field_price: 'Unit price (FCFA) *',
    field_purchase: 'Purchase price (FCFA)',
    field_promo: 'Promotional price (FCFA)',
    field_stock: 'Stock quantity *',
    field_alert: 'Alert threshold',
    field_weight: 'Weight (g)',
    field_material: 'Material',
    field_color: 'Color',
    field_size: 'Size',
    field_desc_short: 'Short description',
    field_desc_long: 'Long description',
    field_desc_ai: 'AI description',
    margin_label: 'Estimated margin:',
    active_label: 'Active / visible in the shop',
    choose_type: 'Choose a type',
    confirm_delete: 'Are you sure you want to delete this accessory?',
    confirm_bulk: 'Delete',
    accessory: 'accessory(ies)',
    toast_load_error: 'Error loading accessories',
    toast_types_error: 'Error loading accessory types',
    toast_create_ok: 'Accessory created successfully',
    toast_update_ok: 'Accessory updated successfully',
    toast_save_error: 'Error saving',
    toast_delete_ok: 'Accessory deleted successfully',
    toast_delete_error: 'Error deleting',
    toast_patch_error: 'Error updating',
    toast_bulk_ok: 'deleted',
    toast_bulk_error: 'Error during bulk delete',
    toast_type_added: 'Accessory type added successfully',
    err_brand: 'Brand is required',
    err_name: 'Name is required',
    err_price: 'Unit price is required',
    err_type: 'Accessory type is required',
    err_stock: 'Stock quantity is required',
    new_type: 'New type…',
    manage_types: 'Manage types',
    admin_badge: 'Admin',
  },
} as const;
type TKey = keyof typeof T.fr;

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

// ─────────────────────────────────────────────────────────────────────────
// Form primitives — shared visual language for every field in the modal
// ─────────────────────────────────────────────────────────────────────────

function FormSection({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-4 border-t border-white/8 pt-6 first:border-t-0 first:pt-0">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-gold/75">
        {icon}{title}
      </p>
      {children}
    </section>
  );
}

function Field({
  label, required, error, children,
}: { label: React.ReactNode; required?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-foreground/55">
        {label}{required && <span className="ml-0.5 text-gold">*</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-[11px] text-red-400">{error}</p>}
    </div>
  );
}

const inputCls = 'w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-foreground outline-none transition-colors placeholder:text-foreground/30 focus:border-gold/50';

export default function AccessoriesPage() {
  const pathname = usePathname();
  const isBoutiqueContext = pathname?.includes('/dashboard/boutique');
  const catalogPermissions = useCatalogPermissions('accessoires');
  const permissions = isBoutiqueContext
    ? { ...catalogPermissions, canCreate: true, canUpdate: true, canDelete: true }
    : catalogPermissions;
  const { user } = useAuthStore();
  const isAdmin = Boolean(user?.is_staff || user?.is_superuser || user?.role === 'superadmin');
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en') ?? false;
  const t = (k: TKey) => isEn ? T.en[k] : T.fr[k];
  const [accessories, setAccessories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string>('all');
  const [marqueFilter, setMarqueFilter] = useState('');
  const [matiereFilter, setMatiereFilter] = useState('');
  const [couleurFilter, setCouleurFilter] = useState('');
  const [enStockFilter, setEnStockFilter] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingAccessory, setEditingAccessory] = useState<any | null>(null);
  const [selectedAccessories, setSelectedAccessories] = useState<Set<string>>(new Set());
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [promoForm, setPromoForm] = useState({
    taux_reduction: '',
    date_debut: '',
    date_fin: '',
    message_promotion: '',
  });
  const [expandedRow, setExpandedRow] = useState<string | null>(null);
  const [imageFiles, setImageFiles] = useState<{ [key: string]: File | null }>({
    image_principale: null,
    image_supp_1: null,
    image_supp_2: null,
    image_supp_3: null,
    image_supp_4: null,
  });
  const [existingImages, setExistingImages] = useState<Partial<Record<'image_principale' | 'image_supp_1' | 'image_supp_2' | 'image_supp_3' | 'image_supp_4', string | null>>>({});
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoRemoved, setVideoRemoved] = useState(false);
  const [videoInitial, setVideoInitial] = useState<string | null>(null);
  const [videoUploadKey, setVideoUploadKey] = useState(0);
  const [accessoryTypes, setAccessoryTypes] = useState<any[]>([]);
  const [tagTypes, setTagTypes] = useState<Array<{ id: number; nom: string; slug?: string }>>([]);
  const [tagValues, setTagValues] = useState<Record<number, string>>({});
  const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);

  // Consolidate form state into a single object based on requested schema
  const [form, setForm] = useState({
    marque: '',
    nom: '',
    reference_sku: '',
    type_accessoire: '',
    description_courte: '',
    description_longue: '',
    description_ia: '',
    matiere: '',
    couleur: '',
    taille: '',
    prix_unitaire: '',
    prix_achat: '',
    prix_promotionnel: '',
    stock_quantite: '',
    seuil_alerte_stock: '',
    poids_grammes: '',
    actif: true,
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { addToast } = useToastStore();

  // ── Server-side pagination state ──────────────────────────────────────────
  const ITEMS_PER_PAGE = 50;
  const [currentPage, setCurrentPage] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const activeRequestRef = useRef(0);

  const fetchAccessories = useCallback(async (page = 1, silent = false) => {
    if (!permissions.canRead) return;
    const requestId = ++activeRequestRef.current;
    const savedScrollY = silent ? window.scrollY : 0;
    try {
      if (!silent) setLoading(true);
      let data;
      if (isBoutiqueContext) {
        const bParams: Record<string, unknown> = { type: 'accessoire', page, page_size: 50 };
        if (search.trim()) bParams.search = search.trim();
        if (filter !== 'all') bParams.categorie = filter;
        data = await boutiqueService.getProduits(bParams as any);
      } else {
        const params: Record<string, unknown> = { page, limit: 50 };
        if (search.trim()) params.search = search.trim();
        if (filter !== 'all') params.type_accessoire = Number(filter);
        if (marqueFilter) params.marque = marqueFilter;
        if (matiereFilter) params.matiere = matiereFilter;
        if (couleurFilter) params.couleur = couleurFilter;
        if (enStockFilter === 'true') params.en_stock = true;
        if (enStockFilter === 'false') params.en_stock = false;
        data = await shopService.getAccessories(params as Parameters<typeof shopService.getAccessories>[0]);
      }
      if (requestId !== activeRequestRef.current) return;

      const { items, total, pages, currentPage: apiPage } = extractCatalogMeta<any>(data);
      setAccessories(items);
      setTotalItems(total);
      setTotalPages(pages);
      setCurrentPage(apiPage);
      if (silent) requestAnimationFrame(() => window.scrollTo({ top: savedScrollY, behavior: 'instant' }));
    } catch {
      if (requestId === activeRequestRef.current) {
        addToast(t('toast_load_error'), 'error');
      }
    } finally {
      if (requestId === activeRequestRef.current) {
        if (!silent) setLoading(false);
      }
    }
  }, [search, filter, marqueFilter, matiereFilter, couleurFilter, enStockFilter, addToast, permissions.canRead]);

  // Fetch page 1 when search or filters change
  useEffect(() => {
    setCurrentPage(1);
    const timer = setTimeout(() => {
      fetchAccessories(1, false);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, filter, marqueFilter, matiereFilter, couleurFilter, enStockFilter, createdFrom, createdTo, fetchAccessories]);


  // Load accessory types for dropdowns and filtering
  useEffect(() => {
    shopService.getAccessoryTypes()
      .then(data => {
        const list = data.results || data.resultats || (Array.isArray(data) ? data : []);
        setAccessoryTypes(list);
      })
      .catch(() => addToast(t('toast_types_error'), 'error'));

    shopService.getTags()
      .then(data => {
        const list = data.results || data.resultats || (Array.isArray(data) ? data : []);
        setTagTypes(list);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addToast]);

  const updateTagValue = (tagId: number, value: string) => {
    setTagValues(prev => ({ ...prev, [tagId]: value }));
  };

  const handleOpenAdd = () => {
    if (!permissions.canCreate) return;
    setEditingAccessory(null);
    setFormErrors({});
    setForm({
      marque: '',
      nom: '',
      reference_sku: '',
      type_accessoire: accessoryTypes[0]?.id ? String(accessoryTypes[0].id) : '',
      description_courte: '',
      description_longue: '',
      description_ia: '',
      matiere: '',
      couleur: '',
      taille: '',
      prix_unitaire: '',
      prix_achat: '',
      prix_promotionnel: '',
      stock_quantite: '',
      seuil_alerte_stock: '',
      poids_grammes: '',
      actif: true,
    });
    setImageFiles({
      image_principale: null,
      image_supp_1: null,
      image_supp_2: null,
      image_supp_3: null,
      image_supp_4: null,
    });
    setExistingImages({});
    setVideoFile(null);
    setVideoRemoved(false);
    setVideoInitial(null);
    setVideoUploadKey((key) => key + 1);
    setTagValues({});
    setShowModal(true);
  };

  const handleOpenEdit = (acc: any) => {
    if (!permissions.canUpdate) return;
    setEditingAccessory(acc);
    setFormErrors({});
    setForm({
      marque: acc.marque || 'Accessoire Exclusif',
      nom: acc.nom || '',
      reference_sku: acc.reference_sku || '',
      type_accessoire: String(acc.type_accessoire?.id || acc.type_accessoire || ''),
      description_courte: acc.description_courte || '',
      description_longue: acc.description_longue || '',
      description_ia: acc.description_ia || '',
      matiere: acc.matiere || '',
      couleur: acc.couleur || '',
      taille: acc.taille || '',
      prix_unitaire: String(acc.prix_unitaire || ''),
      prix_achat: acc.prix_achat ? String(acc.prix_achat) : '',
      prix_promotionnel: acc.prix_promotionnel ? String(acc.prix_promotionnel) : '',
      stock_quantite: String(acc.stock_quantite || ''),
      seuil_alerte_stock: String(acc.seuil_alerte_stock || '3'),
      poids_grammes: String(acc.poids_grammes || ''),
      actif: acc.actif !== undefined ? Boolean(acc.actif) : true,
    });
    setImageFiles({
      image_principale: null,
      image_supp_1: null,
      image_supp_2: null,
      image_supp_3: null,
      image_supp_4: null,
    });
    setExistingImages({
      image_principale: acc.image_principale || acc.image || null,
      image_supp_1: acc.image_supp_1 || null,
      image_supp_2: acc.image_supp_2 || null,
      image_supp_3: acc.image_supp_3 || null,
      image_supp_4: acc.image_supp_4 || null,
    });
    setVideoFile(null);
    setVideoRemoved(false);
    setVideoInitial(acc.video || null);
    setVideoUploadKey((key) => key + 1);
    const nextTagValues: Record<number, string> = {};
    (Array.isArray((acc as any).tags) ? (acc as any).tags : []).forEach((tag: any) => {
      const tagId = Number(tag.tag ?? tag.id ?? 0);
      const val = tag.valeur !== undefined && tag.valeur !== '' ? String(tag.valeur) : (tag.nom || tag.name || 'true');
      if (tagId > 0) nextTagValues[tagId] = val;
    });
    setTagValues(nextTagValues);
    setShowModal(true);
  };

  const updateForm = (field: keyof typeof form, value: string | boolean) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleAddType = async (name: string) => {
    const newType = await shopService.createAccessoryType({ nom: name });
    setAccessoryTypes(prev => [...prev, newType]);
    updateForm('type_accessoire', String(newType.id));
    addToast(t('toast_type_added'), 'success');
  };

  const handleSave = async () => {
    if (!permissions.canCreate && !permissions.canUpdate) return;

    // Clear previous error
    setFormError(null);

    const errors: Record<string, string> = {};
    if (!form.marque) errors.marque = t('err_brand');
    if (!form.nom) errors.nom = t('err_name');
    if (!form.prix_unitaire) errors.prix_unitaire = t('err_price');
    if (!form.type_accessoire) errors.type_accessoire = t('err_type');
    if (!form.stock_quantite) errors.stock_quantite = t('err_stock');

    setFormErrors(errors);

    if (Object.keys(errors).length > 0) {
      setTimeout(() => {
        const firstError = document.querySelector('[data-field="marque"], [data-field="nom"], [data-field="prix_unitaire"], [data-field="type_accessoire"], [data-field="stock_quantite"]') as HTMLElement | null;
        if (firstError) firstError.focus();
      }, 50);
      return;
    }

    setSaving(true);

    const formData = new FormData();
    Object.entries(form).forEach(([key, val]) => {
      // On s'assure d'envoyer les valeurs, y compris les booleans (actif)
      if (val !== undefined && val !== null && (val !== '' || typeof val === 'boolean')) {
        formData.append(key, String(val));
      } else if (editingAccessory && val === '') {
        formData.append(key, '');
      }
    });

    Object.entries(imageFiles).forEach(([key, file]) => {
      if (file instanceof File) {
        formData.append(key, file);
      }
    });
    if (videoFile) {
      formData.append('video', videoFile);
    } else if (videoRemoved) {
      formData.append('video', '');
    }
    Object.entries(existingImages).forEach(([key, url]) => {
      if (editingAccessory && url === null) formData.append(key, '');
    });

    const normalizedTags = Object.entries(tagValues)
      .filter(([, value]) => typeof value === 'string' && value.trim() !== '')
      .map(([tagId, valeur]) => ({ tag: Number(tagId), valeur: valeur.trim() }));
    formData.append('tags', JSON.stringify(normalizedTags));
    formData.append('tag_ids', JSON.stringify(normalizedTags.map(t => t.tag)));

    try {
      if (editingAccessory) {
        const slugOrId = editingAccessory.slug || editingAccessory.id;
        await adminService.patchFormData(`shop/accessoires/${slugOrId}/`, formData);
        setAccessories(prev => prev.map(a =>
          (a.slug || a.id) === (editingAccessory.slug || editingAccessory.id)
            ? { ...a, ...Object.fromEntries(formData.entries()) }
            : a
        ));
        addToast(t('toast_update_ok'), 'success');
        setShowModal(false);
        setFormError(null);
        fetchAccessories(currentPage, true); // sync to get server-normalised data
      } else {
        await adminService.postFormData('shop/accessoires/', formData);
        addToast(t('toast_create_ok'), 'success');
        setShowModal(false);
        setFormError(null);
        fetchAccessories(1, true); // add new item
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || t('toast_save_error');
      setFormError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const patchAccessory = async (slugOrId: string, field: string, value: string) => {
    if (!permissions.canUpdate) return;
    const optVal = value === 'true' ? true : value === 'false' ? false : value;
    setAccessories(prev => prev.map(a =>
      (a.slug || a.id) === slugOrId ? { ...a, [field]: optVal } : a
    ));
    try {
      const fd = new FormData();
      fd.append(field, value);
      await adminService.patchFormData(`shop/accessoires/${slugOrId}/`, fd);
    } catch {
      addToast(t('toast_patch_error'), 'error');
      fetchAccessories(currentPage, true);
    }
  };

  const handleDelete = async (slug: string) => {
    if (!permissions.canDelete) return;
    if (!confirm(t('confirm_delete'))) return;
    // Optimistic: remove immediately
    const snapshot = accessories.find(a => (a.slug || a.id) === slug);
    setAccessories(prev => prev.filter(a => (a.slug || a.id) !== slug));
    try {
      await shopService.deleteAccessory(slug);
      addToast(t('toast_delete_ok'), 'success');
    } catch (error) {
      if (snapshot) setAccessories(prev => [snapshot, ...prev]);
      addToast(t('toast_delete_error'), 'error');
    }
  };

  const handleBulkDelete = async () => {
    if (!permissions.canDelete || selectedAccessories.size === 0) return;
    if (!confirm(`${t('confirm_bulk')} ${selectedAccessories.size} ${t('accessory')} ?`)) return;
    const slugs = Array.from(selectedAccessories);
    const snapshots = accessories.filter(a => slugs.includes(a.slug || a.id));
    setAccessories(prev => prev.filter(a => !slugs.includes(a.slug || a.id)));
    setSelectedAccessories(new Set());
    try {
      for (const slug of slugs) {
        try { await shopService.deleteAccessory(slug); } catch (e) { console.error(`Failed to delete ${slug}:`, e); }
      }
      addToast(t('toast_bulk_ok'), 'success');
    } catch (error) {
      setAccessories(prev => [...snapshots, ...prev]);
      addToast(t('toast_bulk_error'), 'error');
    }
  };

  const toggleSelectAccessory = (slug: string) => {
    setSelectedAccessories(prev => {
      const newSet = new Set(prev);
      if (newSet.has(slug)) {
        newSet.delete(slug);
      } else {
        newSet.add(slug);
      }
      return newSet;
    });
  };

  const handleBulkToggleActif = async (actif: boolean) => {
    if (!permissions.canUpdate || selectedAccessories.size === 0) return;
    const ids = Array.from(selectedAccessories);
    if (!confirm(`Voulez-vous ${actif ? 'activer' : 'désactiver'} ${ids.length} produit(s) sélectionné(s) ?`)) return;
    setAccessories(prev => prev.map(a => ids.includes(a.slug || a.id) ? { ...a, actif } : a));
    try {
      await Promise.all(ids.map(id => {
        const fd = new FormData();
        fd.append('actif', actif ? 'true' : 'false');
        return adminService.patchFormData(`shop/accessoires/${id}/`, fd);
      }));
      addToast('Produits mis à jour', 'success');
      fetchAccessories(currentPage, true);
    } catch {
      addToast(t('toast_patch_error'), 'error');
      fetchAccessories(currentPage, true);
    }
  };

  const handleBulkPromo = async () => {
    if (!permissions.canUpdate || selectedAccessories.size === 0) return;
    const ids = Array.from(selectedAccessories);
    const formData = new FormData();
    if (promoForm.taux_reduction) formData.append('taux_reduction', promoForm.taux_reduction);
    else formData.append('taux_reduction', '0');
    if (promoForm.date_debut) formData.append('date_debut', promoForm.date_debut);
    if (promoForm.date_fin) formData.append('date_fin', promoForm.date_fin);
    if (promoForm.message_promotion) formData.append('message_promotion', promoForm.message_promotion);
    try {
      await Promise.all(ids.map(id => adminService.patchFormData(`shop/accessoires/${id}/`, formData)));
      addToast('Promotion appliquée', 'success');
      setShowPromoModal(false);
      setPromoForm({ taux_reduction: '', date_debut: '', date_fin: '', message_promotion: '' });
      fetchAccessories(currentPage, true);
    } catch {
      addToast(t('toast_patch_error'), 'error');
    }
  };

  if (!permissions.canRead) {
    return (
      <div className="space-y-6">
        <CatalogAccessNotice permissions={permissions} resourceLabel="les accessoires" />
      </div>
    );
  }

  const activeFilterCount = [marqueFilter, matiereFilter, couleurFilter, enStockFilter, createdFrom, createdTo].filter(Boolean).length;

  const profitPreview = form.prix_unitaire && form.prix_achat
    ? (parseFloat(form.prix_unitaire) - parseFloat(form.prix_achat))
    : null;

  return (
    <div className="space-y-6">

      {/* Header --------------------------------------------------------- */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">{t('title')}</h1>
          <p className="mt-0.5 text-sm text-foreground/40">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          {selectedAccessories.size > 0 && permissions.canDelete && (
            <button
              onClick={handleBulkDelete}
              className="inline-flex items-center gap-2 rounded-lg bg-red-500/90 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-500"
            >
              <Trash2 size={14} />
              {t('delete_selected')} ({selectedAccessories.size})
            </button>
          )}
          {permissions.canCreate && (
            <button
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 rounded-lg bg-gold px-3.5 py-2 text-sm font-semibold text-black transition-colors hover:bg-gold/85"
            >
              <Plus size={14} />
              {t('add')}
            </button>
          )}
        </div>
      </div>

      <CatalogAccessNotice permissions={permissions} resourceLabel="les accessoires" />

      {/* Toolbar ---------------------------------------------------------- */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="shadow-black/30 shadow-sm flex min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
            <Search size={14} className="shrink-0 text-foreground/35" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t('search_placeholder')}
              className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-foreground/35"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-foreground/30 hover:text-foreground/60">
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setFilter('all')}
              className={cx(
                'rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                filter === 'all' ? 'border-gold/40 bg-gold/15 text-gold' : 'border-white/10 text-foreground/50 hover:border-white/20 hover:text-foreground/80'
              )}
            >
              {t('all')}
            </button>
            {accessoryTypes.map(type => (
              <button
                key={type.id}
                onClick={() => setFilter(String(type.id))}
                className={cx(
                  'rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                  filter === String(type.id) ? 'border-gold/40 bg-gold/15 text-gold' : 'border-white/10 text-foreground/50 hover:border-white/20 hover:text-foreground/80'
                )}
              >
                {type.nom}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowFilters(s => !s)}
            className={cx(
              'ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-colors',
              showFilters || activeFilterCount
                ? 'border-gold/30 bg-gold/10 text-gold'
                : 'border-white/10 text-foreground/55 hover:bg-white/6'
            )}
          >
            <SlidersHorizontal size={14} />
            Filtres
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-gold/25 px-1.5 text-[10px] font-bold text-gold">{activeFilterCount}</span>
            )}
          </button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:grid-cols-4">
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-foreground/35">{t('filter_brand')}</p>
              <input
                value={marqueFilter}
                onChange={e => setMarqueFilter(e.target.value)}
                placeholder={t('filter_all')}
                className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
              />
            </div>
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-foreground/35">{t('filter_material')}</p>
              <input
                value={matiereFilter}
                onChange={e => setMatiereFilter(e.target.value)}
                placeholder={t('filter_all')}
                className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
              />
            </div>
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-foreground/35">{t('filter_color')}</p>
              <input
                value={couleurFilter}
                onChange={e => setCouleurFilter(e.target.value)}
                placeholder={t('filter_all')}
                className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
              />
            </div>
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-foreground/35">Stock</p>
              <CustomSelect
                value={enStockFilter}
                onChange={setEnStockFilter}
                size="sm"
                options={[
                  { value: '', label: t('all') },
                  { value: 'true', label: t('filter_in_stock') },
                  { value: 'false', label: t('filter_low_stock') },
                ]}
              />
            </div>
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-foreground/35">{isEn ? 'Created from' : 'Créé du'}</p>
              <input type="date" value={createdFrom} onChange={e => setCreatedFrom(e.target.value)} className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-sm text-foreground outline-none focus:border-gold/50" />
            </div>
            <div>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-foreground/35">{isEn ? 'Created to' : 'Créé au'}</p>
              <input type="date" value={createdTo} onChange={e => setCreatedTo(e.target.value)} className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-sm text-foreground outline-none focus:border-gold/50" />
            </div>
          </div>
        )}
      </div>

      {/* List ----------------------------------------------------------------
          Two renderings of the same data:
          - Desktop (sm and up): full table, row click opens edit modal
          - Mobile (below sm): single-line compact rows that expand on tap
            for type/margin/actions; tapping the row itself opens edit modal
      -------------------------------------------------------------------- */}
      {/* Promo Modal */}
      {showPromoModal && (
        <Modal isOpen={showPromoModal} title="Appliquer une promotion" onClose={() => setShowPromoModal(false)}>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground/70">Taux de réduction (%)</label>
              <input type="number" value={promoForm.taux_reduction} onChange={(e) => setPromoForm(prev => ({ ...prev, taux_reduction: e.target.value }))} className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground/70">Date de début</label>
              <input type="datetime-local" value={promoForm.date_debut} onChange={(e) => setPromoForm(prev => ({ ...prev, date_debut: e.target.value }))} className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground/70">Date de fin</label>
              <input type="datetime-local" value={promoForm.date_fin} onChange={(e) => setPromoForm(prev => ({ ...prev, date_fin: e.target.value }))} className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground/70">Message de promotion</label>
              <input type="text" value={promoForm.message_promotion} onChange={(e) => setPromoForm(prev => ({ ...prev, message_promotion: e.target.value }))} className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none" />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button type="button" variant="ghost" onClick={() => setShowPromoModal(false)}>Annuler</Button>
              <Button type="button" variant="primary" onClick={handleBulkPromo}>Appliquer</Button>
            </div>
          </div>
        </Modal>
      )}

      <div className="shadow-black/30 shadow-sm min-h-[300px] overflow-hidden rounded-xl border border-white/10">
        {/* Selection Bar */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 bg-white/[0.01]">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/35">
            {selectedAccessories.size > 0 ? `${selectedAccessories.size} sélectionné(s)` : t('title')}
          </p>
          {selectedAccessories.size > 0 && (
            <div className="flex items-center gap-4">
              {permissions.canUpdate && (
                <>
                  <button onClick={() => setShowPromoModal(true)} className="text-xs font-medium text-gold hover:text-gold/80 transition-colors">Promo</button>
                  <button onClick={() => handleBulkToggleActif(true)} className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors">Activer</button>
                  <button onClick={() => handleBulkToggleActif(false)} className="text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors">Désactiver</button>
                </>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2.5 py-20 text-foreground/40">
            <Loader2 className="animate-spin text-gold" size={28} />
            <p className="text-xs">{t('loading')}</p>
          </div>
        ) : (
          <>
            {/* ── Mobile: compact expandable rows ─────────────────────── */}
            <div className="divide-y divide-white/5 sm:hidden">
              {accessories.map(a => {
                const rowId = a.slug || a.id;
                const aName = a.nom || 'Accessoire';
                const aPrice = a.prix_unitaire || 0;
                const aStock = a.stock_quantite || 0;
                const typeName = typeof a.type_accessoire === 'object'
                  ? a.type_accessoire?.nom
                  : (accessoryTypes.find(ty => ty.id === a.type_accessoire)?.nom || '—');
                const prixVenteNum = parseFloat(String(aPrice));
                const prixAchatNum = parseFloat(String(a.prix_achat || 0));
                const beneficeCalc = a.benefice_unitaire !== undefined
                  ? parseFloat(String(a.benefice_unitaire))
                  : (a.prix_unitaire && a.prix_achat ? prixVenteNum - prixAchatNum : null);
                const isExpanded = expandedRow === rowId;

                return (
                  <div key={rowId}>
                    <div
                      onClick={() => permissions.canUpdate && handleOpenEdit(a)}
                      className={cx(
                        'flex items-center gap-2.5 px-3 py-2.5',
                        permissions.canUpdate && 'cursor-pointer active:bg-white/[0.03]'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={selectedAccessories.has(rowId)}
                        onChange={() => toggleSelectAccessory(rowId)}
                        onClick={e => e.stopPropagation()}
                        className="rounded border-white/10 bg-white/5 text-gold focus:ring-gold"
                      />
                      <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/8 bg-white/[0.03]">
                        {a.image_principale ? (
                          <AppImage src={a.image_principale} alt={aName} fill className="object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-sm">👜</span>
                        )}
                      </div>
                      <p className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">{aName}</p>
                      <p className="shrink-0 whitespace-nowrap text-xs font-semibold tabular-nums text-foreground">
                        {Number(aPrice).toLocaleString()} F
                      </p>
                      <span className="shrink-0 whitespace-nowrap text-[10px] tabular-nums text-foreground/45">
                        {aStock} {t('units')}
                      </span>
                      {/* Actif toggle switch */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          patchAccessory(rowId, 'actif', (a.actif !== false) ? 'false' : 'true');
                        }}
                        className={cx(
                          'relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 ml-1',
                          (a.actif !== false) ? 'bg-gold' : 'bg-white/20'
                        )}
                        disabled={!permissions.canUpdate}
                        title={(a.actif !== false) ? 'Désactiver' : 'Activer'}
                      >
                        <span className={cx(
                          'pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out',
                          (a.actif !== false) ? 'translate-x-3' : 'translate-x-0'
                        )} />
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); setExpandedRow(isExpanded ? null : rowId); }}
                        aria-label={isEn ? 'Toggle details' : 'Afficher les détails'}
                        className="shrink-0 rounded-md p-1 text-foreground/40 transition-colors hover:bg-white/6 hover:text-foreground/70"
                      >
                        <ChevronDown size={15} className={cx('transition-transform', isExpanded && 'rotate-180')} />
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="flex flex-wrap items-center gap-2 bg-white/[0.02] px-3 pb-3 pt-1">
                        <span className="rounded-full bg-white/6 px-2.5 py-1 text-[11px] font-medium text-foreground/60">
                          {typeName}
                        </span>
                        {isAdmin && beneficeCalc !== null && (
                          <span className={cx(
                            'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                            beneficeCalc >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                          )}>
                            +{beneficeCalc.toLocaleString()} FCFA
                          </span>
                        )}
                        <div className="ml-auto flex items-center gap-1">
                          {permissions.canUpdate && (
                            <button onClick={() => handleOpenEdit(a)} title="Modifier" className="rounded-md p-1.5 text-foreground/45 transition-colors hover:bg-gold/10 hover:text-gold">
                              <Edit2 size={14} />
                            </button>
                          )}
                          {permissions.canDelete && (
                            <button onClick={() => handleDelete(a.slug)} title="Supprimer" className="rounded-md p-1.5 text-foreground/45 transition-colors hover:bg-red-500/10 hover:text-red-400">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {accessories.length === 0 && (
                <p className="py-16 text-center text-sm italic text-foreground/30">{t('no_results')}</p>
              )}
            </div>

            {/* ── Desktop: full table ─────────────────────────────────── */}
            <div className="hidden sm:block sm:overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02]">
                    <th className="w-12 px-4 py-2.5">
                      <input
                        type="checkbox"
                        checked={accessories.length > 0 && accessories.every(a => selectedAccessories.has(a.slug || a.id))}
                        onChange={(e) => {
                          const pageIds = accessories.map(a => a.slug || a.id);
                          const allSelected = pageIds.every(id => selectedAccessories.has(id));
                          if (allSelected) {
                            setSelectedAccessories(prev => { const n = new Set(prev); pageIds.forEach(id => n.delete(id)); return n; });
                          } else {
                            setSelectedAccessories(prev => { const n = new Set(prev); pageIds.forEach(id => n.add(id)); return n; });
                          }
                        }}
                        className="rounded border-white/10 bg-white/5 text-gold focus:ring-gold"
                      />
                    </th>
                    <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/35">{t('col_accessory')}</th>
                    <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/35">{t('col_type')}</th>
                    <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/35">{t('col_price')}</th>
                    {isAdmin && (
                      <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/35">{t('col_margin')}</th>
                    )}
                    <th className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-foreground/35">{t('col_stock')}</th>
                    <th className="px-4 py-2.5 text-right text-[10px] font-semibold uppercase tracking-wider text-foreground/35">{t('col_actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {accessories.map(a => {
                    const rowId = a.slug || a.id;
                    const aName = a.nom || 'Accessoire';
                    const aPrice = a.prix_unitaire || 0;
                    const aStock = a.stock_quantite || 0;
                    const typeName = typeof a.type_accessoire === 'object'
                      ? a.type_accessoire?.nom
                      : (accessoryTypes.find(ty => ty.id === a.type_accessoire)?.nom || '—');

                    const prixVenteNum = parseFloat(String(aPrice));
                    const prixAchatNum = parseFloat(String(a.prix_achat || 0));
                    const beneficeCalc = a.benefice_unitaire !== undefined
                      ? parseFloat(String(a.benefice_unitaire))
                      : (a.prix_unitaire && a.prix_achat ? prixVenteNum - prixAchatNum : null);

                    return (
                      <tr
                        key={rowId}
                        onClick={() => permissions.canUpdate && handleOpenEdit(a)}
                        className={cx(
                          'group transition-colors hover:bg-white/[0.02]',
                          permissions.canUpdate && 'cursor-pointer'
                        )}
                      >
                        <td className="w-12 px-4 py-3" onClick={e => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedAccessories.has(rowId)}
                            onChange={() => toggleSelectAccessory(rowId)}
                            className="rounded border-white/10 bg-white/5 text-gold focus:ring-gold"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-white/8 bg-white/[0.03]">
                              {a.image_principale ? (
                                <AppImage src={a.image_principale} alt={aName} fill className="object-cover" />
                              ) : (
                                <span className="flex h-full w-full items-center justify-center text-base">👜</span>
                              )}
                            </div>
                            <div className="min-w-0" onClick={e => e.stopPropagation()}>
                              <p className="truncate text-xs font-medium text-foreground">
                                <InlineCell
                                  value={aName}
                                  onSave={v => patchAccessory(rowId, 'nom', v)}
                                  disabled={!permissions.canUpdate}
                                  className="font-medium text-foreground"
                                />
                              </p>
                              <p className="mt-0.5 font-mono text-[10px] uppercase text-foreground/30">{a.reference_sku || a.slug}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-white/6 px-2.5 py-1 text-[11px] font-medium text-foreground/60">
                              {typeName}
                            </span>
                            {/* Actif toggle switch */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                patchAccessory(rowId, 'actif', (a.actif !== false) ? 'false' : 'true');
                              }}
                              className={cx(
                                'relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 ml-1',
                                (a.actif !== false) ? 'bg-gold' : 'bg-white/20'
                              )}
                              disabled={!permissions.canUpdate}
                              title={(a.actif !== false) ? 'Désactiver' : 'Activer'}
                            >
                              <span className={cx(
                                'pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out',
                                (a.actif !== false) ? 'translate-x-3' : 'translate-x-0'
                              )} />
                            </button>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-foreground" onClick={e => e.stopPropagation()}>
                          <InlineCell
                            value={String(aPrice)}
                            onSave={v => patchAccessory(rowId, 'prix_unitaire', v)}
                            disabled={!permissions.canUpdate}
                            inputType="number"
                            display={<>{Number(aPrice).toLocaleString()} FCFA</>}
                            className="font-semibold text-foreground tabular-nums"
                          />
                        </td>
                        {isAdmin && (
                          <td className="whitespace-nowrap px-4 py-3">
                            {beneficeCalc !== null ? (
                              <span className={cx(
                                'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                                beneficeCalc >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                              )}>
                                +{beneficeCalc.toLocaleString()} FCFA
                              </span>
                            ) : (
                              <span className="text-xs italic text-foreground/30">{t('not_defined')}</span>
                            )}
                          </td>
                        )}
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-foreground/55" onClick={e => e.stopPropagation()}>
                          <InlineCell
                            value={String(aStock)}
                            onSave={v => patchAccessory(rowId, 'stock_quantite', v)}
                            disabled={!permissions.canUpdate}
                            inputType="number"
                            display={<>{aStock} {t('units')}</>}
                            className="text-foreground/55 tabular-nums"
                          />
                        </td>
                        <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            {permissions.canUpdate && (
                              <button onClick={() => handleOpenEdit(a)} title="Modifier" className="rounded-md p-1.5 text-foreground/45 transition-colors hover:bg-gold/10 hover:text-gold">
                                <Edit2 size={14} />
                              </button>
                            )}
                            {permissions.canDelete && (
                              <button onClick={() => handleDelete(a.slug)} title="Supprimer" className="rounded-md p-1.5 text-foreground/45 transition-colors hover:bg-red-500/10 hover:text-red-400">
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {accessories.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-16 text-center text-sm italic text-foreground/30">{t('no_results')}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <TablePagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              itemsPerPage={ITEMS_PER_PAGE}
              onPageChange={(page) => { setCurrentPage(page); fetchAccessories(page); }}
              itemLabel={isEn ? 'accessories' : 'accessoires'}
            />
          </>
        )}
      </div>

      {/* ── Form modal ───────────────────────────────────────────────────── */}

      <SlideOver
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingAccessory ? t('modal_title_edit') : t('modal_title_new')}
        description={editingAccessory ? editingAccessory.nom : isEn ? 'New catalogue accessory' : 'Nouvel accessoire du catalogue'}
        size="3xl"
        footer={
          <div className="flex gap-3">
            <button onClick={handleSave} disabled={saving} className="flex-1 rounded-lg bg-gold py-2.5 text-sm font-semibold text-black transition-colors hover:bg-gold/85 disabled:opacity-60 flex items-center justify-center gap-2">
              {saving ? <Loader2 size={14} className="animate-spin" /> : null}
              {saving ? (isEn ? 'Saving…' : 'Enregistrement…') : (isEn ? 'Save' : 'Enregistrer')}
            </button>
            <button onClick={() => setShowModal(false)} className="rounded-lg border border-white/10 px-5 py-2.5 text-sm text-foreground/60 transition-colors hover:bg-white/6">
              {isEn ? 'Cancel' : 'Annuler'}
            </button>
          </div>
        }
      >
        {/* Error Banner */}
        {formError && (
          <div className="mb-4 rounded-xl bg-red-500/10 border border-red-500/20 p-4 flex items-start gap-3">
            <AlertCircle size={20} className="text-red-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-red-400">{isEn ? 'Save Error' : 'Erreur lors de la sauvegarde'}</p>
              <p className="mt-1 text-xs text-red-400/80">{formError}</p>
            </div>
            <button
              onClick={() => setFormError(null)}
              className="text-red-400/60 hover:text-red-400 transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.65fr_1fr] lg:items-start">
          <div className="space-y-6 rounded-2xl border border-white/10 bg-white/[0.02] p-5 sm:p-6">

            <FormSection title={t('section_id')} icon={<Tag size={11} />}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t('field_brand')} required error={formErrors.marque}>
                  <input
                    data-field="marque"
                    value={form.marque}
                    onChange={e => updateForm('marque', e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label={t('field_name')} required error={formErrors.nom}>
                  <input
                    data-field="nom"
                    value={form.nom}
                    onChange={e => updateForm('nom', e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label={t('field_type')} required error={formErrors.type_accessoire}>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 relative z-[9999]">
                      <CustomSelect
                        data-field="type_accessoire"
                        value={form.type_accessoire}
                        onChange={v => updateForm('type_accessoire', v)}
                        placeholder={t('choose_type')}
                        error={!!formErrors.type_accessoire}
                        options={accessoryTypes.map(ty => ({ value: String(ty.id), label: ty.nom }))}
                        className="relative z-[9999]"
                      />
                    </div>
                    {!isBoutiqueContext && (
                      <button
                        type="button"
                        onClick={() => setIsTypeModalOpen(true)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-gold/40 bg-gold/10 text-lg font-semibold text-gold transition-colors hover:bg-gold/20"
                        aria-label="Créer un nouveau type d'accessoire"
                        title="Créer un nouveau type d'accessoire"
                      >
                        +
                      </button>
                    )}
                  </div>
                </Field>
                <Field label={t('field_sku')} error={formErrors.reference_sku}>
                  <input
                    data-field="reference_sku"
                    value={form.reference_sku}
                    onChange={e => updateForm('reference_sku', e.target.value)}
                    placeholder="Optionnel"
                    className={inputCls}
                  />
                </Field>
              </div>
            </FormSection>

            <FormSection title={t('section_desc')} icon={<Layers size={11} />}>
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label={t('field_desc_short')} error={formErrors.description_courte}>
                    <textarea
                      data-field="description_courte"
                      value={form.description_courte}
                      onChange={e => updateForm('description_courte', e.target.value)}
                      rows={3}
                      className={cx(inputCls, 'resize-none')}
                    />
                  </Field>
                  <Field label={t('field_desc_ai')} error={formErrors.description_ia}>
                    <textarea
                      data-field="description_ia"
                      value={form.description_ia}
                      onChange={e => updateForm('description_ia', e.target.value)}
                      rows={3}
                      className={cx(inputCls, 'resize-none')}
                    />
                  </Field>
                </div>
                <Field label={t('field_desc_long')} error={formErrors.description_longue}>
                  <textarea
                    data-field="description_longue"
                    value={form.description_longue}
                    onChange={e => updateForm('description_longue', e.target.value)}
                    rows={3}
                    className={cx(inputCls, 'resize-none')}
                  />
                </Field>
              </div>
            </FormSection>

            <FormSection title={t('section_specs')} icon={<Palette size={11} />}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Field label={t('field_material')} error={formErrors.matiere}>
                  <input data-field="matiere" value={form.matiere} onChange={e => updateForm('matiere', e.target.value)} className={inputCls} />
                </Field>
                <Field label={t('field_color')} error={formErrors.couleur}>
                  <input data-field="couleur" value={form.couleur} onChange={e => updateForm('couleur', e.target.value)} className={inputCls} />
                </Field>
                <Field label={t('field_size')} error={formErrors.taille}>
                  <input data-field="taille" value={form.taille} onChange={e => updateForm('taille', e.target.value)} className={inputCls} />
                </Field>
                <Field label={t('field_stock')} required error={formErrors.stock_quantite}>
                  <input
                    data-field="stock_quantite"
                    type="number"
                    value={form.stock_quantite}
                    onChange={e => updateForm('stock_quantite', e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label={t('field_alert')} error={formErrors.seuil_alerte_stock}>
                  <input
                    data-field="seuil_alerte_stock"
                    type="number"
                    value={form.seuil_alerte_stock}
                    onChange={e => updateForm('seuil_alerte_stock', e.target.value)}
                    className={inputCls}
                  />
                </Field>
                <Field label={t('field_weight')} error={formErrors.poids_grammes}>
                  <input
                    data-field="poids_grammes"
                    type="number"
                    value={form.poids_grammes}
                    onChange={e => updateForm('poids_grammes', e.target.value)}
                    className={inputCls}
                  />
                </Field>
              </div>
              <label className="mt-4 flex items-center gap-2 text-xs text-foreground/70">
                <input
                  type="checkbox"
                  checked={form.actif}
                  onChange={e => setForm(prev => ({ ...prev, actif: Boolean(e.target.checked) }))}
                  className="rounded border-white/10 bg-white/5 text-gold focus:ring-gold"
                />
                <span>{t('active_label')}</span>
              </label>
            </FormSection>

            <FormSection title={t('section_pricing')} icon={<DollarSign size={11} />}>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t('field_price')} required error={formErrors.prix_unitaire}>
                    <input
                      data-field="prix_unitaire"
                      type="number"
                      value={form.prix_unitaire}
                      onChange={e => updateForm('prix_unitaire', e.target.value)}
                      className={inputCls}
                    />
                  </Field>
                  <Field label={t('field_promo')} error={formErrors.prix_promotionnel}>
                    <input
                      data-field="prix_promotionnel"
                      type="number"
                      value={form.prix_promotionnel}
                      onChange={e => updateForm('prix_promotionnel', e.target.value)}
                      placeholder="Optionnel"
                      className={inputCls}
                    />
                  </Field>
                </div>
                {isAdmin && (
                  <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                    <Field
                      label={
                        <span className="flex items-center gap-1.5 text-amber-400/90">
                          {t('field_purchase')}
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-400">{t('admin_badge')}</span>
                        </span>
                      }
                      error={formErrors.prix_achat}
                    >
                      <input
                        data-field="prix_achat"
                        type="number"
                        placeholder="ex : 3000"
                        value={form.prix_achat}
                        onChange={e => updateForm('prix_achat', e.target.value)}
                        className={cx(inputCls, 'border-amber-500/20')}
                      />
                    </Field>
                    {profitPreview !== null && (
                      <p className={cx('mt-2 text-xs font-medium', profitPreview >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                        {t('margin_label')} {profitPreview >= 0 ? '+' : ''}{profitPreview.toLocaleString()} FCFA
                      </p>
                    )}
                  </div>
                )}
              </div>
            </FormSection>

            <FormSection title="Tags" icon={<Tag size={11} />}>
              <div className="space-y-3">
                {tagTypes.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {tagTypes.map((tagType) => {
                      const isSelected = tagValues[tagType.id] !== undefined;
                      return (
                        <div key={tagType.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setTagValues(prev => {
                                    const next = { ...prev };
                                    delete next[tagType.id];
                                    return next;
                                  });
                                } else {
                                  updateTagValue(Number(tagType.id), tagType.nom || 'true');
                                }
                              }}
                              className={`flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all ${
                                isSelected
                                  ? 'bg-gold/20 border-gold text-gold shadow-sm shadow-gold/10'
                                  : 'bg-white/5 border-white/10 text-foreground/60 hover:text-foreground hover:bg-white/10'
                              }`}
                            >
                              <Tag size={12} />
                              <span>{tagType.nom}</span>
                            </button>
                            <span className="text-[10px] text-foreground/40 font-mono">
                              {isSelected ? 'Actif' : 'Inactif'}
                            </span>
                          </div>
                          {isSelected && (
                            <input
                              value={tagValues[tagType.id] ?? ''}
                              onChange={e => updateTagValue(Number(tagType.id), e.target.value)}
                              placeholder={`Valeur du tag (${tagType.nom})...`}
                              className={inputCls}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-foreground/40 italic">Aucun tag configuré dans le système.</p>
                )}
              </div>
            </FormSection>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 sm:p-6 lg:sticky lg:top-6">
            <p className="mb-4 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-gold/75">
              {t('section_media')}
            </p>
            <MultiImageUpload
              key={editingAccessory?.slug || editingAccessory?.id || 'new'}
              initialImages={existingImages}
              onExistingImagesChange={(changes) => setExistingImages(prev => ({ ...prev, ...changes }))}
              onImagesChange={(images) => setImageFiles(images)}
            />
            <div className="mt-6 border-t border-white/8 pt-5">
              <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-gold/75">
                <Video size={12} />
                {isEn ? 'Product video' : 'Vidéo produit'}
              </p>
              <VideoUploadField
                key={videoUploadKey}
                initialVideo={videoInitial}
                isEn={isEn}
                onChange={(file, removed) => {
                  setVideoFile(file);
                  setVideoRemoved(removed);
                }}
              />
            </div>
          </div>
        </div>
      </SlideOver>

      <CreateCategoryModal
        isOpen={isTypeModalOpen}
        onClose={() => setIsTypeModalOpen(false)}
        onSubmit={handleAddType}
        title="Nouveau type d'accessoire"
        categoryType="Type"
      />
    </div>
  );
}