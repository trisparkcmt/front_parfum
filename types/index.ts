/**
 * @file types/index.ts
 * @description Global TypeScript Type Definitions & Interfaces.
 *
 * This file centralizes all domain models and data structures used throughout 
 * the Accessories Exclusif platform, ensuring strong type safety and consistency.
 * 
 * **Core Model Groups**:
 * - **User & Auth**: Defines `User`, `UserRole`, and login/registration payloads.
 * - **Product & Shop**: Interfaces for `Product`, `ProductCategory`, and `OlfactiveFamily` metadata.
 * - **Numba Atelier**: Complex structures for `Essence`, `CompositionEssence`, and `CustomComposition`.
 * - **Order & Cart**: Definitions for `CartItem`, `Order`, `OrderStatus`, and `DeliveryTask`.
 * - **UI & Navigation**: Types for `NavLink`, `GeminiMessage`, and component-specific interfaces.
 * 
 * **Benefit**: Provides a unified source for type information, reducing runtime errors and improving developer productivity.
 */
// ============================================================
// Accessories Exclusif — Type Definitions
// ============================================================

// ---- User & Auth ----

export type UserRole = 'client' | 'superadmin' | 'delivery' | 'partner' | 'serveuse';

export interface ClientProfile {
  id: number;
  date_naissance?: string;
  genre?: string;
  total_depenses: number;
  points_fidelite: number;
  reste_pour_prochain_point: number;
  progression_pourcentage: number;
  rang_classement: number;
  date_creation: string;
}

export interface UserFavorite {
  id: number;
  type_produit: string;
  nom_produit: string;
  prix_produit: string;
}

export interface UserPreference {
  id: number;
  nom: string;
  categorie: string;
  date_ajout: string;
}

export interface UserCustomPerfume {
  id: number;
  nom: string;
  date_creation: string;
}

export interface UserOrderSummary {
  id: number;
  numero_commande: string;
  statut: string;
  statut_livraison: string;
  statut_paiement: string;
  total_ttc: string;
  date_creation: string;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: UserRole;
  roles: UserRole[];
  is_staff?: boolean;
  is_superuser?: boolean;
  avatarUrl?: string;
  photo?: string;
  createdAt: string;
  client?: ClientProfile;
  preferences?: UserPreference[];
  favoris?: UserFavorite[];
  commandes?: UserOrderSummary[];
  parfums_personnalises?: UserCustomPerfume[];
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterPayload) => Promise<void>;
  logout: () => void;
  setUser: (user: User) => void;
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

// ---- Products ----

export type ProductCategory =
  | 'accessory'
  | 'perfume-brand'
  | 'perfume-dupe'
  | 'numba-creation'
  | 'huile'
  | 'produit-fini-essence'
  | 'diffuseur';

export type AccessorySubCategory =
  | 'watches'
  | 'jewelry'
  | 'bags'
  | 'sunglasses'
  | 'belts'
  | 'other';

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number; // in FCFA
  originalPrice?: number; // Original price if there's a promotion
  taux_reduction?: string; // Reduction percentage as a string (e.g., "15.00")
  category: ProductCategory;
  subCategory?: AccessorySubCategory;
  images: string[];
  brand?: string;
  inStock: boolean;
  stock_quantite?: number;
  stock_disponible?: number;
  rating?: number;
  reviews?: number;
  // Perfume-specific
  notes?: {
    top: string[];
    middle: string[];
    base: string[];
  };
  tags?: ProductTagValue[];
  volume?: string; // e.g., "100ml"
  longevity?: string; // e.g., "Longue durée (8-10h)"
  sillage?: string; // e.g., "Modéré"
  gender?: 'masculine' | 'feminine' | 'unisex';
  availableColors?: string[]; // hex codes or names
  originalBrand?: string; // for dupes — the brand they imitate
  slug?: string;
  isFeatured?: boolean;
  createdAt: string;
  image_principale?: string;
  image_supp_1?: string;
  video?: string;
  isCustomComposition?: boolean;
  // Diffuseur-specific
  type_technologie?: string;
  is_new?: boolean;
  is_bestseller?: boolean;
  est_nouveau?: boolean;
  est_bestseller?: boolean;
  nom?: string;
  description_courte?: string;
  description_longue?: string;
  categorie?: string;
  inspire_de?: string;
  prix_unitaire?: number | string;
  capacite_reservoir_ml?: number;
  est_connecte?: boolean;
  a_jeux_de_lumiere?: boolean;
  // Essence-specific (ProduitFiniEssence — "vente à la demande")
  taille_ml?: number;       // fixed bottle size in ml (e.g. 30, 50, 100)
  stock_total_ml?: number;  // total virtual stock available in ml (from LotEssence FIFO)
  essence_id?: number;      // backend essence ID
  produits_finis?: ProduitFiniEssence[];
  intensite?: string;
  genre_cible?: string;
  code_reference?: string;
  famille_olfactive?: string[];
  humeurs_compatibles?: string[];
  occasions?: string[];
  saisons_compatibles?: string[];
  moments_journee?: string[];
  prix_par_ml?: string | number;
  origine_pays?: string;
  concentration_max?: number | null;
  couleur?: string;
  duree?: string;
  is_favori?: boolean;
  relatedProducts?: Product[];
}

