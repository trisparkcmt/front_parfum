import { Product, ProductCategory, AccessorySubCategory } from '@/types';
import { shopService as apiShopService, labService } from './apiService';

export type ProductLookupKind = 'perfume' | 'accessory' | 'diffuseur' | 'essence' | 'finished-essence';

function getLookupOrder(preferredType?: ProductLookupKind): ProductLookupKind[] {
  if (preferredType === 'essence') {
    return ['essence', 'finished-essence'];
  }
  if (preferredType === 'finished-essence') {
    return ['finished-essence', 'essence'];
  }
  if (preferredType === 'diffuseur') {
    return ['diffuseur', 'accessory'];
  }
  if (preferredType === 'accessory') {
    return ['accessory', 'diffuseur'];
  }

  const base: ProductLookupKind[] = ['perfume', 'essence', 'finished-essence', 'accessory', 'diffuseur'];

  if (!preferredType) return base;

  const preferredIndex = base.indexOf(preferredType);
  if (preferredIndex === -1) return base;

  return [preferredType, ...base.filter((kind) => kind !== preferredType)];
}

// Internal map to store perfume category ID to frontend category type mapping
let _perfumeCategoriesMap: Map<number, ProductCategory> | null = null;
let _perfumeCategoryNames: Map<number, string> = new Map();

// Function to load perfume categories from the backend and populate the map
async function _loadPerfumeCategories() {
  if (_perfumeCategoriesMap) return; // Already loaded

  try {
    const response = await apiShopService.getPerfumeCategories();
    const categories = Array.isArray(response) ? response : (response.results || response.resultats || []);
    _perfumeCategoriesMap = new Map();
    categories.forEach((cat: any) => {
      const nomLower = cat.nom?.toLowerCase() || '';
      const frontendCategory: ProductCategory = 
        nomLower.includes('dupe') || nomLower.includes('inspiration') ? 'perfume-dupe' :
        'perfume-brand';
      _perfumeCategoriesMap?.set(cat.id, frontendCategory);
      _perfumeCategoryNames.set(cat.id, cat.nom);
    });
  } catch (error) {
    console.error('Failed to load perfume categories for mapping:', error);
    _perfumeCategoriesMap = new Map(); // Initialize as empty map to prevent repeated attempts
  }
}

// Helper to map backend perfume to frontend Product model
export function mapBackendPerfumeToProduct(p: any): Product {
  // Determine frontend category mapping
  let category: ProductCategory = 'perfume-brand'; // Default fallback

  // Prioritize mapping from backend category ID if available and loaded
  if (typeof p.categorie === 'number' && _perfumeCategoriesMap) {
    const mappedCategory = _perfumeCategoriesMap.get(p.categorie);
    if (mappedCategory) {
      category = mappedCategory;
    }
  } else if (typeof p.categorie === 'string') {
    // Fallback for cases where p.categorie might still be a string (e.g., old data or different endpoint)
    if (p.categorie === 'perfume-dupe') {
      category = 'perfume-dupe';
    } else if (p.categorie === 'numba-creation') {
      category = 'numba-creation';
    } else if (p.categorie === 'perfume-brand' || p.categorie === 'perfume') {
      category = 'perfume-brand';
    }
  } else if (typeof p.categorie === 'object' && p.categorie !== null) {
    category = 'perfume-brand';
  }

  // Apply keyword-based overrides/refinements if they are more specific
  if (p.nom?.toLowerCase().includes('dupe') || p.reference_sku?.startsWith('DUPE') || p.tags?.some((t: any) => t.nom === 'Dupe') || p.reference_sku?.includes('DP')) {
    category = 'perfume-dupe';
  }

  const images = collectProductImages(p);

  // Parse notes
  const top = p.notes_tete ? p.notes_tete.split(',').map((s: string) => s.trim()) : [];
  const middle = p.notes_coeur ? p.notes_coeur.split(',').map((s: string) => s.trim()) : [];
  const base = p.notes_fond ? p.notes_fond.split(',').map((s: string) => s.trim()) : [];

  return {
    id: String(p.id),
    name: p.nom,
    description: p.description_courte || p.description_longue || '',
    description_courte: p.description_courte || '',
    description_longue: p.description_longue || '',
    inspire_de: p.inspire_de || '',
    price: parseFloat(p.prix_actuel || p.prix_unitaire || '0'),
    originalPrice: parseFloat(p.prix_unitaire),
    taux_reduction: p.taux_reduction || (
      p.prix_unitaire && p.prix_actuel && parseFloat(p.prix_unitaire) > parseFloat(p.prix_actuel)
        ? String(Math.round((1 - parseFloat(p.prix_actuel) / parseFloat(p.prix_unitaire)) * 100))
        : undefined
    ),
    category: category,
    images,
    brand: p.marque || 'Exclusif Parfums',
    inStock: p.stock_quantite > 0 && !p.rupture_de_stock,
    stock_quantite: p.stock_quantite != null ? Number(p.stock_quantite) : undefined,
    rating: p.rating || 4.5,
    reviews: p.reviews || 12,
    notes: { top, middle, base },
    tags: normalizeProductTags(p.tags),
    volume: p.contenance_ml ? `${p.contenance_ml}ml` : '100ml',
    longevity: p.longevite || 'Longue durée',
    sillage: p.sillage || 'Modéré',
    gender: p.genre_cible === 'homme' ? 'masculine' : p.genre_cible === 'femme' ? 'feminine' : 'unisex',
    slug: p.slug || '',
    isFeatured: p.est_bestseller || p.est_nouveau || false,
    createdAt: p.date_creation || new Date().toISOString(),
    image_principale: p.image_principale || images[0],
    image_supp_1: p.image_supp_1 || images[1],
    is_favori: p.is_favori,
    relatedProducts: Array.isArray(p.produits_similaires)
      ? p.produits_similaires.map((sim: any) => ({
          id: String(sim.id),
          name: sim.nom,
          slug: sim.slug,
          price: parseFloat(sim.prix_actuel || sim.prix_unitaire || '0'),
          originalPrice: parseFloat(sim.prix_unitaire || sim.prix_actuel || '0'),
          images: sim.image_principale ? [sim.image_principale] : [],
          image_principale: sim.image_principale,
          description: '',
          category: category,
          inStock: true, // Optimistic, usually similar items endpoint doesn't return full stock
        }))
      : undefined,
  };
}

