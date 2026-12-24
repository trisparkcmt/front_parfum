/**
 * @file services/apiService.ts
 * @description Centralized API Service Layer for all Django backend endpoints.
 * Implements all endpoints from the API documentation.
 */

import { api, isDashboardContext } from './api';
import type {
  User,
  Essence,
  Product,
  Order,
  CustomComposition,
  Accessory,
  CompanyInfo,
  BoutiqueVente,
  BoutiquePortefeuille,
  BoutiqueProductsParams,
  BoutiqueProductsPaginatedResponse,
  BoutiqueApplyPayload,
  BoutiqueAdminFinancier,
  BoutiqueAdminRequest,
  BoutiqueEffectuerVersementPayload,
  BoutiqueEffectuerVersementResponse,
  BoutiqueValidatePayload,
  BoutiqueFullDetail,
  PrestataireApplyPayload,
} from '@/types';

import { fetchAllCatalogPages } from '@/lib/catalogUtils';

export interface PerfumeColor {
  id: number;
  nom: string;
  code_hex: string;
  actif: boolean;
  date_creation: string;
}

export interface WholesaleConfiguration {
  minimum_parfums: number;
  minimum_huiles: number;
  minimum_essences_ml: number;
  autoriser_panier_mixte: boolean;
  categories_parfum_eligibles?: number[] | Array<{ id: number }>;
  date_modification?: string;
}

export interface WholesaleEssenceFormat {
  id: number;
  essence: number;
  essence_nom: string;
  nom: string;
  volume_ml: number;
  prix_unitaire: string;
  marge_minimale_pct: string;
  stock_disponible_ml: string;
  actif: boolean;
  date_creation?: string;
}

export interface WholesalePriceTier {
  id: number;
  type_produit: 'parfum' | 'huile' | 'format_essence';
  produit_id: number;
  type_produit_detail: string;
  produit_nom: string;
  quantite_min: number;
  prix_unitaire: string;
  marge_minimale_pct: string;
  actif: boolean;
  date_creation?: string;
}

export interface WholesalePriceCalculation {
  type_produit: 'parfum' | 'huile' | 'format_essence';
  produit_id: number;
  produit: string;
  quantite: number;
  quantite_min_palier: number | null;
  prix_unitaire: string;
  prix_unitaire_standard: string;
  total: string;
  economie: string;
  stock_disponible: number;
  minimum_commande_gros: number;
  unite_minimum: 'unites' | 'ml';
  minimum_atteint_pour_ce_produit: boolean;
}

// ============================================================================
// AUTHENTICATION & USER MANAGEMENT
// ============================================================================

export const authService = {
  /**
   * Web login - JWT tokens stored in HttpOnly cookies by server
   */
  webLogin: async (emailOrPhone: string, password: string): Promise<{ user: User }> => {
    try {
      const payload = emailOrPhone.includes('@')
        ? { email: emailOrPhone, password }
        : { telephone: emailOrPhone, password };
      const response = await api.post('auth/web/login/', payload);
      return response.data;
    } catch (error: any) {
      console.error('authService: webLogin failed. Error details:', error.response?.data || error.message);
      throw error;
    }
  },

  /**
   * Mobile/API login - JWT tokens returned in response body
   */
  mobileLogin: async (
    emailOrPhone: string,
    password: string
  ): Promise<{ access: string; refresh: string; user: any }> => {
    const payload = emailOrPhone.includes('@')
      ? { email: emailOrPhone, password }
      : { telephone: emailOrPhone, password };
    const response = await api.post('auth/mobile/login/', payload);
    return response.data;
  },

  /**
   * Get current user profile with favorites, carts, orders and financial stats
   */
  getMe: async (): Promise<User> => {
    const response = await api.get('auth/me/');
    return response.data;
  },

  /**
   * Register new user
   */
  register: async (data: {
    email: string;
    password: string;
    password_confirm: string;
    first_name: string;
    last_name: string;
    telephone?: string;
  }) => {
    const response = await api.post('auth/registration/', data);
    return response.data;
  },

  /**
   * Logout current user
   */
  logout: async () => {
    const response = await api.post('auth/logout/');
    return response.data;
  },

  /**
   * Update user profile
   */
  updateProfile: async (data: {
    first_name?: string;
    last_name?: string;
    telephone?: string;
    current_password?: string;
  }) => {
    const response = await api.patch('auth/me/', data);
    return response.data;
  },

  /**
   * Change email with verification
   */
  changeEmail: async (email: string, current_password: string) => {
    const response = await api.post('auth/me/change-email/', {
      email,
      current_password,
    });
    return response.data;
  },

  /**
   * Change password
   */
  changePassword: async (
    oldPassword: string,
    newPassword: string,
    newPasswordConfirm: string
  ) => {
    const response = await api.post('auth/password/change/', {
      old_password: oldPassword,
      new_password1: newPassword,
      new_password2: newPasswordConfirm,
    });
    return response.data;
  },

  /** Upload the authenticated user's profile photo. */
  uploadProfilePhoto: async (photo: File) => {
    const formData = new FormData();
    formData.append('photo', photo);
    const response = await api.post('auth/me/photo/', formData);
    return response.data;
  },

  /** Permanently delete the authenticated user's account. */
  deleteAccount: async () => {
    const response = await api.delete('auth/me/supprimer-compte/');
    return response.data;
  },

  /**
   * Verify email verification key
   */
  verifyEmail: async (key: string) => {
    const response = await api.post('auth/registration/verify-email/', { key });
    return response.data;
  },

  /**
   * Resend email verification link
   */
  resendVerificationEmail: async (email: string) => {
    const response = await api.post('auth/registration/resend-email/', { email });
    return response.data;
  },

  /**
   * Request password reset link
   */
  requestPasswordReset: async (email: string) => {
    const response = await api.post('auth/password/reset/', { email });
    return response.data;
  },

  /**
   * Confirm password reset with token
   */
  confirmPasswordReset: async (data: {
    uid: string;
    token: string;
    new_password: string;
    new_password_confirm: string;
  }) => {
    const response = await api.post('auth/password/reset/confirm/', data);
    return response.data;
  },

  /**
   * Refresh JWT token
   */
  refreshToken: async (refresh: string) => {
    const response = await api.post('auth/token/refresh/', { refresh });
    return response.data;
  },

  /**
   * Verify JWT token validity
   */
  verifyToken: async (token: string) => {
    const response = await api.post('auth/token/verify/', { token });
    return response.data;
  },

  /**
   * Google OAuth2 Login
   */
  googleLogin: async (accessToken: string, code?: string, idToken?: string) => {
    const response = await api.post('auth/google/', {
      access_token: accessToken,
      code,
      id_token: idToken,
    });
    return response.data;
  },

  /**
   * Get direct user details (email, first_name, last_name)
   */
  getUserDetails: async () => {
    const response = await api.get('auth/user/');
    return response.data;
  },

  /**
   * Update direct user details
   */
  updateUserDetails: async (data: {
    first_name?: string;
    last_name?: string;
    email?: string;
  }) => {
    const response = await api.patch('auth/user/', data);
    return response.data;
  },

  /**
   * Alias for getMe() - Get current user profile
   */
  getCurrentUser: async (): Promise<User> => {
    const response = await api.get('auth/me/');
    return response.data;
  },
};

// ============================================================================
// SHOP & CATALOG
// ============================================================================