export interface Accessory extends Product {}

export interface CompanyOpeningDay {
  jour: string;
  ouvert: boolean;
  heure_ouverture: string | null;
  heure_fermeture: string | null;
  note: string;
}

export interface CompanyInfo {
  id: number;
  nom: string;
  jours_ouverture: CompanyOpeningDay[];
  telephone_principal: string;
  telephone_secondaire?: string | null;
  whatsapp?: string | null;
  facebook_url?: string | null;
  instagram_url?: string | null;
  tiktok_url?: string | null;
  localisation?: string;
  date_creation: string;
  date_modification: string;
}

// ---- Essences & Custom Perfume ----

export type OlfactiveFamily =
  | 'citrus'
  | 'floral'
  | 'woody'
  | 'oriental'
  | 'fresh'
  | 'spicy'
  | 'fruity'
  | 'aquatic'
  | 'gourmand'
  | 'musk';

export interface EssenceClient {
  id: string;
  name: string;
  family: OlfactiveFamily;
  description: string;
  pricePerMl: number; // FCFA per ml
  color: string; // hex color for visualization
  intensity: 'light' | 'medium' | 'strong';
  imageUrl?: string;
  available: boolean;
  /** Numeric backend ID (essence catalogue or ingredient) */
  backendId?: number;
  /** Active lot ID — required for composition-directe */
  lotEssenceId?: number;
  itemType?: 'ingredient' | 'essence';
}

export interface CompositionEssence {
  essence: EssenceClient;
  quantityMl: number; // in increments of 10ml
}

export interface CustomComposition {
  id: string;
  name: string;
  essences: CompositionEssence[];
  totalMl: number; // max 100ml
  totalPrice: number;
  createdBy: string; // user id
  createdAt: string;
  isAiGenerated: boolean;
  couleur?: string;
}

// ---- Cart ----

export type CartItemType = 'product' | 'custom-composition';

export interface CartItem {
  id: string;
  type: CartItemType;
  product?: Product;
  composition?: CustomComposition;
  quantity: number;
  unitPrice: number;
}

export interface CartState {
  items: CartItem[];
  promoCode: string | null;
  promoDiscount: number; // percentage (e.g., 10 for 10%)
  addProduct: (product: Product, quantity?: number) => void;
  addComposition: (composition: CustomComposition) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  applyPromoCode: (code: string) => void;
  clearPromoCode: () => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getTotal: () => number;
  getItemCount: () => number;
}

// ---- Favorites ----

export interface FavoritesState {
  items: Product[];
  addFavorite: (product: Product) => void | Promise<void>;
  removeFavorite: (productId: string, category?: string) => void | Promise<void>;
  isFavorite: (productId: string, category?: string) => boolean;
  clearFavorites: () => void;
}

// ---- Orders ----

export type OrderStatus = 'pending' | 'validated' | 'delivering' | 'delivered' | 'cancelled';