function collectProductImages(p: any): string[] {
  const images: string[] = [];
  if (p.image_principale) {
    images.push(p.image_principale);
  }
  for (const key of ['image_supp_1', 'image_supp_2', 'image_supp_3', 'image_supp_4'] as const) {
    if (p[key]) {
      images.push(p[key]);
    }
  }
  if (Array.isArray(p.images_supplementaires)) {
    p.images_supplementaires.forEach((img: any) => {
      if (img.image) {
        images.push(img.image);
      } else if (typeof img === 'string') {
        images.push(img);
      }
    });
  }
  return images;
}

function normalizeProductTags(rawTags: any): Array<{ id?: number; tag: number; tag_nom?: string; nom?: string; valeur: string }> {
  if (!Array.isArray(rawTags)) return [];

  return rawTags
    .filter(Boolean)
    .map((tag: any) => {
      const tagId = Number(tag?.tag ?? tag?.id ?? 0);
      const displayedName = tag?.tag_nom || tag?.nom || tag?.libelle || tag?.name || 'Tag';
      const value = tag?.valeur ?? tag?.value ?? '';

      return {
        id: tag?.id,
        tag: Number.isFinite(tagId) ? tagId : 0,
        tag_nom: displayedName,
        nom: displayedName,
        valeur: typeof value === 'string' ? value : String(value ?? ''),
      };
    })
    .filter((tag) => tag.valeur !== '');
}