export const shopService = {
  getWholesaleConfiguration: async (): Promise<WholesaleConfiguration> => {
    const response = await api.get('shop/gros/configuration/');
    return response.data;
  },

  updateWholesaleConfiguration: async (
    data: Partial<Omit<WholesaleConfiguration, 'date_modification'>>
  ): Promise<WholesaleConfiguration> => {
    const response = await api.patch('shop/gros/configuration/', data);
    return response.data;
  },

  getWholesaleEssenceFormats: async (params?: { essence?: number; actif?: boolean }): Promise<WholesaleEssenceFormat[]> => {
    const response = await api.get('shop/gros/formats-essence/', {
      params,
      headers: { 'X-Vente-Type': 'gros' },
    });
    const data = response.data;
    const formats = data?.results || data?.resultats || data;
    if (!Array.isArray(formats)) throw new Error('Invalid wholesale essence formats response');
    return formats;
  },

  createWholesaleEssenceFormat: async (data: {
    essence: number;
    nom?: string;
    volume_ml: number;
    prix_unitaire: string;
    marge_minimale_pct?: string;
    actif?: boolean;
  }): Promise<WholesaleEssenceFormat> => {
    const response = await api.post('shop/gros/formats-essence/', data);
    return response.data;
  },

  updateWholesaleEssenceFormat: async (
    id: number,
    data: Partial<Pick<WholesaleEssenceFormat, 'essence' | 'nom' | 'volume_ml' | 'prix_unitaire' | 'marge_minimale_pct' | 'actif'>>
  ): Promise<WholesaleEssenceFormat> => {
    const response = await api.patch(`shop/gros/formats-essence/${id}/`, data);
    return response.data;
  },

  deleteWholesaleEssenceFormat: async (id: number) => {
    const response = await api.delete(`shop/gros/formats-essence/${id}/`);
    return response.data;
  },

  getWholesalePriceTiers: async (params: {
    type_produit: WholesalePriceTier['type_produit'];
    produit_id: number;
  }): Promise<WholesalePriceTier[]> => {
    const response = await api.get('shop/gros/paliers/', { params });
    const data = response.data;
    const tiers = data?.results || data?.resultats || data;
    if (!Array.isArray(tiers)) throw new Error('Invalid wholesale price tiers response');
    return tiers;
  },

  createWholesalePriceTier: async (data: {
    type_produit: WholesalePriceTier['type_produit'];
    produit_id: number;
    quantite_min: number;
    prix_unitaire: string;
    marge_minimale_pct?: string;
    actif?: boolean;
  }): Promise<WholesalePriceTier> => {
    const response = await api.post('shop/gros/paliers/', data);
    return response.data;
  },

  updateWholesalePriceTier: async (
    id: number,
    data: Partial<Pick<WholesalePriceTier, 'quantite_min' | 'prix_unitaire' | 'marge_minimale_pct' | 'actif'>>
  ): Promise<WholesalePriceTier> => {
    const response = await api.patch(`shop/gros/paliers/${id}/`, data);
    return response.data;
  },

  deleteWholesalePriceTier: async (id: number) => {
    const response = await api.delete(`shop/gros/paliers/${id}/`);
    return response.data;
  },

  calculateWholesalePrice: async (data: {
    type_produit: WholesalePriceTier['type_produit'];
    produit_id: number;
    quantite: number;
  }): Promise<WholesalePriceCalculation> => {
    const response = await api.post('shop/gros/calculer/', data, {
      headers: { 'X-Vente-Type': 'gros' },
    });
    return response.data;
  },

  /**
   * Get paginated list of perfumes with filters
   */
  getPerfumes: async (params?: {
    search?: string;
    marque?: string;
    prix_min?: number;
    prix_max?: number;
    famille_olfactive?: string;
    genre?: string;
    est_nouveau?: boolean;
    est_bestseller?: boolean;
    ordering?: string;
    page?: number;
    limit?: number;
    contenance_ml?: number;
    humeur?: string;
    intensite?: string;
    occasion?: string;
    saison?: string;
    tags?: string;
    categorie?: number;
    vente_gros?: boolean;
  }) => {
    const response = await api.get('shop/parfums/', {
      params,
      headers: params?.vente_gros ? { 'X-Vente-Type': 'gros' } : undefined,
    });
    return response.data;
  },

  /**
   * Create new perfume (Admin)
   */
  createPerfume: async (data: any) => {
    const response = await api.post('shop/parfums/', data);
    return response.data;
  },

  /**
   * Get perfume details by slug
   */
  getPerfumeBySlug: async (slug: string): Promise<Product> => {
    const response = await api.get(`shop/parfums/${slug}/`);
    return response.data;
  },

  /**
   * Update perfume details (Admin)
   */
  updatePerfume: async (slug: string, data: any) => {
    const response = await api.patch(`shop/parfums/${slug}/`, data);
    return response.data;
  },

  /**
   * Delete perfume (Admin)
   */
  deletePerfume: async (slug: string) => {
    const response = await api.delete(`shop/parfums/${slug}/`);
    return response.data;
  },

  /**
   * Add/remove perfume from favorites
   */
  togglePerfumeFavorite: async (slug: string) => {
    const response = await api.post(`shop/parfums/${slug}/favori/`);
    return response.data;
  },

  /**
   * Get paginated list of diffuseurs with filters
   */
  getDiffuseurs: async (params?: {
    search?: string;
    ordering?: string;
    page?: number;
    limit?: number;
    type_technologie?: string;
    est_connecte?: boolean;
    prix_min?: number;
    prix_max?: number;
  }) => {
    const response = await api.get('shop/diffuseurs/', { params });
    return response.data;
  },

  /**
   * Get diffuseur details by slug
   */
  getDiffuseurBySlug: async (slug: string) => {
    const response = await api.get(`shop/diffuseurs/${slug}/`);
    return response.data;
  },

  /**
   * Get historical bestsellers perfumes (Top 20)
   */
  getPerfumeBestsellers: async () => {
    const response = await api.get('shop/bestsellers/');
    return response.data;
  },

  /**
   * Get hotsellers perfumes of current month (Top 10)
   */
  getPerfumeHotsellers: async () => {
    const response = await api.get('shop/hotsellers/');
    return response.data;
  },

  /**
   * Get paginated list of accessories with filters
   */
  getAccessories: async (params?: {
    type_accessoire?: number;
    type_nom?: string;
    marque?: string;
    couleur?: string;
    matiere?: string;
    taille?: string;
    prix_min?: number;
    prix_max?: number;
    en_stock?: boolean;
    page?: number;
    limit?: number;
    search?: string;
    ordering?: string;
  }) => {
    const response = await api.get('shop/accessoires/', { params });
    return response.data;
  },

  /**
   * Create new accessory (Admin)
   */
  createAccessory: async (data: any) => {
    const response = await api.post('shop/accessoires/', data);
    return response.data;
  },

  /**
   * Get accessory details by slug
   */
  getAccessoryBySlug: async (slug: string): Promise<Accessory> => {
    const response = await api.get(`shop/accessoires/${slug}/`);
    return response.data;
  },

  /**
   * Update accessory details (Admin)
   */
  updateAccessory: async (slug: string, data: any) => {
    const response = await api.patch(`shop/accessoires/${slug}/`, data);
    return response.data;
  },

  /**
   * Delete accessory (Admin)
   */
  deleteAccessory: async (slug: string) => {
    const response = await api.delete(`shop/accessoires/${slug}/`);
    return response.data;
  },

  /**
   * Get saved company information
   */
  getCompanyInfos: async (): Promise<CompanyInfo[]> => {
    const response = await api.get('shop/infos-entreprise/');
    return response.data;
  },

  /**
   * Get company information detail by ID
   */
  getCompanyInfoById: async (id: number): Promise<CompanyInfo> => {
    const response = await api.get(`shop/infos-entreprise/${id}/`);
    return response.data;
  },

  /**
   * Create company information (Admin)
   */
  createCompanyInfo: async (data: any) => {
    const response = await api.post('shop/infos-entreprise/', data);
    return response.data;
  },

  /**
   * Update company information (Admin)
   */
  updateCompanyInfo: async (id: number, data: any) => {
    const response = await api.patch(`shop/infos-entreprise/${id}/`, data);
    return response.data;
  },

  /**
   * Delete company information (Admin)
   */
  deleteCompanyInfo: async (id: number) => {
    const response = await api.delete(`shop/infos-entreprise/${id}/`);
    return response.data;
  },

  /**
   * Add/remove accessory from favorites
   */
  toggleAccessoryFavorite: async (slug: string) => {
    const response = await api.post(`shop/accessoires/${slug}/favori/`);
    return response.data;
  },

  /**
   * Add/remove finished essence from favorites
   */
  toggleFinishedEssenceFavorite: async (id: number | string) => {
    const response = await api.post(`shop/produits-essence/${id}/favori/`);
    return response.data;
  },

  /**
   * Get historical bestsellers accessories
   */
  getAccessoryBestsellers: async () => {
    const response = await api.get('shop/accessoires/bestsellers/');
    return response.data;
  },

  /**
   * Get hotsellers accessories of current month
   */
  getAccessoryHotsellers: async () => {
    const response = await api.get('shop/accessoires/hotsellers/');
    return response.data;
  },

  /**
   * Get list of available bottles for DIY creation
   */
  getBottles: async (params?: {
    type_flacon?: number;
    type_nom?: string;
    contenance_ml?: number;
    contenance_min?: number;
    contenance_max?: number;
    stock_min?: number;
    stock_max?: number;
    couleur?: string;
    en_stock?: boolean;
    matiere?: string;
    search?: string;
    ordering?: string;
    page?: number;
  }) => {
    const response = await api.get('shop/flacons/', { params });
    return response.data;
  },

  /**
   * Create new bottle (Admin)
   */
  createBottle: async (data: any) => {
    const response = await api.post('shop/flacons/', data);
    return response.data;
  },

  /**
   * Get bottle details by ID
   */
  getBottleById: async (id: number) => {
    const response = await api.get(`shop/flacons/${id}/`);
    return response.data;
  },

  /**
   * Update bottle details (Admin)
   */
  updateBottle: async (id: number, data: any) => {
    const response = await api.patch(`shop/flacons/${id}/`, data);
    return response.data;
  },

  /**
   * Delete bottle (Admin)
   */
  deleteBottle: async (id: number) => {
    const response = await api.delete(`shop/flacons/${id}/`);
    return response.data;
  },

  /**
   * Get user's favorites list
   */
  getFavorites: async () => {
    const response = await api.get('shop/favoris/');
    return response.data;
  },

  /**
   * Add a product to favorites by ID
   */
  addFavorite: async (data: { parfum?: number; accessoire?: number }) => {
    const response = await api.post('shop/favoris/', data);
    return response.data;
  },

  /**
   * Delete a favorite by ID
   */
  deleteFavorite: async (id: number) => {
    const response = await api.delete(`shop/favoris/${id}/`);
    return response.data;
  },

  // ==========================================
  // CLASSIFICATIONS & METADATA
  // ==========================================

  /**
   * Get all classification tags
   */
  getTags: async () => {
    const response = await api.get('shop/tags/');
    return response.data;
  },

  /**
   * Get active perfume tags for select/dropdown lists
   */
  getPerfumeTags: async (params?: { search?: string; ordering?: string }) => {
    const response = await api.get('shop/tags-parfum/', { params });
    return response.data;
  },

  /**
   * Get active essence tags for select/dropdown lists
   */
  getEssenceTags: async (params?: { search?: string; ordering?: string }) => {
    const response = await api.get('shop/tags-essence/', { params });
    return response.data;
  },

  /**
   * Get active accessory tags for select/dropdown lists
   */
  getAccessoryTags: async (params?: { search?: string; ordering?: string }) => {
    const response = await api.get('shop/tags-accessoire/', { params });
    return response.data;
  },

  /**
   * Get active tag list in lab/essence context
   */
  getLabEssenceTags: async (params?: { search?: string; ordering?: string }) => {
    const response = await api.get('lab/tags-essence/', { params });
    return response.data;
  },

  /**
   * Create new tag (Admin)
   */
  createTag: async (data: any) => {
    const response = await api.post('shop/tags/', data);
    return response.data;
  },

  /**
   * Get tag details by slug
   */
  getTagBySlug: async (slug: string) => {
    const response = await api.get(`shop/tags/${slug}/`);
    return response.data;
  },

  /**
   * Update tag (Admin)
   */
  updateTag: async (slug: string, data: any) => {
    const response = await api.patch(`shop/tags/${slug}/`, data);
    return response.data;
  },

  /**
   * Delete tag (Admin)
   */
  deleteTag: async (slug: string) => {
    const response = await api.delete(`shop/tags/${slug}/`);
    return response.data;
  },

  /**
   * Get perfume categories
   */
  getPerfumeCategories: async () => {
    const response = await api.get('shop/categories-parfum/');
    return response.data;
  },

  /**
   * Get the admin-managed colors available for custom perfumes.
   */
  getPerfumeColors: async (): Promise<PerfumeColor[]> => {
    const response = await api.get('lab/couleurs-parfum/');
    const data = response.data;
    const colors = data?.results || data?.resultats || data;
    if (!Array.isArray(colors)) {
      throw new Error('Invalid perfume colors response');
    }
    return colors;
  },

  /**
   * Create an admin-managed color for custom perfumes.
   */
  createPerfumeColor: async (data: Pick<PerfumeColor, 'nom' | 'code_hex'>): Promise<PerfumeColor> => {
    const response = await api.post('lab/couleurs-parfum/', {
      ...data,
      actif: true,
    });
    return response.data;
  },

  updatePerfumeColor: async (
    id: number,
    data: Partial<Pick<PerfumeColor, 'nom' | 'actif'>>
  ): Promise<PerfumeColor> => {
    const response = await api.patch(`lab/couleurs-parfum/${id}/`, data);
    return response.data;
  },

  deletePerfumeColor: async (id: number): Promise<void> => {
    await api.delete(`lab/couleurs-parfum/${id}/`);
  },

  /**
   * Create perfume category (Admin)
   */
  createPerfumeCategory: async (data: any) => {
    const response = await api.post('shop/categories-parfum/', data);
    return response.data;
  },

  /**
   * Get perfume category by ID
   */
  getPerfumeCategoryById: async (id: number) => {
    const response = await api.get(`shop/categories-parfum/${id}/`);
    return response.data;
  },

  /**
   * Update perfume category (Admin)
   */
  updatePerfumeCategory: async (id: number, data: any) => {
    const response = await api.patch(`shop/categories-parfum/${id}/`, data);
    return response.data;
  },

  /**
   * Delete perfume category (Admin)
   */
  deletePerfumeCategory: async (id: number) => {
    const response = await api.delete(`shop/categories-parfum/${id}/`);
    return response.data;
  },

  /**
   * Get accessory types
   */
  getAccessoryTypes: async () => {
    const response = await api.get('shop/types-accessoire/');
    return response.data;
  },

  /**
   * Create accessory type (Admin)
   */
  createAccessoryType: async (data: any) => {
    const response = await api.post('shop/types-accessoire/', data);
    return response.data;
  },

  /**
   * Get accessory type by ID
   */
  getAccessoryTypeById: async (id: number) => {
    const response = await api.get(`shop/types-accessoire/${id}/`);
    return response.data;
  },

  /**
   * Update accessory type (Admin)
   */
  updateAccessoryType: async (id: number, data: any) => {
    const response = await api.patch(`shop/types-accessoire/${id}/`, data);
    return response.data;
  },

  /**
   * Delete accessory type (Admin)
   */
  deleteAccessoryType: async (id: number) => {
    const response = await api.delete(`shop/types-accessoire/${id}/`);
    return response.data;
  },

  /**
   * Get bottle types
   */
  getBottleTypes: async () => {
    const response = await api.get('shop/types-flacon/');
    return response.data;
  },

  /**
   * Create bottle type (Admin)
   */
  createBottleType: async (data: any) => {
    const response = await api.post('shop/types-flacon/', data);
    return response.data;
  },

  /**
   * Get bottle type by ID
   */
  getBottleTypeById: async (id: number) => {
    const response = await api.get(`shop/types-flacon/${id}/`);
    return response.data;
  },

  /**
   * Update bottle type (Admin)
   */
  updateBottleType: async (id: number, data: any) => {
    const response = await api.patch(`shop/types-flacon/${id}/`, data);
    return response.data;
  },

  /**
   * Delete bottle type (Admin)
   */
  deleteBottleType: async (id: number) => {
    const response = await api.delete(`shop/types-flacon/${id}/`);
    return response.data;
  },

  /**
   * Get finished essence products
   * Public: only actif=true, prix>0, in-stock essences.
   * Dashboard: all items (requires X-Dashboard-Context header, set automatically).
   */
  getFinishedEssences: async (params?: {
    essence?: number;
    taille_ml?: number;
    page?: number;
    limit?: number;
    search?: string;
    ordering?: string;
    vente_gros?: boolean;
  }) => {
    const response = await api.get('shop/produits-essence/', {
      params,
      headers: params?.vente_gros
        ? { 'X-Vente-Type': 'gros', 'X-Context': 'boutique' }
        : { 'X-Context': isDashboardContext() ? 'dashboard' : 'boutique' },
    });
    return response.data;
  },

  /**
   * Get list of essences for public shop (Huile category)
   */
  getPublicEssences: async (params?: {
    search?: string;
    famille_olfactive?: string;
    humeur?: string;
    saison?: string;
    occasion?: string;
    genre?: string;
    intensite?: string;
    prix_min?: number;
    prix_max?: number;
    tags?: string;
    page?: number;
    ordering?: string;
    actif?: boolean;
  }) => {
    const response = await api.get('lab/essences/', {
      params,
      headers: { 'X-Context': 'boutique' },
    });
    return response.data;
  },

  /**
   * Create or upsert a finished essence product (Admin / Serveuse).
   * If a ProduitFiniEssence already exists for (essence, taille_ml),
   * the server performs an update instead of creating a duplicate.
   */
  createFinishedEssence: async (data: {
    essence: number;
    taille_ml: number;
    prix: string;
    prix_promotionnel?: string | null;
    actif?: boolean;
  } | FormData) => {
    const response = await api.post('shop/produits-essence/', data, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Get finished essence by ID
   */
  getFinishedEssenceById: async (id: number) => {
    const response = await api.get(`shop/produits-essence/${id}/`, {
      headers: { 'X-Context': isDashboardContext() ? 'dashboard' : 'boutique' },
    });
    return response.data;
  },

  /**
   * Update finished essence — price, size, actif (Admin / Serveuse)
   */
  updateFinishedEssence: async (id: number, data: {
    prix?: string;
    prix_promotionnel?: string | null;
    taille_ml?: number;
    actif?: boolean;
  } | FormData) => {
    const response = await api.patch(`shop/produits-essence/${id}/`, data, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Delete finished essence (Admin / Serveuse)
   */
  deleteFinishedEssence: async (id: number) => {
    const response = await api.delete(`shop/produits-essence/${id}/`, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Get active promotions across perfumes and accessories
   */
  getPromotions: async (params?: { page?: number }) => {
    const response = await api.get('shop/promotions/', { params });
    return response.data;
  },
};

// ============================================================================
// LABORATORY & DIY
// ============================================================================

export const labService = {
  /**
   * Get list of essences with filters
   */
  getEssences: async (params?: {
    search?: string;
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
    tags?: string;
    page?: number;
    ordering?: string;
  }): Promise<Essence[]> => {
    if (params?.page) {
      const response = await api.get('lab/essences/', {
        params,
        headers: {
          'X-Context': typeof window !== 'undefined' && isDashboardContext() ? 'dashboard' : 'labo',
        },
      });
      return response.data.resultats || response.data.results || response.data;
    }
    return fetchAllCatalogPages<Essence>((p: number) =>
      labService.getEssencesRaw({ ...params, page: p })
    );
  },

  getEssencesRaw: async (params?: Record<string, any>): Promise<any> => {
    const response = await api.get('lab/essences/', {
      params,
      headers: {
        'X-Context': typeof window !== 'undefined' && isDashboardContext() ? 'dashboard' : 'labo',
      },
    });
    return response.data;
  },

  /**
   * Get list of base ingredients
   */
  getIngredients: async (params?: {
    search?: string;
    prix_min?: number;
    prix_max?: number;
    stock_min?: number;
    page?: number;
    ordering?: string;
  }): Promise<Essence[]> => {
    const response = await api.get('lab/ingredients/', { params });
    return response.data.resultats || response.data.results || response.data;
  },

  getIngredientsRaw: async (params?: Record<string, any>): Promise<any> => {
    const response = await api.get('lab/ingredients/', { params });
    return response.data;
  },

  /**
   * Get user's custom perfume compositions
   */
  getCustomPerfumes: async (params?: { page?: number; page_size?: number }) => {
    const response = await api.get('lab/parfums-perso/', { params });
    return response.data;
  },

  /**
   * Get a single custom perfume composition by ID
   *
   * Some shared links may hit the detail endpoint before the object is visible to
   * the current session (for example, a private composition shared by another user).
   * In that case, fall back to the list endpoint and resolve by id so the atelier
   * can still handle the link gracefully instead of crashing on a 404.
   */
  getCustomPerfume: async (id: number) => {
    try {
      const response = await api.get(`lab/parfums-perso/${id}/`);
      return response.data;
    } catch (error: any) {
      if (error?.response?.status !== 404) {
        throw error;
      }

      const listResponse = await api.get('lab/parfums-perso/');
      const list = listResponse.data?.results || listResponse.data?.resultats || listResponse.data || [];
      const found = Array.isArray(list)
        ? list.find((item: any) => Number(item.id) === Number(id))
        : null;

      if (!found) {
        throw error;
      }

      return found;
    }
  },

  /**
   * Create custom perfume with formulas
   */
  createCustomPerfume: async (data: {
    nom: string;
    description?: string;
    flacon: number;
    lignes: Array<{
      essence?: number;
      essence_personnalisee?: number;
      ingredient?: number;
      quantite_ml: number;
    }>;
    couleur?: string;
  }): Promise<CustomComposition> => {
    const response = await api.post('lab/parfums-perso/', data);
    return response.data;
  },

  /**
   * Update an existing custom perfume composition
   */
  updateCustomPerfume: async (id: number, data: {
    nom?: string;
    description?: string;
    flacon?: number;
    lignes?: Array<{
      essence?: number;
      essence_personnalisee?: number;
      ingredient?: number;
      quantite_ml: number;
    }>;
    couleur?: string;
  }): Promise<CustomComposition> => {
    const response = await api.patch(`lab/parfums-perso/${id}/`, data);
    return response.data;
  },
  recalculateCustomPerfume: async (id: number) => {
    const response = await api.post(`lab/parfums-perso/${id}/recalculer/`);
    return response.data;
  },

  /**
   * Delete a custom perfume composition
   */
  deleteCustomPerfume: async (id: number) => {
    const response = await api.delete(`lab/parfums-perso/${id}/`);
    return response.data;
  },

  /**
   * Create custom essence from raw ingredients
   */
  createCustomEssence: async (data: {
    nom: string;
    lignes: Array<{
      ingredient: number;
      quantite_ml: number;
    }>;
  }) => {
    const response = await api.post('lab/essences-perso/', data);
    return response.data;
  },

  /**
   * Get AI recommendation based on prompt
   */
  getAIRecommendation: async (prompt: string) => {
    const response = await api.post('lab/ia-recommandation/', { prompt });
    return response.data;
  },

  /**
   * Get active AI conversation history for logged-in user or anonymous session
   */
  getIAConversations: async (): Promise<{
    client: string;
    total_messages: number;
    messages: Array<{ id: number; role: 'user' | 'assistant'; content: string; created_at: string; metadata?: Record<string, unknown> }>;
  }> => {
    const response = await api.get('lab/ia-conversations/');
    return response.data;
  },

  /**
   * Reset / clear active AI conversation summary (logged-in user or anonymous session)
   */
  resetIAChatSummary: async (): Promise<{ detail: string }> => {
    const response = await api.delete('lab/ia-conversations/resume/');
    return response.data;
  },

  clearIAConversations: async (): Promise<{ detail: string }> => {
    const response = await api.delete('lab/ia-conversations/');
    return response.data;
  },

  /**
   * Apply one uploaded image as the main image for every essence.
   */
  applyGlobalEssenceImage: async (image: File): Promise<{
    detail: string;
    essences_mises_a_jour: number;
    image_principale: string;
  }> => {
    const formData = new FormData();
    formData.append('image', image);
    const response = await api.post('lab/essences/appliquer-image-toutes/', formData);
    return response.data;
  },

  /**
   * Create a new essence — supports simple or full creation
   * (with initial_lot and produits_finis) via EssenceCreateFullSerializer (Admin)
   */
  createEssence: async (data: {
    marque: string;
    nom: string;
    categorie: string;
    code_reference?: string;
    description?: string;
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
    prix_par_ml: string;
    seuil_alerte_ml?: string;
    actif?: boolean;
    tag_ids?: number[];
    initial_lot?: {
      stock_ml: string;
      quantite_initiale_ml?: string;
      prix_achat_par_ml?: string;
      reference_fournisseur?: string;
      actif?: boolean;
    };
    produits_finis?: Array<{
      taille_ml: number;
      prix: string;
      prix_promotionnel?: string | null;
    }>;
  } | FormData) => {
    const response = await api.post('lab/essences/', data, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Update an essence (Admin)
   * Uses slug-based modifier endpoint when a slug is supplied.
   */
  updateEssence: async (slugOrId: number | string, data: {
    marque?: string;
    nom?: string;
    categorie?: string;
    code_reference?: string;
    description?: string;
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
    prix_par_ml?: string;
    seuil_alerte_ml?: string;
    actif?: boolean;
    tag_ids?: number[];
  }) => {
    const endpoint = typeof slugOrId === 'number'
      ? `lab/essences/${slugOrId}/`
      : `lab/essences/${slugOrId}/modifier/`;
    const response = await api.patch(endpoint, data, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Get a single essence by slug
   */
  getEssenceBySlug: async (slug: string) => {
    const response = await api.get(`lab/essences/${slug}/`, {
      headers: { 'X-Context': typeof window !== 'undefined' && isDashboardContext() ? 'dashboard' : 'boutique' },
    });
    return response.data;
  },

  /**
   * Delete an essence (Admin)
   * @param slugOrId - Slug or numeric ID of the essence to delete
   */
  deleteEssence: async (slugOrId: number | string) => {
    const response = await api.delete(`lab/essences/${slugOrId}/`, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Create base ingredient (Admin)
   */
  createIngredient: async (data: any) => {
    const response = await api.post('lab/ingredients/', data);
    return response.data;
  },

  /**
   * Update base ingredient (Admin)
   */
  updateIngredient: async (id: number, data: any) => {
    const response = await api.patch(`lab/ingredients/${id}/`, data);
    return response.data;
  },

  /**
   * Delete base ingredient (Admin)
   */
  deleteIngredient: async (id: number) => {
    const response = await api.delete(`lab/ingredients/${id}/`);
    return response.data;
  },

  /**
   * Get all essence lots with optional filters (Admin / Laborantin)
   * stock_precedent_ml is auto-computed server-side on creation.
   */
  getLotsEssence: async (params?: {
    essence?: number;
    actif?: boolean;
    page?: number;
  }) => {
    const response = await api.get('lab/lots-essence/', {
      params,
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Get single essence lot by ID
   */
  getLotEssenceById: async (id: number) => {
    const response = await api.get(`lab/lots-essence/${id}/`, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Create an essence lot (Admin / Laborantin)
   * stock_precedent_ml is computed automatically from all active lots of the essence.
   */
  createLotEssence: async (data: {
    essence: number;
    stock_ml: string;
    quantite_initiale_ml?: string;
    prix_achat_par_ml?: string;
    reference_fournisseur?: string;
    actif?: boolean;
  }) => {
    const response = await api.post('lab/lots-essence/', data, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Update an essence lot — use PATCH for partial updates (Admin / Laborantin)
   * Useful for manual inventory adjustments (stock_ml) or changing actif/reference.
   */
  updateLotEssence: async (id: number, data: {
    stock_ml?: string;
    quantite_initiale_ml?: string;
    prix_achat_par_ml?: string;
    reference_fournisseur?: string;
    actif?: boolean;
  }) => {
    const response = await api.patch(`lab/lots-essence/${id}/`, data, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Delete an essence lot (Admin / Laborantin)
   */
  deleteLotEssence: async (id: number) => {
    const response = await api.delete(`lab/lots-essence/${id}/`, {
      headers: { 'X-Context': 'dashboard' },
    });
    return response.data;
  },

  /**
   * Get available labo inventory list (Admin / Laborantin / Serveuse)
   */
  getLaboInventoryAvailable: async () => {
    const response = await api.get('lab/labo/essences/disponible/disponible/');
    return response.data;
  },

  /**
   * Get labo inventory item detail by slug (Admin / Laborantin / Serveuse)
   */
  getLaboInventoryDetail: async (slug: string) => {
    const response = await api.get(`lab/labo/essences/disponible/${slug}/detail/`);
    return response.data;
  },

  /**
   * Get labo inventory list (Admin / Laborantin)
   */
  getLaboInventory: async () => {
    const response = await api.get('lab/labo/essences/disponible/');
    return response.data;
  },

  /**
   * Get labo inventory item detail (Admin / Laborantin)
   */
  getLaboInventoryById: async (id: number) => {
    const response = await api.get(`lab/labo/essences/disponible/${id}/`);
    return response.data;
  },

  /**
   * Update labo inventory item (Admin / Laborantin)
   */
  updateLaboInventory: async (id: number, data: any) => {
    const response = await api.patch(`lab/labo/essences/disponible/${id}/`, data);
    return response.data;
  },

  /**
   * Delete labo inventory item (Admin / Laborantin)
   */
  deleteLaboInventory: async (id: number) => {
    const response = await api.delete(`lab/labo/essences/disponible/${id}/`);
    return response.data;
  },
};


// ============================================================================
// BOUTIQUE SPACE
// ============================================================================

export const boutiqueService = {
  getVentes: async (): Promise<BoutiqueVente[]> => {
    const response = await api.get('auth/boutique/ventes/');
    return response.data;
  },

  getPortefeuille: async (): Promise<BoutiquePortefeuille> => {
    try {
      const response = await api.get('auth/boutique/portefeuille/');
      return response.data;
    } catch (err: any) {
      if (err.response?.status !== 404 && err.response?.status !== 403) throw err;
      const fallback = await api.get('auth/me/boutique/portefeuille/');
      return fallback.data;
    }
  },

  getProduits: async (params?: BoutiqueProductsParams): Promise<BoutiqueProductsPaginatedResponse> => {
    try {
      const response = await api.get('auth/me/boutique/produits/', { params });
      return response.data;
    } catch (err: any) {
      if (err.response && err.response.status === 404) {
        // Fallback
        const response = await api.get('auth/boutique/produits/', { params });
        return response.data;
      }
      throw err;
    }
  },

  apply: async (data: BoutiqueApplyPayload | FormData): Promise<any> => {
    let payload = data;
    if (!(data instanceof FormData)) {
      payload = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          (payload as FormData).append(key, value as Blob | string);
        }
      });
    }
    const response = await api.post('auth/boutique/apply/', payload);
    return response.data;
  },

  cancelApplication: async (): Promise<any> => {
    const response = await api.delete('auth/boutique/cancel-application/');
    return response.data;
  },
};

// ============================================================================
// PARTNER & PROVIDER SPACE
// ============================================================================

export const partnerService = {
  /**
   * Check whether an applicant-selected promo code is available.
   */
  checkPromoCode: async (codePromo: string): Promise<{
    available: boolean;
    code_promo: string | null;
    detail: string;
  }> => {
    const response = await api.get('auth/prestataire/check-code-promo/', {
      params: { code_promo: codePromo },
    });
    return response.data;
  },

  /**
   * Apply to become a partner/provider
   */
  applyAsPartner: async (data: PrestataireApplyPayload | FormData) => {
    let payload = data;
    if (!(data instanceof FormData)) {
      payload = new FormData();
      if (data.photo) {
        (payload as FormData).append('photo', data.photo);
      }
      if (data.code_promo) {
        (payload as FormData).append('code_promo', data.code_promo);
      }
    }
    const response = await api.post('auth/prestataire/apply/', payload);
    return response.data;
  },

  /** Cancel the authenticated client's pending provider application. */
  cancelPartnerApplication: async () => {
    try {
      const response = await api.delete('auth/prestataire/cancel-application/');
      return response.data;
    } catch (err: any) {
      if (err.response && err.response.status === 404) {
        const fallback = await api.delete('auth/prestataire/cancel/');
        return fallback.data;
      }
      throw err;
    }
  },

  /**
   * Get partner dashboard stats and earnings
   */
  getPartnerDashboard: async () => {
    const response = await api.get('auth/prestataire/dashboard/');
    return response.data;
  },

  /**
   * Get partner earnings history
   */
  getPartnerHistory: async (params?: { type_operation?: string }) => {
    const response = await api.get('auth/prestataire/historique/', { params });
    return response.data;
  },

  /**
   * Get partner payout requests
   */
  getPartnerPayouts: async () => {
    const response = await api.get('auth/prestataire/payouts/');
    return response.data;
  },
};

// ============================================================================
// DELIVERY SPACE
// ============================================================================

export const deliveryService = {
  /**
   * Get delivery driver dashboard
   */
  getDeliveryDashboard: async () => {
    const response = await api.get('auth/livreur/dashboard/');
    return response.data;
  },

  /**
   * Get assigned deliveries
   */
  getDeliveries: async (params?: { statut_livraison?: string }) => {
    const response = await api.get('auth/livreur/livraisons/', { params });
    return response.data;
  },

  /**
   * Update delivery status — PATCH endpoint
   * @param id Livraison ID
   * @param data { action: 'livrer' | 'echouer', motif?: string }
   */
  updateDeliveryStatus: async (
    id: number,
    data: { action: 'livrer' | 'echouer'; motif?: string }
  ) => {
    const response = await api.patch(`auth/livreur/livraisons/${id}/statut/`, data);
    return response.data;
  },
};

// ============================================================================
// ADMIN OPERATIONS
// ============================================================================

export const adminService = {
  /**
   * Post FormData to the given endpoint with proper headers (for image uploads).
   */
  postFormData: async (url: string, data: FormData) => {
    const response = await api.post(url, data);
    return response.data;
  },

  // ---- BOUTIQUE ADMIN METHODS ----

  getBoutiquesFinancier: async (): Promise<
    | BoutiqueAdminFinancier[]
    | { results?: BoutiqueAdminFinancier[]; resultats?: BoutiqueAdminFinancier[] }
  > => {
    const response = await api.get('auth/admin/boutiques/financier/');
    return response.data;
  },

  effectuerVersementBoutique: async (
    boutiqueId: number,
    payload: BoutiqueEffectuerVersementPayload
  ): Promise<BoutiqueEffectuerVersementResponse> => {
    const response = await api.post(`auth/admin/boutiques/${boutiqueId}/effectuer-versement/`, payload);
    return response.data;
  },

  validateBoutique: async (
    boutiqueId: number,
    data: BoutiqueValidatePayload
  ): Promise<any> => {
    try {
      const response = await api.post(`auth/admin/boutiques/validate/${boutiqueId}/`, data);
      return response.data;
    } catch (err: any) {
      if (err.response && err.response.status === 404) {
        // Fallback for potentially named endpoint
        const fallback = await api.post(`auth/admin/boutiques/${boutiqueId}/valider/`, data);
        return fallback.data;
      }
      throw err;
    }
  },

  updateBoutiqueCommission: async (
    boutiqueId: number,
    taux_commission: string
  ): Promise<any> => {
    try {
      const response = await api.patch(`auth/admin/boutiques/${boutiqueId}/`, { taux_commission });
      return response.data;
    } catch (err: any) {
      if (err.response?.status === 405 || err.response?.status === 404) {
        const fallback = await api.post(`auth/admin/boutiques/validate/${boutiqueId}/`, { taux_commission });
        return fallback.data;
      }
      throw err;
    }
  },

  getBoutiquesAdmin: async (): Promise<BoutiqueAdminRequest[]> => {
    const response = await api.get('auth/admin/boutiques/');
    const items = response.data?.results || response.data?.resultats || response.data?.boutiques || response.data;
    return Array.isArray(items) ? items : [];
  },

  getBoutiqueDetail: async (boutiqueId: number, params?: { page?: number; page_size?: number }): Promise<BoutiqueFullDetail> => {
    const response = await api.get(`auth/admin/boutiques/${boutiqueId}/`, { params });
    return response.data;
  },

  deleteBoutique: async (boutiqueId: number) => {
    const response = await api.delete(`auth/admin/boutiques/${boutiqueId}/`);
    return response.data;
  },

  /**
   * Patch FormData to the given endpoint (for image uploads in updates).
   */
   patchFormData: async (url: string, data: FormData) => {
    const response = await api.patch(url, data);
    return response.data;
  },
  /**
   * Generic JSON PATCH helper
   */
  patch: async (url: string, data: Record<string, unknown>) => {
    const response = await api.patch(url, data);
    return response.data;
  },
  /**
   * Get paginated list of all users
   */
  getUsers: async (params?: { search?: string; page?: number }) => {
    const cleanParams = { ...params };
    if (cleanParams.search === '') {
      delete cleanParams.search;
    }
    const response = await api.get('auth/admin/users/', { params: cleanParams });
    return response.data;
  },

  /**
   * Toggle user active status
   */
  toggleUserStatus: async (userId: number) => {
    const response = await api.patch(`auth/admin/users/${userId}/toggle-status/`);
    return response.data;
  },

  /**
   * Get all providers
   */
  getProviders: async (params?: { statut?: string; page?: number }) => {
    const response = await api.get('auth/admin/prestataires/', { params });
    return response.data;
  },

  /**
   * Get specific provider dashboard stats (Admin view)
   */
  getProviderDashboard: async (providerId: string) => {
    const response = await api.get('auth/prestataire/dashboard/', {
      params: { prestataire_id: providerId },
    });
    return response.data;
  },

  /**
   * Validate provider application
   */
  validateProvider: async (
    providerId: number,
    data: {
      taux_commission: number;
      reduction_client_pourcentage: number;
    }
  ) => {
    const response = await api.patch(
      `auth/admin/prestataires/validate/${providerId}/`,
      data
    );
    return response.data;
  },

  /**
   * Update provider details
   */
  updateProvider: async (providerId: number, data: any) => {
    const response = await api.patch(
      `auth/admin/prestataires/${providerId}/update/`,
      data
    );
    return response.data;
  },

  /** Permanently delete a provider profile or application. */
  deleteProvider: async (providerId: number) => {
    const response = await api.delete(`auth/admin/prestataires/${providerId}/delete/`);
    return response.data;
  },

  initiateProviderPayout: async (
    providerId: number,
    data: { montant: string; telephone?: string; external_reference: string }
  ) => {
    const response = await api.post(
      `auth/admin/prestataires/${providerId}/payout/`,
      data
    );
    return response.data;
  },

  /**
   * Get all delivery drivers
   */
  getDeliveryDrivers: async () => {
    const response = await api.get('auth/admin/livreurs/');
    return response.data;
  },

  /**
   * Promote user to delivery driver
   */
  promoteToDriver: async (userId: number) => {
    const response = await api.post('auth/admin/livreurs/promote/', {
      user_id: userId,
    });
    return response.data;
  },

  /**
   * Delete delivery driver
   */
  deleteDeliveryDriver: async (id: number) => {
    const response = await api.delete(`auth/admin/livreurs/${id}/delete/`);
    return response.data;
  },

  /**
   * Get all serveuses
   */
  getServeuses: async (params?: { page?: number }) => {
    const response = await api.get('auth/admin/serveuses/', { params });
    return response.data;
  },

  /**
   * Promote user to serveuse
   */
  promoteToServeuse: async (userId: number) => {
    const response = await api.post('auth/admin/serveuses/promote/', {
      user_id: userId,
    });
    return response.data;
  },

  /**
   * Update serveuse status
   */
  updateServeuse: async (id: number, data: { actif: boolean }) => {
    const response = await api.patch(`auth/admin/serveuses/${id}/`, data);
    return response.data;
  },

  /**
   * Delete serveuse
   */
  deleteServeuse: async (id: number) => {
    const response = await api.delete(`auth/admin/serveuses/${id}/delete/`);
    return response.data;
  },

  /**
   * Assign delivery driver to order
   */
  assignDriverToOrder: async (orderId: number, driverId: number) => {
    const response = await api.post(
      `auth/admin/commandes/${orderId}/affecter-livreur/`,
      { livreur_id: driverId }
    );
    return response.data;
  },

  /**
   * Get all payout transactions (Admin)
   */
  getPayouts: async () => {
    const response = await api.get('auth/admin/payouts/');
    return response.data;
  },

  /**
   * Verify payout transaction status (Admin)
   */
  verifyPayout: async (payoutId: number) => {
    const response = await api.post(`auth/admin/payouts/${payoutId}/verifier/`);
    return response.data;
  },

  /**
   * Get global platform statistics (Admin)
   */
  getGlobalStats: async () => {
    const response = await api.get('auth/admin/stats/global/');
    return response.data;
  },

  /**
   * Get profit statistics for admin financial dashboard
   * Endpoint: GET /api/v1/orders/commandes/statistiques-benefices/
   */
  getProfitStats: async (params?: {
    date_debut?: string;
    date_fin?: string;
    statut?: string;
    statut_paiement?: string;
    type_vente?: 'toutes' | 'gros';
  }) => {
    const response = await api.get('orders/commandes/statistiques-benefices/', { params });
    return response.data;
  },

  // ── Diffuseurs de Parfum ───────────────────────────────────────────────────

  /**
   * Get all diffuseurs (Admin serializer with prix_achat + benefice_unitaire)
   * Endpoint: GET /api/shop/diffuseurs/
   */
  getDiffuseurs: async (params?: { search?: string; page?: number; actif?: boolean; type_technologie?: string; limit?: number }) => {
    const response = await api.get('shop/diffuseurs/', { params });
    return response.data;
  },

  /**
   * Create a new diffuseur (Admin only)
   * Endpoint: POST /api/shop/diffuseurs/
   */
  createDiffuseur: async (data: Record<string, unknown>) => {
    const response = await api.post('shop/diffuseurs/', data);
    return response.data;
  },

  /**
   * Update a diffuseur (Admin only)
   * Endpoint: PATCH /api/shop/diffuseurs/:id/
   */
  updateDiffuseur: async (id: number, data: Record<string, unknown>) => {
    const response = await api.patch(`shop/diffuseurs/${id}/`, data);
    return response.data;
  },

  /**
   * Delete a diffuseur (Admin only)
   * Endpoint: DELETE /api/shop/diffuseurs/:id/
   */
  deleteDiffuseur: async (id: number) => {
    const response = await api.delete(`shop/diffuseurs/${id}/`);
    return response.data;
  },

  /**
   * Update delivery driver status (Admin)
   */
  updateDeliveryDriver: async (id: number, data: { statut: string }) => {
    const response = await api.patch(`auth/admin/livreurs/${id}/`, data);
    return response.data;
  },

  /**
   * Get tracking for all deliveries (Admin)
   */
  getDeliveries: async (params?: {
    page?: number;
    page_size?: number;
    statut_livraison?: string;
    livreur_id?: number | string;
  }) => {
    const response = await api.get('auth/admin/livraisons/', { params });
    return response.data;
  },

  /**
   * Get all orders for admin/serveuse management
   */
  getOrdersForAdmin: async (params?: {
    statut?: string;
    statut_livraison?: string;
    statut_paiement?: string;
    search?: string;
    page?: number;
  }) => {
    const response = await api.get('orders/commandes/', { params });
    return response.data;
  },

  /**
   * Get available drivers for order assignment
   */
  getAvailableDrivers: async () => {
    const response = await api.get('auth/admin/livreurs/');
    return response.data;
  },
};

// ============================================================================
// NOTIFICATIONS & REQUESTS
// ============================================================================

export const notificationService = {
  /**
   * Get shop notifications (with optional filters: type_produit, est_lu, search, page)
   */
  getNotifications: async (params?: {
    type_produit?: string;
    est_lu?: boolean | string;
    search?: string;
    page?: number;
  }) => {
    const response = await api.get('shop/notifications/', { params });
    return response.data;
  },

  /**
   * Get details of a specific notification
   */
  getNotificationById: async (id: number) => {
    const response = await api.get(`shop/notifications/${id}/`);
    return response.data;
  },

  /**
   * Mark a notification as read (or unread)
   */
  markAsRead: async (id: number, estLu: boolean = true) => {
    const response = await api.patch(`shop/notifications/${id}/`, { est_lu: estLu });
    return response.data;
  },

  /**
   * Mark all unread notifications as read
   */
  markAllAsRead: async () => {
    const response = await api.patch('shop/notifications/marquer_tous_comme_lus/');
    return response.data;
  },

  /**
   * Get only unread notifications
   */
  getUnreadNotifications: async () => {
    const response = await api.get('shop/notifications/non_lues/');
    return response.data;
  },

  /**
   * Get notification statistics
   */
  getStats: async () => {
    const response = await api.get('shop/notifications/stats/');
    return response.data;
  },

  /**
   * Get pending provider requests
   */
  getProviderRequests: async () => {
    const response = await api.get('utilisateur/prestataire-requests/');
    return response.data;
  },

  /**
   * Get details of a specific provider request (Admin)
   */
  getProviderRequestById: async (id: number) => {
    const response = await api.get(`utilisateur/prestataire-requests/${id}/`);
    return response.data;
  },
};

// ============================================================================
// ORDERS & CART
// ============================================================================

export const orderService = {
  /**
   * Get paginated list of orders with full filter support (100 per page).
   * Admin/Serveuse: all orders. Livreur: assigned only. Client: own only.
   */
  getOrders: async (params?: {
    statut?: string;
    statut_paiement?: string;
    statut_livraison?: string;
    vente_gros?: boolean | 'tous';
    nom?: string;
    search?: string;
    page?: number;
  }) => {
    const response = await api.get('orders/commandes/', { params });
    return response.data;
  },

  /**
   * Get authenticated client's orders from /orders/mes-commandes/
   * Query params: statut, statut_paiement, statut_livraison, search, date_debut, date_fin, page, page_size
   */
  getMyOrders: async (params?: {
    statut?: string;
    statut_paiement?: string;
    statut_livraison?: string;
    search?: string;
    date_debut?: string;
    date_fin?: string;
    page?: number;
    page_size?: number;
    [key: string]: any;
  }) => {
    const response = await api.get('orders/mes-commandes/', { params });
    return response.data;
  },

  /**
   * Get order details by numero_commande (e.g. "CMD-A8F2K4")
   */
  getOrderByNumero: async (numeroCommande: string) => {
    const response = await api.get(`orders/commandes/${numeroCommande}/`);
    return response.data;
  },

  /**
   * Get order details by numeric ID (legacy fallback)
   */
  getOrderById: async (id: number) => {
    const response = await api.get(`orders/commandes/${id}/`);
    return response.data;
  },

  /**
   * Place a new order from the active cart.
   * panier_id is optional if user is already authenticated with an active cart.
   */
  placeOrder: async (data: {
    panier_id?: number | null;
    livraison_nom_complet?: string;
    livraison_telephone?: string;
    livraison_quartier?: string;
    livraison_ville?: string;
    note_client?: string;
    code_promo?: string;
    client_telephone?: string;
  }) => {
    const response = await api.post('orders/commandes/passer/', data);
    return response.data;
  },

  /**
   * Place a direct composition order without touching the user's active cart.
   * Creates an isolated ephemeral cart, validates stock & 45% fill rule, then places the order.
   * POST /api/v1/orders/commandes/passer-composition-directe/
   */
  placeDirectCompositionOrder: async (data: {
    flacon_id: number;
    lignes: Array<{ lot_essence_id?: number; ingredient?: number; quantite_ml: number }>;
    quantite?: number;
    nom?: string;
    enregistre?: boolean;
    couleur?: string;
    livraison_nom_complet?: string;
    livraison_telephone?: string;
    livraison_quartier?: string;
    livraison_ville?: string;
    code_promo?: string;
    note_client?: string;
  }) => {
    const response = await api.post('orders/commandes/passer-composition-directe/', data);
    return response.data;
  },

  /**
   * Update order fields — used by Admin/Serveuse to validate, assign driver, change statuses.
   * PATCH /api/v1/orders/commandes/{numero_commande}/
   */
  updateOrder: async (
    numeroCommande: string,
    data: {
      statut?: string;
      statut_livraison?: string;
      statut_paiement?: string;
      livreur?: number | null;
      date_livraison_estimee?: string | null;
      note_interne?: string;
      frais_livraison?: number;
    }
  ) => {
    const response = await api.patch(`orders/commandes/${numeroCommande}/`, data);
    return response.data;
  },

  /**
   * Livreur: update delivery status via action shortcut.
   * PATCH /api/v1/orders/commandes/{numero_commande}/
   */
  updateDeliveryAction: async (
    numeroCommande: string,
    data: { action: 'livrer' | 'echouer'; motif?: string }
  ) => {
    const response = await api.patch(`orders/commandes/${numeroCommande}/`, data);
    return response.data;
  },

  /**
   * Cancel an order (sets statut to "annul├⌐e")
   */
  cancelOrder: async (numeroCommande: string) => {
    const response = await api.patch(`orders/commandes/${numeroCommande}/`, {
      statut: 'annul├⌐e',
    });
    return response.data;
  },

  /**
   * Assign a delivery driver to an order (Admin shortcut via admin endpoint)
   */
  assignDriver: async (orderId: number, driverId: number) => {
    const response = await api.post(
      `auth/admin/commandes/${orderId}/affecter-livreur/`,
      { livreur_id: driverId }
    );
    return response.data;
  },

  /**
   * Admin/Serveuse: Validate an order and optionally assign delivery
   */
  validateOrder: async (
    numeroCommande: string,
    data: {
      deliveryMethod?: 'delivery' | 'pickup';
      livreur?: number | null;
      date_livraison_estimee?: string;
      notes?: string;
    }
  ) => {
    const response = await api.patch(`orders/commandes/${numeroCommande}/`, {
      statut: 'valid├⌐',
      statut_livraison: data.deliveryMethod === 'pickup' ? 'en_attente_affectation' : 'en_attente_affectation',
      livreur: data.livreur,
      date_livraison_estimee: data.date_livraison_estimee,
      note_interne: data.notes,
    });
    return response.data;
  },

  /**
   * Get all drivers available for assignment
   */
  getAvailableDrivers: async () => {
    const response = await api.get('auth/admin/livreurs/');
    return response.data;
  },

  /**
   * Livreur: Get orders assigned to them
   */
  getAssignedOrders: async (params?: { page?: number }) => {
    const response = await api.get('orders/commandes/', {
      params: { ...params, statut_livraison: 'assign├⌐e' },
    });
    return response.data;
  },

  /**
   * Polling: Get single order status
   */
  pollOrderStatus: async (numeroCommande: string) => {
    const response = await api.get(`orders/commandes/${numeroCommande}/`);
    return response.data;
  },
};

// ============================================================================
// CART MANAGEMENT
// ============================================================================

export const cartService = {
  /**
   * Get current cart
   */
  getCart: async (panierIdOptional?: number) => {
    const params = panierIdOptional ? { panier_id: panierIdOptional } : {};
    const response = await api.get('orders/panier/', { params });
    return response.data;
  },

  /**
   * Add perfume to cart
   */
  addPerfume: async (data: {
    parfum_id: number;
    quantite?: number;
    panier_id?: number;
    vente_gros?: boolean;
  }) => {
    const response = await api.post('orders/panier/ajouter/parfum/', data);
    return response.data;
  },

  /**
   * Add accessory to cart
   */
  addAccessory: async (data: {
    accessoire_id: number;
    quantite?: number;
    panier_id?: number;
  }) => {
    const response = await api.post('orders/panier/ajouter/accessoire/', data);
    return response.data;
  },

  /**
   * Add diffuseur to cart
   */
  addDiffuseur: async (data: {
    diffuseur_id: number;
    quantite?: number;
    panier_id?: number;
  }) => {
    const response = await api.post('orders/panier/ajouter/diffuseur-parfum/', data);
    return response.data;
  },

  /**
   * Add finished essence product to cart
   */
  addFinishedEssence: async (data: {
    produit_fini_essence_id: number;
    quantite?: number;
    panier_id?: number;
    vente_gros?: boolean;
  }) => {
    const response = await api.post(
      'orders/panier/ajouter/produit-fini-essence/',
      data
    );
    return response.data;
  },

  /**
   * Add a bulk essence format to cart.
   */
  addWholesaleEssenceFormat: async (data: {
    format_gros_id: number;
    quantite: number;
    panier_id?: number;
  }) => {
    const response = await api.post('orders/panier/ajouter/format-gros-essence/', data);
    return response.data;
  },

  /**
   * Add custom perfume to cart (requires authentication)
   */
  addCustomPerfume: async (data: {
    parfum_personnalise_id: number;
    quantite?: number;
    panier_id?: number;
    note_client?: string;
  }) => {
    const response = await api.post(
      'orders/panier/ajouter/parfum-personnalise-labo/',
      data
    );
    return response.data;
  },

  /**
   * Add custom essence to cart (requires authentication)
   */
  addCustomEssence: async (data: {
    essence_personnalisee_id: number;
    quantite?: number;
    panier_id?: number;
  }) => {
    const response = await api.post(
      'orders/panier/ajouter/essence-personnalisee/',
      data
    );
    return response.data;
  },

  /**
   * Create custom perfume from flacon + essences and add directly to cart (no lab validation).
   * Works without authentication — for LIA, boutique terminals, and POS.
   */
  addDirectComposition: async (data: {
    panier_id?: number | null;
    quantite?: number;
    nom?: string;
    note_client?: string;
    flacon_id: number;
    lignes: Array<{ ingredient?: number; lot_essence_id?: number; quantite_ml: number }>;
    couleur?: string;
  }) => {
    const response = await api.post(
      'orders/panier/ajouter/composition-directe/',
      data
    );
    return response.data;
  },

  /**
   * Update cart line quantity
   */
  updateCartLine: async (
    typeLigne: 'parfum' | 'accessoire' | 'diffuseur-parfum' | 'produit-fini-essence' | 'parfum-personnalise' | 'essence-personnalisee' | 'format-gros-essence',
    ligneId: number,
    data: { quantite: number; panier_id?: number }
  ) => {
    const response = await api.patch(
      `orders/panier/ligne/${typeLigne}/${ligneId}/`,
      data
    );
    return response.data;
  },

  /**
   * Remove cart line
   */
  removeCartLine: async (
    typeLigne: 'parfum' | 'accessoire' | 'diffuseur-parfum' | 'produit-fini-essence' | 'parfum-personnalise' | 'essence-personnalisee' | 'format-gros-essence',
    ligneId: number,
    panierIdOptional?: number
  ) => {
    const data = panierIdOptional ? { panier_id: panierIdOptional } : {};
    const response = await api.delete(
      `orders/panier/ligne/${typeLigne}/${ligneId}/`,
      { data }
    );
    return response.data;
  },

  /**
   * Apply promo code to cart
   */
  applyPromoCode: async (data: {
    code_promo: string;
    panier_id?: number;
  }) => {
    const response = await api.post('orders/panier/appliquer-promo/', data);
    return response.data;
  },

  /**
   * Remove promo code from cart
   */
  removePromoCode: async (panierIdOptional?: number) => {
    const data = panierIdOptional ? { panier_id: panierIdOptional } : {};
    const response = await api.post('orders/panier/retirer-promo/', data);
    return response.data;
  },
};

export { api };