export interface OrderItem {
  id: string;
  type: CartItemType;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface Order {
  id: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  items: OrderItem[];
  subtotal: number;
  promoCode?: string;
  promoDiscount?: number;
  total: number;
  status: OrderStatus;
  deliveryPersonId?: string;
  deliveryPersonName?: string;
  partnerId?: string; // the prestataire whose code was used
  createdAt: string;
  validatedAt?: string;
  deliveredAt?: string;
}

// ---- Backend Order (API response format) ----

export interface BoutiqueSupplierDetails {
  id: number;
  nom: string;
  telephone?: string;
  ville?: string;
  statut?: string;
}

export interface BackendOrderSupplier extends BoutiqueSupplierDetails {
  montant_brut: string | null;
  montant_commission_admin: string | null;
  montant_net_boutique: string | null;
}

export interface BackendOrderLine {
  id: number;
  parfum?: number;
  accessoire?: number;
  produit_fini_essence?: number;
  parfum_personnalise?: number;
  essence_personnalisee?: number;
  format_gros_essence?: number;
  vente_gros?: boolean;
  volume_ml?: number;
  boutique_id?: number | null;
  boutique_nom?: string | null;
  boutique_details?: BoutiqueSupplierDetails | null;
  nom_snapshot: string;
  nom?: string;
  quantite: number;
  prix_unitaire_snapshot: string;
  prix_snapshot?: string;
  remise_ligne: string;
  sous_total: string;
  composition?: {
    id?: number;
    nom?: string;
    description?: string;
    enregistre?: boolean;
    flacon?: number | { id?: number; nom?: string; contenance_ml?: number; prix_unitaire?: string };
    flacon_nom?: string;
    flacon_contenance_ml?: number;
    prix_essences?: string;
    prix_flacon_snapshot?: string;
    prix_total?: string;
    statut?: string;
    couleur?: string;
    lignes?: Array<{
      essence_nom?: string;
      quantite_ml?: string;
      type_essence?: string;
    }>;
  };
  produit_details?: { nom?: string };
  parfum_details?: { nom?: string };
  accessoire_details?: { nom?: string };
  // Fields for produit fini essence (shop product snapshot)
  essence_nom?: string;
  essence_marque?: string;
  taille_ml?: number;
  categorie?: string;
  prix_actuel?: string;
  prix_par_ml?: string;
  detail_produit?: {
    id?: number;
    nom?: string;
    marque?: string;
    taille_ml?: number;
    prix?: string;
    prix_promotionnel?: string | null;
    prix_actuel?: string;
    prix_par_ml?: string;
    categorie?: string;
    code_reference?: string;
    actif?: boolean;
  };
}

export interface BackendOrder {
  id: number;
  numero_commande: string;
  client: number;
  client_email: string;
  first_name?: string;
  last_name?: string;
  prestataire: number | null;
  prestataire_code: string | null;
  livreur: number | null;
  livreur_nom: string | null;
  statut: 'en_attente' | 'validé' | 'annulée' | 'remboursée';
  statut_livraison: 'en_attente_affectation' | 'assignée' | 'livrée' | 'échouée';
  statut_paiement: 'en_attente' | 'payé' | 'échoué';
  sous_total: string;
  remise_code_promo: string;
  code_promo_utilise: string | null;
  frais_livraison: string;
  total_ttc: string;
  commission_montant: string;
  commission_statut: string;
  livraison_nom_complet: string;
  livraison_quartier: string | null;
  livraison_ville: string | null;
  livraison_telephone: string;
  date_livraison_estimee: string | null;
  date_livraison_reelle: string | null;
  note_client: string;
  note_interne: string;
  motif_echec_livraison: string | null;
  date_creation: string;
  date_modification: string;
  boutiques_fournisseurs?: BackendOrderSupplier[];
  lignes_parfums: BackendOrderLine[];
  lignes_accessoires: BackendOrderLine[];
  lignes_produit_fini_essence: BackendOrderLine[];
  lignes_parfums_perso: BackendOrderLine[];
  lignes_essence_personnalisee: BackendOrderLine[];
  lignes_formats_gros_essence?: BackendOrderLine[];
  lignes_diffuseurs: BackendOrderLine[];
  facture?: {
    numero_facture: string;
    date_emission: string;
    fichier_pdf?: string;
    envoye_par_email?: boolean;
  };
}

export interface BackendOrdersPage {
  count: number;
  next: string | null;
  previous: string | null;
  results: BackendOrder[];
}

// ---- Promo / Partner ----

export interface PromoCode {
  id: string;
  code: string;
  discountPercent: number;
  partnerId: string;
  partnerName: string;
  isActive: boolean;
  usageCount: number;
  createdAt: string;
}

export interface PartnerStats {
  partnerId: string;
  promoCode: string;
  totalSales: number;
  totalOrders: number;
  totalEarnings: number;
  commissionPercent: number;
  orders: Order[];
}

// ---- Delivery ----

export type DeliveryMethod = 'delivery' | 'pickup';
export type DeliveryStatus = 'en_attente_affectation' | 'assignée' | 'en_cours' | 'livrée' | 'échouée';

export interface DeliveryTask {
  orderId: string;
  clientName: string;
  clientPhone: string;
  items: OrderItem[];
  total: number;
  assignedAt: string;
  status: 'assigned' | 'in_transit' | 'delivering' | 'delivered' | 'failed';
  deliveryAddress?: string;
}

export interface OrderDeliveryDetails {
  method: DeliveryMethod;
  status: DeliveryStatus;
  livreurId?: number;
  livreurNom?: string;
  livreurTelephone?: string;
  adressePickup?: string;
  adresseDelivery: string;
  dateEstimee?: string;
  dateReelle?: string;
  motifEchec?: string;
}

export interface OrderDetailsResponse extends BackendOrder {
  deliveryDetails?: OrderDeliveryDetails;
}

export interface AdminOrderValidation {
  deliveryMethod: DeliveryMethod;
  livreurId?: number;
  dateEstimee?: string;
  notes?: string;
}

export interface AdminOrderCancellation {
  reason?: string;
}

export interface OrderStatusUpdate {
  status: OrderStatus;
  motif?: string;
  livreurId?: number;
}

// ---- AI / Gemini ----

export interface GeminiMessage {
  role: 'user' | 'assistant';
  content: string;
  recommendation?: CustomComposition;
}

export interface GeminiRequest {
  messages: { role: string; content: string }[];
  preferences?: {
    occasion?: string;
    season?: string;
    personality?: string;
    intensity?: string;
    budget?: number;
  };
}

// ---- Navigation ----

export interface NavLink {
  label: string;
  href: string;
  icon?: string;
  roles?: UserRole[]; // which roles can see this link
}

// ---- Catalog: Shop ----

export type GenreCible = 'homme' | 'femme' | 'mixte';
export type Intensite = 'légère' | 'moyenne' | 'forte' | 'très forte';
export type TagType = 'famille_olfactive' | 'humeur' | 'saison' | 'occasion' | 'signe_astrologique' | 'moment_journee';

export interface TagEssence {
  id: number;
  nom: string;
  slug: string;
  type: TagType;
}

export interface TagDefinition {
  id: number;
  nom: string;
  slug: string;
}

export interface TagSelectOption {
  id: number;
  nom?: string;
  libelle?: string;
  slug: string;
}

export interface ProductTagValue {
  id?: number;
  tag?: number | string;
  tag_nom?: string;
  nom?: string;
  valeur: string;
}

export interface PromotionSchedule {
  taux_reduction?: string;
  prix_promotionnel?: string;
  date_debut?: string | null;
  date_fin?: string | null;
  message_promotion?: string | null;
}

export interface ShopPromotion {
  type_article: 'parfum' | 'accessoire';
  id: number;
  slug: string;
  nom: string;
  marque: string;
  image_principale?: string | null;
  prix_original: string;
  prix_promotionnel: string;
  taux_reduction: number;
  message_promotion?: string | null;
  date_debut: string;
  date_fin: string;
}

export interface CategorieAccessoire {
  id: number;
  nom: string;
  slug: string;
  description?: string;
  taux_reduction?: string;
  date_debut?: string | null;
  date_fin?: string | null;
  message_promotion?: string | null;
}

export interface TypeFlacon {
  id: number;
  nom: string;
  slug: string;
  description?: string;
}

export interface Parfum {
  id: number;
  marque: string;
  nom: string;
  slug: string;
  reference_sku?: string;
  description_courte?: string;
  contenance_ml: number;
  prix_unitaire: string;
  prix_actuel: string;
  prix_promotionnel?: string;
  taux_reduction?: string;
  date_debut?: string | null;
  date_fin?: string | null;
  en_promotion: boolean;
  genre_cible: GenreCible;
  intensite?: Intensite;
  notes_tete?: string;
  notes_coeur?: string;
  notes_fond?: string;
  tags: TagEssence[];
  famille_olfactive?: string[];
  humeurs_compatibles?: string[];
  occasions?: string[];
  saisons_compatibles?: string[];
  est_nouveau: boolean;
  est_bestseller: boolean;
  image_principale: string;
  image_supp_1?: string;
  image_supp_2?: string;
  image_supp_3?: string;
  image_supp_4?: string;
  stock_quantite: number;
  date_creation: string;
  date_modification?: string;
  produits_similaires?: Parfum[];
  is_favori: boolean;
  categorie: number;
}

export interface Accessoire {
  id: number;
  marque: string;
  nom: string;
  slug: string;
  reference_sku?: string;
  type_accessoire: CategorieAccessoire | number;
  description_courte?: string;
  description_longue?: string;
  matiere?: string;
  couleur?: string;
  taille?: string;
  prix_unitaire: string;
  prix_actuel: string;
  prix_promotionnel?: string;
  taux_reduction?: string;
  date_debut?: string | null;
  date_fin?: string | null;
  en_promotion: boolean;
  stock_quantite: number;
  seuil_alerte_stock: number;
  poids_grammes?: string;
  image_principale: string;
  image_supp_1?: string;
  image_supp_2?: string;
  image_supp_3?: string;
  image_supp_4?: string;
  actif: boolean;
  est_bestseller: boolean;
  est_hotseller: boolean;
  date_creation: string;
  date_modification: string;
  produits_similaires?: Accessoire[];
  is_favori: boolean;
}

export interface CategorieParfum {
  id: number;
  nom: string;
  slug: string;
  description?: string;
  ordre_affichage?: number;
  actif?: boolean;
  taux_reduction?: string;
  date_debut?: string | null;
  date_fin?: string | null;
  message_promotion?: string | null;
  image?: string | null;
}

export interface Flacon {
  id: number;
  nom: string;
  slug?: string;
  type_flacon: TypeFlacon | number;
  contenance_ml: number;
  matiere?: string;
  couleur?: string;
  hauteur_cm?: string;
  largeur_cm?: string;
  poids_grammes?: string;
  prix_unitaire: string;
  stock_quantite: number;
  stock_suffisant?: boolean;
  seuil_alerte_stock: number;
  image_principale?: string;
  actif: boolean;
  date_creation: string;
}

export interface EssenceDetails {
  id: number;
  marque: string;
  nom: string;
  slug: string;
  categorie: string;
  code_reference: string;
  description?: string;
  description_ia?: string;
  fournisseur?: string;
  origine_pays?: string;
  concentration_max?: string;
  couleur?: string;
  duree?: string;
  intensite?: string;
  genre_cible?: string;
  notes_tete?: string;
  notes_coeur?: string;
  notes_fond?: string;
  famille_olfactive?: string[];
  humeurs_compatibles?: string[];
  occasions?: string[];
  saisons_compatibles?: string[];
  moments_journee?: string[];
  prix_par_ml: string;
  seuil_alerte_ml?: string;
  actif: boolean;
  stock_total_ml: string;
}

export interface ProduitFiniEssence {
  id: number;
  essence: number | EssenceDetails;
  essence_details?: EssenceDetails;
  taille_ml: number;
  prix: string;
  prix_actuel: number;
  prix_promotionnel?: string | null;
  prix_par_ml: string;
  stock_disponible: number;
  stock_precedent?: number;
  actif: boolean;
  image_principale?: string;
  image_supp_1?: string;
  image_supp_2?: string;
  image_supp_3?: string;
  image_supp_4?: string;
}

// ---- Catalog: Lab ----

export interface Essence {
  id: number;
  marque: string;
  nom: string;
  slug: string;
  categorie: string;
  code_reference: string;
  description?: string;
  description_ia?: string;
  image_principale?: string | null;
  fournisseur?: string;
  origine_pays?: string;
  concentration_max?: string;
  couleur?: string;
  duree?: string;
  intensite?: string;
  genre_cible?: string;
  notes_tete?: string;
  notes_coeur?: string;
  notes_fond?: string;
  tags: TagEssence[];
  famille_olfactive?: string[];
  humeurs_compatibles?: string[];
  occasions?: string[];
  saisons_compatibles?: string[];
  signes_astrologiques_compatibles?: string[];
  moments_journee?: string[];
  prix_par_ml: string;
  seuil_alerte_ml: string;
  actif: boolean;
  date_creation: string;
  date_modification?: string;
  stock_total_ml?: string;
  produits_finis?: ProduitFiniEssence[];
}

export interface LotEssence {
  id: number;
  essence: number | EssenceDetails;
  essence_details?: EssenceDetails;
  stock_ml: string;
  stock_precedent_ml?: string;
  quantite_initiale_ml?: string;
  prix_achat_par_ml?: string;
  cout_achat_total?: string;
  chiffre_affaires_genere?: string;
  benefice_lot?: string;
  est_termine?: boolean;
  seuil_alerte_ml?: string;
  actif: boolean;
  date_reception: string;
  reference_fournisseur?: string;
}

export interface Ingredient {
  id: number;
  nom: string;
  slug: string;
  description?: string;
  prix_par_ml: string;
  stock_ml: string;
  seuil_alerte_ml: string;
  actif: boolean;
  date_creation: string;
  date_modification?: string;
}

// ---- Pagination ----

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

// ---- Filter Parameters ----

export interface PerfumeFilterParams {
  search?: string;
  ordering?: string;
  marque?: string;
  genre?: GenreCible;
  intensite?: Intensite;
  contenance_ml?: number;
  prix_min?: number;
  prix_max?: number;
  est_nouveau?: boolean;
  est_bestseller?: boolean;
  famille_olfactive?: string;
  humeur?: string;
  saison?: string;
  occasion?: string;
  tags?: string; // comma-separated IDs
  page?: number;
}

export interface AccessoireFilterParams {
  search?: string;
  ordering?: string;
  marque?: string;
  type_accessoire?: number;
  type_nom?: string;
  prix_min?: number;
  prix_max?: number;
  couleur?: string;
  matiere?: string;
  taille?: string;
  en_stock?: boolean;
  page?: number;
}

export interface EssenceFilterParams {
  famille_olfactive?: string;
  humeur?: string;
  saison?: string;
  occasion?: string;
  signe_astrologique?: string;
  moment_journee?: string;
  genre?: string;
  intensite?: string;
  prix_min?: number;
  prix_max?: number;
  stock_min?: number;
  tags?: string; // comma-separated IDs (?tags=1,3)
  search?: string;
  ordering?: string;
  page?: number;
}

// ---- Notifications ----
export interface Notification {
  id: number;
  recipient: number;
  type: 'order_update' | 'general' | 'delivery' | 'payment' | string;
  message: string;
  is_global_admin: boolean;
  created_at: string;
  read?: boolean;
  is_read: boolean;
  title?: string;
  body?: string;
}



// ============================================================
// Boutique (Vendeur) & Prestataire Types
// ============================================================

export interface BoutiqueVente {
  id: number;
  commande_id: number;
  commande_reference: string;
  date_vente: string;
  montant_brut: string;
  taux_commission_applique: string;
  montant_commission_admin: string;
  montant_net_boutique: string;
  statut: string;
}

export interface BoutiqueVersementRecent {
  id: number;
  montant: string;
  reference_transaction: string;
  mode_paiement: string;
  telephone_destination: string;
  note_admin: string;
  date_versement: string;
}

export interface BoutiquePortefeuille {
  boutique_id: number;
  nom_boutique: string;
  solde_disponible: string;
  solde_total_recu: string;
  chiffre_affaires_brut: string;
  total_commissions_admin: string;
  total_net_gagne: string;
  telephone_paiement: string;
  mode_paiement_prefere: string;
  versements_recents: BoutiqueVersementRecent[];
}

export interface BoutiqueAdminFinancier {
  id: number;
  nom: string;
  proprietaire: string;
  photo?: string;
  photo_url?: string;
  avatar_url?: string;
  taux_commission: string;
  solde_disponible: string;
  solde_total_recu: string;
  chiffre_affaires_brut: string;
  commissions_admin_perdues: string;
  net_boutique_cumule: string;
  telephone_paiement: string;
  mode_paiement_prefere: string;
}

export interface BoutiqueAdminRequest {
  id: number;
  nom: string;
  photo?: string;
  photo_url?: string;
  statut: string;
  adresse?: string;
  ville?: string;
  telephone?: string;
  proprietaire_nom?: string;
  proprietaire_email?: string;
  proprietaire_telephone?: string;
  user_details?: {
    first_name?: string;
    last_name?: string;
    email?: string;
    telephone?: string;
  };
  date_creation?: string;
}

export interface BoutiqueEffectuerVersementPayload {
  montant: string;
  mode_paiement?: string;
  telephone_destination?: string;
  note_admin?: string;
  idempotency_key?: string;
}

export interface BoutiqueEffectuerVersementResponse {
  detail: string;
  idempotent?: boolean;
  versement: BoutiqueVersementRecent;
  nouveau_solde_disponible: string;
}

export interface BoutiqueValidatePayload {
  taux_commission: string;
}

export interface BoutiqueProductItem {
  id: number;
  type_produit: 'parfum' | 'accessoire';
  nom: string;
  slug: string;
  marque: string;
  reference_sku: string;
  prix_unitaire: string;
  prix_promo: string | null;
  stock_quantite: number;
  actif: boolean;
  date_creation: string;
  categorie?: { id: number; nom: string; slug: string };
  type_accessoire?: { id: number; nom: string; slug: string };
  boutique: { id: number; nom: string };
  images: Array<{ id: number; image: string; est_principale: boolean }>;
}

export interface BoutiqueProductsParams {
  type?: 'all' | 'parfum' | 'accessoire';
  categorie?: string | number;
  search?: string;
  actif?: boolean;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface BoutiqueProductsPaginatedResponse {
  count: number;
  total_pages: number;
  current_page: number;
  page_size: number;
  next: number | string | null;
  previous: number | string | null;
  results: BoutiqueProductItem[];
}

export interface BoutiqueFullDetail {
  id: number;
  nom: string;
  photo?: string;
  photo_url?: string;
  avatar_url?: string;
  adresse: string;
  ville: string;
  telephone: string;
  user_details: any; // Or a more specific UserDetails type if available
  proprietaire_nom: string;
  proprietaire_email: string;
  proprietaire_telephone: string;
  taux_commission: string;
  statut: string;
  solde_disponible: string;
  solde_total_recu: string;
  telephone_paiement: string;
  mode_paiement_prefere: string;
  chiffre_affaires_brut?: string;
  total_commissions_admin?: string;
  total_net_gagne?: string;
  commissions_admin_perdues?: string;
  versements_recents?: BoutiqueVersementRecent[];
  nb_produits_parfums: number;
  nb_produits_accessoires: number;
  nb_produits_total: number;
  nb_ventes_total: number;
  date_creation: string;
  date_modification: string;
  produits: {
    count: number;
    total_pages: number;
    current_page: number;
    results: BoutiqueProductItem[];
  };
}

export interface BoutiqueApplyPayload {
  nom: string;
  photo: File;
  adresse?: string;
  ville?: string;
  telephone?: string;
}

export interface PrestataireApplyPayload {
  photo: File;
  code_promo?: string | null;
}


// ---- Statistiques Bénéfices & Valeur Stock Marchand (Admin Statistics) ----

export interface StatistiquesBeneficesFiltres {
  statut_commande?: string;
  statut_paiement?: string;
  date_debut?: string | null;
  date_fin?: string | null;
  type_vente?: 'toutes' | 'gros';
}

export interface TotauxBoutiqueGlobaleMaison {
  description?: string;
  chiffre_affaires: string;
  cout_total: string;
  benefice_net: string;
}

export interface TotauxBoutiquesPartenaires {
  description?: string;
  chiffre_affaires_brut: string;
  commission_admin_gagne: string;
  net_a_reverser: string;
}

export interface StatistiquesBeneficesTotaux {
  chiffre_affaires: string;
  cout_total: string;
  benefice_net: string;
  boutique_globale_maison?: TotauxBoutiqueGlobaleMaison;
  boutiques_partenaires?: TotauxBoutiquesPartenaires;
}

export interface CategorieVenteBase {
  nb_ventes: number;
  chiffre_affaires: string;
  cout_total: string;
  benefice: string;
}

export interface CategorieVenteDetail extends CategorieVenteBase {
  maison?: CategorieVenteBase;
  boutiques?: CategorieVenteBase;
}

export interface CategorieLaboratoireDetail extends CategorieVenteBase {
  parfums_personnalises?: CategorieVenteBase;
  produits_finis_essence?: CategorieVenteBase;
  essences_personnalisees?: CategorieVenteBase;
}

export interface StatistiquesBeneficesParCategorie {
  parfums?: CategorieVenteDetail;
  accessoires?: CategorieVenteDetail;
  laboratoire?: CategorieLaboratoireDetail;
  diffuseurs?: CategorieVenteBase;
  parfums_gros?: { nb_lignes: number; quantite: number; chiffre_affaires: string; cout_total: string; benefice: string };
  huiles_gros?: { nb_lignes: number; quantite: number; chiffre_affaires: string; cout_total: string; benefice: string };
  essences_gros?: { nb_lignes: number; quantite: number; chiffre_affaires: string; cout_total: string; benefice: string };
  // Legacy / alternative properties
  essences?: any;
  parfums_personnalises?: any;
  essences_sur_mesure?: any;
}

export interface ValeurStockItem {
  valeur_totale: string;
  quantite_totale: number;
}

export interface ValeurStockEssencesLabo {
  valeur_totale: string;
  stock_ml_total: string;
}

export interface ValeurStockAutresDetail {
  diffuseurs?: ValeurStockItem;
  flacons?: ValeurStockItem;
  essences_labo?: ValeurStockEssencesLabo;
}

export interface ValeurStockAutres {
  valeur_totale: string;
  detail?: ValeurStockAutresDetail;
}

export interface ValeurStockParTypeGlobal {
  parfums?: ValeurStockItem;
  accessoires?: ValeurStockItem;
  diffuseurs?: ValeurStockItem;
  flacons?: ValeurStockItem;
  essences_labo?: ValeurStockEssencesLabo;
  autres?: ValeurStockAutres;
}

export interface ValeurStockProduitsMaison {
  valeur_totale: string;
  parfums?: ValeurStockItem;
  accessoires?: ValeurStockItem;
  diffuseurs?: ValeurStockItem;
  flacons?: ValeurStockItem;
  essences_labo?: ValeurStockEssencesLabo;
}

export interface BoutiqueStockDetail {
  boutique_id: number;
  boutique_nom: string;
  ville?: string;
  statut?: string;
  valeur_totale: string;
  quantite_totale?: number;
  parfums?: ValeurStockItem;
  accessoires?: ValeurStockItem;
}

export interface ValeurStockProduitsBoutiques {
  valeur_totale: string;
  quantite_totale: number;
  parfums?: ValeurStockItem;
  accessoires?: ValeurStockItem;
  detail_par_boutique?: BoutiqueStockDetail[];
}

export interface ValeurStockMarchand {
  description?: string;
  valeur_totale_globale: string;
  par_categorie_global?: ValeurStockParTypeGlobal;
  par_type_produit_global?: ValeurStockParTypeGlobal;
  produits_maison?: ValeurStockProduitsMaison;
  produits_boutiques?: ValeurStockProduitsBoutiques;
}

export interface StatistiquesBeneficesResponse {
  filtres_appliques?: StatistiquesBeneficesFiltres;
  nb_commandes: number;
  totaux: StatistiquesBeneficesTotaux;
  par_categorie: StatistiquesBeneficesParCategorie;
  valeur_stock_marchand?: ValeurStockMarchand;
  // Legacy / fallback arrays
  produits?: any[];
  lots?: any[];
  benefices_par_type?: any[];
  chiffre_affaires_total?: string;
  benefice_total?: string;
  cout_total?: string;
  marge_globale?: string | number;
}