function inferCatalogItemKind(item: any): 'perfume' | 'accessory' | 'diffuseur' | 'essence' | 'unknown' {
  const payload = item?.parfum ?? item?.accessoire ?? item?.produit ?? item?.essence ?? item;
  const typeTokens = [
    item?.type,
    item?.type_article,
    item?.type_produit,
    item?.kind,
    payload?.type,
    payload?.type_article,
    payload?.type_produit,
    payload?.kind,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // Essence / finished-essence detection — must come BEFORE perfume check
  // because essences can carry genre_cible / famille_olfactive which would
  // otherwise cause them to be misclassified as perfumes.
  if (
    typeTokens.includes('essence') ||
    typeTokens.includes('huile') ||
    typeTokens.includes('produit_fini') ||
    typeTokens.includes('produit-fini') ||
    item?.essence != null ||           // wrapper field used by catalog endpoints
    payload?.essence != null ||
    payload?.essence_id != null ||
    payload?.essence_details != null ||
    payload?.taille_ml != null ||      // ProduitFiniEssence-specific field
    payload?.prix_par_ml != null ||
    payload?.code_reference != null ||
    payload?.humeurs_compatibles != null ||
    payload?.stock_total_ml != null ||
    payload?.produits_finis != null || // parent essence object
    payload?.category === 'huile' ||
    payload?.categorie === 'huile' ||
    payload?.categorie === 'essence'
  ) {
    return 'essence';
  }

  if (typeTokens.includes('accessoire') || typeTokens.includes('accessory') || payload?.type_accessoire || payload?.type_nom) {
    return 'accessory';
  }
  if (typeTokens.includes('parfum') || typeTokens.includes('perfume')) {
    return 'perfume';
  }
  if (typeTokens.includes('diffuseur')) {
    return 'diffuseur';
  }

  if (payload?.notes_tete || payload?.notes_coeur || payload?.notes_fond || payload?.genre_cible || payload?.famille_olfactive || payload?.concentration) {
    return 'perfume';
  }
  if (payload?.type_accessoire || payload?.matiere || payload?.taille || payload?.couleur || payload?.accessoire_details) {
    return 'accessory';
  }

  return 'unknown';
}

function mapBackendCatalogItemToProduct(item: any): Product {
  const payload = item?.parfum ?? item?.accessoire ?? item?.produit ?? item?.essence ?? item;
  const kind = inferCatalogItemKind(item);

  switch (kind) {
    case 'accessory':
      return mapBackendAccessoryToProduct(payload);
    case 'diffuseur':
      return mapBackendDiffuseurToProduct(payload);
    case 'essence':
      // Route to the appropriate mapper depending on whether this is a
      // parent essence object (with produits_finis) or a finished-essence product.
      if (payload?.produits_finis != null) {
        return mapBackendEssenceToProduct(payload);
      }
      return mapBackendFinishedEssenceToProduct(payload);
    case 'perfume':
    default:
      return mapBackendPerfumeToProduct(payload);
  }
}

export function mapBackendDiffuseurToProduct(p: any): Product {
  const images = collectProductImages(p);

  return {
    id: String(p.id),
    name: p.nom || 'Diffuseur de Parfum',
    nom: p.nom,
    description: p.description || p.description_courte || p.description_longue || '',
    description_courte: p.description_courte,
    price: parseFloat(p.prix_unitaire || p.prix_actuel || '0'),
    prix_unitaire: p.prix_unitaire || p.prix_actuel,
    originalPrice: parseFloat(p.prix_unitaire || p.prix_actuel || '0'),
    category: 'accessory',
    subCategory: 'other',
    images,
    brand: p.marque || 'Exclusif Diffuseurs',
    inStock: p.stock_quantite > 0 && p.actif !== false,
    stock_quantite: p.stock_quantite != null ? Number(p.stock_quantite) : undefined,
    rating: 4.8,
    reviews: 12,
    slug: p.slug || String(p.id),
    createdAt: p.date_creation || new Date().toISOString(),
    image_principale: p.image_principale || images[0],
    video: p.video || undefined,
    type_technologie: p.type_technologie,
    is_new: p.est_nouveau,
    is_bestseller: p.est_bestseller,
    capacite_reservoir_ml: p.capacite_reservoir_ml,
    est_connecte: p.est_connecte,
    a_jeux_de_lumiere: p.a_jeux_de_lumiere,
    is_favori: p.is_favori,
  };
}

// Helper to map backend accessory to frontend Product model
export function mapBackendAccessoryToProduct(p: any): Product {
  const images = collectProductImages(p);

  // Determine subCategory
  let subCategory: AccessorySubCategory = 'other';
  const typeNom = p.type_accessoire?.nom?.toLowerCase() || p.type_nom?.toLowerCase() || '';
  if (typeNom.includes('montre') || typeNom.includes('watch')) {
    subCategory = 'watches';
  } else if (typeNom.includes('bijou') || typeNom.includes('jewelry') || typeNom.includes('collier') || typeNom.includes('bracelet') || typeNom.includes('bague')) {
    subCategory = 'jewelry';
  } else if (typeNom.includes('sac') || typeNom.includes('bag')) {
    subCategory = 'bags';
  } else if (typeNom.includes('lunette') || typeNom.includes('glass')) {
    subCategory = 'sunglasses';
  } else if (typeNom.includes('ceinture') || typeNom.includes('belt')) {
    subCategory = 'belts';
  }

  return {
    id: String(p.id),
    name: p.nom,
    description: p.description_courte || p.description_longue || '',
    description_courte: p.description_courte || '',
    description_longue: p.description_longue || '',
    price: parseFloat(p.prix_actuel || p.prix_unitaire || '0'),
    originalPrice: parseFloat(p.prix_unitaire),
    taux_reduction: p.taux_reduction || (
      p.prix_unitaire && p.prix_actuel && parseFloat(p.prix_unitaire) > parseFloat(p.prix_actuel)
        ? String(Math.round((1 - parseFloat(p.prix_actuel) / parseFloat(p.prix_unitaire)) * 100))
        : undefined
    ),
    category: 'accessory',
    subCategory,
    images,
    brand: p.marque || 'Exclusif Collection',
    inStock: (p.stock_quantite > 0 || p.en_stock !== false) && !p.rupture_de_stock,
    stock_quantite: p.stock_quantite != null ? Number(p.stock_quantite) : undefined,
    rating: p.rating || 4.5,
    reviews: p.reviews || 8,
    volume: p.taille ? `Taille ${p.taille}` : undefined,
    availableColors: p.couleur ? [p.couleur] : [],
    slug: p.slug || '',
    isFeatured: p.est_bestseller || false,
    createdAt: p.date_creation || new Date().toISOString(),
    image_principale: p.image_principale || images[0],
    image_supp_1: p.image_supp_1 || images[1],
    video: p.video || undefined,
    tags: normalizeProductTags(p.tags),
    is_favori: p.is_favori,
    relatedProducts: Array.isArray(p.produits_similaires)
      ? p.produits_similaires.map((sim: any) => ({
          id: String(sim.id),
          name: sim.nom,
          slug: sim.slug,
          price: parseFloat(sim.prix_actuel || sim.prix_unitaire || '0'),
          originalPrice: parseFloat(sim.prix_unitaire || sim.prix_actuel || '0'),
          images: sim.image_principale ? [sim.image_principale] : [],
          image_principale: sim.image_principale,
          description: '',
          category: 'accessory',
          inStock: true,
        }))
      : undefined,
  };
}

// Helper to map backend finished essence to frontend Product model
export function mapBackendFinishedEssenceToProduct(p: any): Product {
  const primaryImage = p.essence_details?.image_principale || p.essence?.image_principale || p.image_principale;
  const images = collectProductImages({ ...p, image_principale: primaryImage });
  const currentPrice = parseFloat(p.prix_actuel || p.prix || '0');
  const originalPrice = parseFloat(p.prix_original || p.prix_promotionnel || p.prix || '0');
  const hasReduction = Boolean(p.en_promotion || (originalPrice > currentPrice && currentPrice > 0));

  return {
    id: String(p.id),
    name: p.nom || p.essence_details?.nom || `Essence #${p.essence || p.id}`,
    description: p.description_courte || p.description_longue || p.description || '',
    price: currentPrice,
    originalPrice: hasReduction ? originalPrice : undefined,
    taux_reduction: p.taux_reduction || (
      hasReduction && originalPrice > 0
        ? String(Math.round((1 - currentPrice / originalPrice) * 100))
        : undefined
    ),
    category: 'huile',
    images,
    brand: p.marque || p.essence_details?.marque || 'Exclusif Collection',
    inStock: (Number(p.stock_quantite ?? p.stock_disponible ?? 1) > 0 && p.actif !== false),
    stock_quantite: p.stock_quantite != null ? Number(p.stock_quantite) : (p.stock_disponible != null ? Number(p.stock_disponible) : undefined),
    rating: p.rating || 4.8,
    reviews: p.reviews || 8,
    volume: p.taille_ml ? `${p.taille_ml}ml` : undefined,
    slug: p.slug || (p.essence_slug || p.essence_details?.slug || String(p.essence || p.id)),
    isFeatured: p.est_bestseller || (p.ventes && p.ventes > 0) || false,
    createdAt: p.date_creation || new Date().toISOString(),
    image_principale: primaryImage || images[0],
    image_supp_1: p.image_supp_1 || images[1],
    tags: normalizeProductTags(p.tags),
    // Essence-specific
    taille_ml: p.taille_ml ? Number(p.taille_ml) : undefined,
    stock_total_ml: p.stock_total_ml != null ? Number(p.stock_total_ml) : undefined,
    essence_id: p.essence != null ? Number(p.essence) : undefined,
    is_favori: p.is_favori,
  };
}

// Helper to map backend essence with produits_finis to Product model
export function mapBackendEssenceToProduct(e: any): Product {
  const images = collectProductImages(e);

  const activePF = (e.produits_finis || [])
    .filter((pf: any) => pf.actif !== false)
    .map((pf: any) => ({
      id: pf.id,
      taille_ml: Number(pf.taille_ml),
      prix: pf.prix,
      prix_promotionnel: pf.prix_promotionnel,
      prix_actuel: parseFloat(pf.prix_actuel || pf.prix || '0'),
      stock_disponible: Number(pf.stock_disponible ?? 0),
      actif: pf.actif !== false,
    }));

  const lowestPrice = activePF.reduce((min: number, pf: any) => {
    return min === 0 ? pf.prix_actuel : (pf.prix_actuel < min ? pf.prix_actuel : min);
  }, 0);

  const hasStock = activePF.length > 0
    ? activePF.some((pf: any) => pf.stock_disponible > 0)
    : (e.stock_total_ml != null ? Number(e.stock_total_ml) > 0 : true);

  const parseNotes = (val: any): string[] => {
    if (Array.isArray(val)) return val.filter(Boolean).map(String);
    if (typeof val === 'string' && val.trim()) {
      return val.split(',').map((s: string) => s.trim()).filter(Boolean);
    }
    return [];
  };

  const top = parseNotes(e.notes_tete);
  const middle = parseNotes(e.notes_coeur);
  const base = parseNotes(e.notes_fond);

  return {
    id: String(e.id),
    name: e.nom || `Essence #${e.id}`,
    nom: e.nom,
    description: e.description || e.description_ia || '',
    description_longue: e.description_longue || e.description_ia || '',
    price: lowestPrice || parseFloat(e.prix_par_ml || '0'),
    category: 'huile',
    images,
    brand: e.marque || 'Exclusif Collection',
    inStock: hasStock && e.actif !== false,
    rating: e.rating || 4.8,
    reviews: e.reviews || 15,
    slug: e.slug || String(e.id),
    createdAt: e.date_creation || new Date().toISOString(),
    image_principale: e.image_principale || images[0],
    image_supp_1: e.image_supp_1 || images[1],
    tags: normalizeProductTags(e.tags),
    stock_total_ml: e.stock_total_ml != null ? Number(e.stock_total_ml) : undefined,
    essence_id: Number(e.id),
    gender: e.genre_cible === 'homme' ? 'masculine' : e.genre_cible === 'femme' ? 'feminine' : 'unisex',
    notes: (top.length || middle.length || base.length) ? { top, middle, base } : undefined,
    produits_finis: activePF,
    intensite: e.intensite,
    genre_cible: e.genre_cible,
    categorie: e.categorie,
    code_reference: e.code_reference,
    famille_olfactive: Array.isArray(e.famille_olfactive) ? e.famille_olfactive : [],
    humeurs_compatibles: Array.isArray(e.humeurs_compatibles) ? e.humeurs_compatibles : [],
    occasions: Array.isArray(e.occasions) ? e.occasions : [],
    saisons_compatibles: Array.isArray(e.saisons_compatibles) ? e.saisons_compatibles : [],
    moments_journee: Array.isArray(e.moments_journee) ? e.moments_journee : [],
    prix_par_ml: e.prix_par_ml,
    origine_pays: e.origine_pays,
    concentration_max: e.concentration_max,
    couleur: e.couleur,
    duree: e.duree,
    is_favori: e.is_favori,
  };
}

export interface PerfumeFilterParams {
  famille_olfactive?: string;
  humeur?: string;
  saison?: string;
  occasion?: string;
  genre?: 'homme' | 'femme' | 'mixte';
  intensite?: 'légère' | 'moyenne' | 'forte' | 'très forte';
  contenance_ml?: number;
  prix_min?: number;
  prix_max?: number;
  est_nouveau?: boolean;
  est_bestseller?: boolean;
  search?: string;
  ordering?: string;
  categorie?: number;
  page?: number;
}

export interface PerfumePaginatedResponse {
  results: Product[];
  pages: number;
  count: number;
}

export interface AccessoryFilterParams {
  type_accessoire?: string;
  prix_min?: number;
  prix_max?: number;
  couleur?: string;
  matiere?: string;
  taille?: string;
  en_stock?: boolean;
  search?: string;
  ordering?: string;
}

export const productService = {
  /**
   * Fetch perfumes from API with optional filters - API ONLY
   */
  async getPerfumes(filters?: PerfumeFilterParams): Promise<Product[] | PerfumePaginatedResponse> {
    await _loadPerfumeCategories(); // Ensure categories are loaded before fetching products
    const params: any = {};
    if (filters) {
      if (filters.famille_olfactive && filters.famille_olfactive !== 'all') params.famille_olfactive = filters.famille_olfactive;
      if (filters.humeur && filters.humeur !== 'all') params.humeur = filters.humeur;
      if (filters.saison && filters.saison !== 'all') params.saison = filters.saison;
      if (filters.occasion && filters.occasion !== 'all') params.occasion = filters.occasion;
      if (filters.genre && (filters.genre as string) !== 'all') params.genre = filters.genre;
      if (filters.intensite && (filters.intensite as string) !== 'all') params.intensite = filters.intensite;
      if (filters.contenance_ml) params.contenance_ml = filters.contenance_ml;
      if (filters.prix_min) params.prix_min = filters.prix_min;
      if (filters.prix_max) params.prix_max = filters.prix_max;
      if (filters.est_nouveau !== undefined) params.est_nouveau = filters.est_nouveau;
      if (filters.est_bestseller !== undefined) params.est_bestseller = filters.est_bestseller;
      if (filters.search) params.search = filters.search;
      if (filters.ordering) params.ordering = filters.ordering;
      if (filters.categorie) params.categorie = filters.categorie;
      if (filters.page && filters.page > 1) params.page = filters.page;

    }

    const response = await apiShopService.getPerfumes(params);

    // Handle standard paginated response vs raw array
    if (!response) return [];
    if (Array.isArray(response)) {
      return response.map(mapBackendPerfumeToProduct);
    }
    const rawResults: any[] = Array.isArray(response.results)
      ? response.results
      : Array.isArray(response.resultats)
        ? response.resultats
        : [];
    // Return paginated wrapper when the backend gives us pagination info
    if (response.count !== undefined || response.pages !== undefined) {
      return {
        results: rawResults.map(mapBackendPerfumeToProduct),
        pages: response.pages ?? Math.ceil((response.count ?? rawResults.length) / (rawResults.length || 1)),
        count: response.count ?? rawResults.length,
      };
    }
    return rawResults.map(mapBackendPerfumeToProduct);
  },

  /**
   * Fetch accessories from API with optional filters - API ONLY
   */
  async getAccessories(filters?: AccessoryFilterParams): Promise<Product[]> {
    const params: any = {};
    if (filters) {
      if (filters.type_accessoire && filters.type_accessoire !== 'all') params.type_accessoire = filters.type_accessoire;
      if (filters.prix_min) params.prix_min = filters.prix_min;
      if (filters.prix_max) params.prix_max = filters.prix_max;
      if (filters.couleur && filters.couleur !== 'all') params.couleur = filters.couleur;
      if (filters.matiere && filters.matiere !== 'all') params.matiere = filters.matiere;
      if (filters.taille && filters.taille !== 'all') params.taille = filters.taille;
      if (filters.en_stock !== undefined) params.en_stock = filters.en_stock;
      if (filters.search) params.search = filters.search;
      if (filters.ordering) params.ordering = filters.ordering;
    }

    const response = await apiShopService.getAccessories(params);
    
    let results: any[] = [];
    if (response) {
      if (Array.isArray(response)) {
        results = response;
      } else if (Array.isArray(response.results)) {
        results = response.results;
      } else if (Array.isArray(response.resultats)) {
        results = response.resultats;
      }
    }

    return results.map(mapBackendAccessoryToProduct);
  },

  /**
   * Fetch diffuseurs de parfum from API with optional filters - API ONLY
   */
  async getDiffuseurs(filters?: { search?: string; ordering?: string }): Promise<Product[]> {
    const params: any = {};
    if (filters) {
      if (filters.search) params.search = filters.search;
      if (filters.ordering) params.ordering = filters.ordering;
    }

    const response = await apiShopService.getDiffuseurs(params);
    
    let results: any[] = [];
    if (response) {
      if (Array.isArray(response)) {
        results = response;
      } else if (Array.isArray(response.results)) {
        results = response.results;
      } else if (Array.isArray(response.resultats)) {
        results = response.resultats;
      }
    }

    return results.map((p: any) => {
      const images = collectProductImages(p);
      return {
        id: String(p.id),
        name: p.nom || 'Diffuseur de Parfum',
        nom: p.nom,
        description: p.description || p.description_courte || p.description_longue || '',
        description_courte: p.description_courte,
        price: parseFloat(p.prix_unitaire || '0'),
        prix_unitaire: p.prix_unitaire,
        originalPrice: parseFloat(p.prix_unitaire || '0'),
        category: 'accessory',
        subCategory: 'other',
        images,
        brand: 'Exclusif Diffuseurs',
        inStock: p.stock_quantite > 0 && p.actif !== false,
        rating: 4.8,
        reviews: 12,
        slug: p.slug || String(p.id),
        createdAt: p.date_creation || new Date().toISOString(),
        image_principale: p.image_principale || images[0],
        type_technologie: p.type_technologie,
        is_new: p.est_nouveau,
        is_bestseller: p.est_bestseller,
        capacite_reservoir_ml: p.capacite_reservoir_ml,
        est_connecte: p.est_connecte,
        a_jeux_de_lumiere: p.a_jeux_de_lumiere,
      };
    });
  },

  /**
   * Fetch finished essence products from API with optional search and ordering filters
   */
  async getFinishedEssenceProducts(filters?: { search?: string; ordering?: string }): Promise<Product[]> {
    const params: any = {};
    if (filters) {
      if (filters.search) params.search = filters.search;
      if (filters.ordering) params.ordering = filters.ordering;
    }

    const response = await apiShopService.getFinishedEssences(params);
    
    let results: any[] = [];
    if (response) {
      if (Array.isArray(response)) {
        results = response;
      } else if (Array.isArray(response.results)) {
        results = response.results;
      } else if (Array.isArray(response.resultats)) {
        results = response.resultats;
      }
    }

    return results.map(mapBackendFinishedEssenceToProduct);
  },

  /**
   * Fetch essences as shop products from API with filters.
   * Filters out any essences that have no active produits_finis in stock.
   */
  async getEssencesAsProducts(filters?: {
    search?: string;
    ordering?: string;
    genre?: string;
    famille_olfactive?: string;
    intensite?: string;
    prix_max?: number;
    page?: number;
    includeUnavailable?: boolean;
  }): Promise<Product[] | { results: Product[]; pages: number; count: number }> {
    const params: any = {};
    if (filters) {
      if (filters.search) params.search = filters.search;
      if (filters.ordering) params.ordering = filters.ordering;
      if (filters.genre && filters.genre !== 'all') params.genre = filters.genre;
      if (filters.famille_olfactive && filters.famille_olfactive !== 'all') params.famille_olfactive = filters.famille_olfactive;
      if (filters.intensite && filters.intensite !== 'all') params.intensite = filters.intensite;
      if (filters.prix_max) params.prix_max = filters.prix_max;
      if (filters.page && filters.page > 1) params.page = filters.page;
    }

    const response = await apiShopService.getPublicEssences(params);

    let results: any[] = [];
    if (response) {
      if (Array.isArray(response)) {
        results = response;
      } else if (Array.isArray(response.results)) {
        results = response.results;
      } else if (Array.isArray(response.resultats)) {
        results = response.resultats;
      }
    }

    const mappedResults = results
      .map(mapBackendEssenceToProduct)
      .filter((product) => filters?.includeUnavailable || product.inStock);

    if (response && typeof response === 'object' && !Array.isArray(response) && (response.count !== undefined || response.pages !== undefined || response.total_pages !== undefined)) {
      const count = response.count ?? response.total_count ?? response.total ?? mappedResults.length;
      const pages = response.pages ?? response.total_pages ?? Math.ceil((count ?? mappedResults.length) / (mappedResults.length || 1));
      return {
        results: mappedResults,
        pages: Number(pages) || 1,
        count: Number(count) || mappedResults.length,
      };
    }

    return mappedResults;
  },

  /**
   * Fetch a single product by ID from API - API ONLY
   */
  async getProductById(id: string, preferredType?: ProductLookupKind): Promise<Product | null> {
    try {
      const candidates = [id, decodeURIComponent(id)];
      const uniqueCandidates = Array.from(new Set(candidates.filter(Boolean)));
      const lookupOrder = getLookupOrder(preferredType);

      for (const candidate of uniqueCandidates) {
        for (const kind of lookupOrder) {
          if (kind === 'perfume') {
            const perfume = await apiShopService.getPerfumeBySlug(candidate).catch(() => null);
            if (perfume) return mapBackendPerfumeToProduct(perfume);
            continue;
          }

          if (kind === 'essence') {
            let essence = await labService.getEssenceBySlug(candidate).catch(() => null);
            if (!essence) {
              const publicList = await apiShopService.getPublicEssences({ search: candidate }).catch(() => null);
              const items: any[] = Array.isArray(publicList)
                ? publicList
                : Array.isArray(publicList?.results)
                  ? publicList.results
                  : Array.isArray(publicList?.resultats)
                    ? publicList.resultats
                    : [];
              essence = items.find((e: any) =>
                String(e.id) === candidate ||
                e.slug === candidate ||
                (e.nom && String(e.nom).toLowerCase() === candidate.toLowerCase())
              ) ?? null;
            }
            if (essence) return mapBackendEssenceToProduct(essence);
            continue;
          }

          if (kind === 'finished-essence') {
            let finishedEssence = /^\d+$/.test(candidate)
              ? await apiShopService.getFinishedEssenceById(Number(candidate)).catch(() => null)
              : null;

            if (!finishedEssence) {
              const finishedList = await apiShopService.getFinishedEssences({ search: candidate }).catch(() => null);
              const items: any[] = Array.isArray(finishedList)
                ? finishedList
                : Array.isArray(finishedList?.results)
                  ? finishedList.results
                  : Array.isArray(finishedList?.resultats)
                    ? finishedList.resultats
                    : [];
              finishedEssence = items.find((fe: any) =>
                String(fe.id) === candidate ||
                fe.slug === candidate ||
                (fe.nom && String(fe.nom).toLowerCase() === candidate.toLowerCase()) ||
                fe.essence_details?.slug === candidate
              ) ?? null;
            }

            if (finishedEssence) {
              if (finishedEssence.essence) {
                const parentEssence = await labService.getEssenceBySlug(String(finishedEssence.essence)).catch(() => null);
                if (parentEssence) return mapBackendEssenceToProduct(parentEssence);
              }
              return mapBackendFinishedEssenceToProduct(finishedEssence);
            }
            continue;
          }

          if (kind === 'accessory') {
            const accessory = await apiShopService.getAccessoryBySlug(candidate).catch(() => null);
            if (accessory) return mapBackendAccessoryToProduct(accessory);
            continue;
          }

          if (kind === 'diffuseur') {
            let diffuseur = await apiShopService.getDiffuseurBySlug(candidate).catch(() => null);
            if (!diffuseur) {
              const catalog = await apiShopService.getDiffuseurs({ limit: 1000 }).catch(() => null);
              const items: Array<{ id?: number | string; slug?: string }> = Array.isArray(catalog)
                ? catalog
                : Array.isArray(catalog?.results)
                  ? catalog.results
                  : Array.isArray(catalog?.resultats)
                    ? catalog.resultats
                    : [];
              diffuseur = items.find((item) =>
                String(item.id) === candidate || String(item.slug) === candidate
              ) ?? null;
            }
            if (diffuseur) {
              return mapBackendDiffuseurToProduct(diffuseur);
            }
          }
        }
      }

      return null;
    } catch (error) {
      console.error('Failed to fetch product:', error);
      return null;
    }
  },

  /**
   * Fetch all available bottles for DIY
   */
  async getBottles() {
    return apiShopService.getBottles();
  },

  /**
   * Get user favorites
   */
  async getFavorites() {
    return apiShopService.getFavorites();
  },

  /**
   * Toggle favorite status for perfume
   */
  async togglePerfumeFavorite(slug: string) {
    return apiShopService.togglePerfumeFavorite(slug);
  },

  /**
   * Toggle favorite status for accessory
   */
  async toggleAccessoryFavorite(slug: string) {
    return apiShopService.toggleAccessoryFavorite(slug);
  },

  /**
   * Toggle favorite status for finished essence
   */
  async toggleFinishedEssenceFavorite(id: number | string) {
    return apiShopService.toggleFinishedEssenceFavorite(id);
  },

  /**
   * Fetch bestseller perfumes from API
   */
  async getBestsellerPerfumes(): Promise<Product[]> {
    await _loadPerfumeCategories(); // Ensure categories are loaded before fetching products
    const response = await apiShopService.getPerfumeBestsellers();
    
    let results: any[] = [];
    if (response) {
      if (Array.isArray(response)) {
        results = response;
      } else if (Array.isArray(response.results)) {
        results = response.results;
      } else if (Array.isArray(response.resultats)) {
        results = response.resultats;
      }
    }

    return results.map(mapBackendCatalogItemToProduct);
  },

  /**
   * Fetch hotseller perfumes (trending) from API
   */
  async getHotsellerPerfumes(): Promise<Product[]> {
    await _loadPerfumeCategories(); // Ensure categories are loaded before fetching products
    const response = await apiShopService.getPerfumeHotsellers();
    
    let results: any[] = [];
    if (response) {
      if (Array.isArray(response)) {
        results = response;
      } else if (Array.isArray(response.results)) {
        results = response.results;
      } else if (Array.isArray(response.resultats)) {
        results = response.resultats;
      }
    }

    return results.map(mapBackendCatalogItemToProduct);
  },

  /**
   * Fetch all accessory types from backend
   */
  async getAccessoryTypes(): Promise<{id: number, name: string, subcategory: AccessorySubCategory, icone?: string | null}[]> {
    const response = await apiShopService.getAccessoryTypes();
    const results = Array.isArray(response) ? response : (response.results || response.resultats || []);

    return results.map((type: any) => {
      const nom = type.nom?.toLowerCase() || '';
      let subcategory: AccessorySubCategory = 'other';

      if (nom.includes('montre') || nom.includes('watch')) {
        subcategory = 'watches';
      } else if (nom.includes('bijou') || nom.includes('jewelry') || nom.includes('collier') || nom.includes('bracelet') || nom.includes('bague')) {
        subcategory = 'jewelry';
      } else if (nom.includes('sac') || nom.includes('bag')) {
        subcategory = 'bags';
      } else if (nom.includes('lunette') || nom.includes('glass')) {
        subcategory = 'sunglasses';
      } else if (nom.includes('ceinture') || nom.includes('belt')) {
        subcategory = 'belts';
      }

      return {
        id: type.id,
        name: type.nom,
        subcategory,
        icone: type.icone || null,
      };
    });
  },

  async getPerfumeCategories(): Promise<{ id: number; name: string; type: string; image?: string | null; icone?: string | null }[]> {
    const response = await apiShopService.getPerfumeCategories();
    const results = Array.isArray(response) ? response : (response.results || response.resultats || []);

    // Return every real backend category with its actual id and name
    return results.map((cat: any) => ({
      id: cat.id,
      name: cat.nom,
      type: cat.slug || String(cat.id),
      image: cat.image || null,
      icone: cat.icone || null,
    }));
  }
}
