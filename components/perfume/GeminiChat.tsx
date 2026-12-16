'use client';

/**
 * @file components/perfume/GeminiChat.tsx
 * @description Redesigned AI Fragrance Sommelier — full chat experience with in-file translations.
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import i18n from 'i18next';
import AppImage from '@/components/ui/AppImage';
import {
  Sparkles,
  ShoppingBag,
  ShoppingCart,
  Plus,
  Package,
  Beaker,
  RefreshCw,
  Droplets,
  AlertTriangle,
  Loader2,
  Save,
} from 'lucide-react';
import { InputBar } from './InputBar';
import ColorPicker from '@/components/ui/ColorPicker';
import { ProductDetailModal } from '@/components/ui/ProductDetailModal';
import { API_ROOT } from '@/services/api';
import { api, labService as apiLabService, shopService } from '@/services/apiService';
import { labService } from '@/services/labService';
import { useCartStore } from '@/store/useCartStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useToastStore } from '@/store/useToastStore';
import { useFavoritesStore } from '@/store/useFavoritesStore';
import { formatPrice, generateId } from '@/lib/utils';
import type { CustomComposition, CompositionEssence, EssenceClient, Accessory, Product } from '@/types';
import { productService } from '@/services/productService';
import axios from 'axios';

// ── In-File Dictionary ─────────────────────────────────────────────────────

const dict = {
  fr: {
    loadingTexts: [
      'Nous analysons vos préférences olfactives...',
      'Recherche des parfums correspondant à votre profil...',
      'Exploration de notre catalogue d\'essences rares...',
      'Sélection des accessoires complémentaires...',
      'Élaboration de votre formule personnalisée...',
      'Affinement de la recommandation par notre IA...',
      'Calcul des prix et des compositions optimales...',
      'Derniers ajustements olfactifs en cours...',
    ],
    formatLabel: 'Quantité',
    budgetLabel: 'Budget',
    added: 'Ajouté ✓',
    add: 'Ajouter',
    aiFormula: 'Formule IA',
    formulaPrice: 'Prix composition',
    errorTitle: 'Erreur du serveur (503)',
    errorBody: 'Désolé, nous recevons actuellement un trop grand nombre de requêtes. Veuillez réessayer dans un instant.',
    retry: 'Réessayer la demande',
    suggestedPerfumes: 'Parfums suggérés',
    previousProducts: 'Produits proposés précédemment',
    recommendedEssences: 'Essences recommandées',
    proposedAccessories: 'Accessoires proposés',
    addComposition: 'Ajouter la composition',
    viewCart: 'Voir le panier',
    addAllToCart: 'Tout ajouter au panier',
    creationIa: 'Création IA',
    toastError: 'Une erreur est survenue avec le Sommelier IA',
    technicalError: 'Désolé, je rencontre une difficulté technique. Veuillez réessayer dans quelques instants.',
    resetSuccess: 'Historique effacé avec succès.',
    resetError: 'Impossible d’effacer tout l’historique de la conversation.',
    abortInfo: 'Demande IA annulée.',
    loadingHistory: 'Chargement de votre historique…',
    emptyTitle: 'Votre Sommelier IA',
    emptyDescription: 'Décrivez votre personnalité, vos envies ou une occasion spéciale. Notre IA experte concevra la formule parfaite pour vous.',
    suggestions: [
      'Un parfum boisé pour une soirée romantique',
      'Quelque chose de frais pour le bureau',
      'Un parfum audacieux pour une sortie nocturne',
    ],
    newChat: 'Nouvelle conversation',
    placeholder: 'Ex: Un parfum boisé pour le printemps...',
    nameModalTitle: 'Nommez votre création',
    nameModalDesc: 'Donnez un nom à votre parfum avant de l\'ajouter au panier.',
    nameModalPlaceholder: 'Ex : Rose de Damas, Nuit d\'Orient…',
    nameModalConfirm: 'Ajouter au panier',
    nameModalCancel: 'Annuler',
    addingToCart: 'Ajout en cours…',
    addCartSuccess: 'Composition ajoutée au panier',
    addCartError: 'Erreur lors de l\'ajout au panier',
    nameRequired: 'Veuillez saisir un nom pour votre création',
    saveComposition: 'Sauvegarder',
    saveCompositionDesc: 'Enregistrez cette création dans vos parfums personnalisés.',
    saveSuccess: 'Composition sauvegardée',
    saveError: 'Erreur lors de la sauvegarde',
    liquidColor: 'Couleur du liquide',
    expertise: 'Base NUMBA',
  },
  en: {
    loadingTexts: [
      'Analyzing your olfactory preferences...',
      'Curating fragrances matching your scent profile...',
      'Exploring our library of rare essences...',
      'Selecting complementary accessories...',
      'Crafting your bespoke scent formula...',
      'Refining recommendation with our AI...',
      'Calculating optimal pricing and blend ratios...',
      'Finalizing your signature scent blend...',
    ],
    formatLabel: 'Size',
    budgetLabel: 'Budget',
    added: 'Added ✓',
    add: 'Add to Cart',
    aiFormula: 'AI Signature Formula',
    formulaPrice: 'Blend Price',
    errorTitle: 'Server Busy (503)',
    errorBody: 'Our AI Sommelier is experiencing high demand right now. Please try again in a moment.',
    retry: 'Retry Request',
    suggestedPerfumes: 'Curated Perfumes',
    previousProducts: 'Previously Suggested Products',
    recommendedEssences: 'Recommended Essences',
    proposedAccessories: 'Suggested Accessories',
    addComposition: 'Add Custom Formula to Cart',
    viewCart: 'View cart',
    addAllToCart: 'Add All Suggestions to Cart',
    creationIa: 'AI Creation',
    toastError: 'An error occurred with the AI Sommelier',
    technicalError: 'We encountered a technical glitch. Please try again shortly.',
    resetSuccess: 'Chat history cleared successfully.',
    resetError: 'Unable to clear the complete chat history.',
    abortInfo: 'AI request canceled.',
    loadingHistory: 'Loading your consultation history…',
    emptyTitle: 'Your AI Fragrance Sommelier',
    emptyDescription: 'Share your mood, personality, or occasion. Our AI will formulate your bespoke signature scent.',
    suggestions: [
      'A warm woody scent for a romantic evening',
      'A crisp fresh fragrance for the workplace',
      'A bold captivating perfume for nightlife',
    ],
    newChat: 'Start Fresh',
    placeholder: 'E.g., A fresh citrus scent for spring...',
    nameModalTitle: 'Name your creation',
    nameModalDesc: 'Give your perfume a name before adding it to your cart.',
    nameModalPlaceholder: 'E.g.: Damascus Rose, Oriental Night…',
    nameModalConfirm: 'Add to cart',
    nameModalCancel: 'Cancel',
    addingToCart: 'Adding…',
    addCartSuccess: 'Composition added to cart',
    addCartError: 'Error adding to cart',
    nameRequired: 'Please enter a name for your creation',
    saveComposition: 'Save',
    saveCompositionDesc: 'Save this creation to your personal perfumes.',
    saveSuccess: 'Composition saved',
    saveError: 'Error saving composition',
    liquidColor: 'Liquid color',
    expertise: 'Base NUMBA',
  },
};

function getLang(): 'fr' | 'en' {
  return i18n.language && i18n.language.startsWith('en') ? 'en' : 'fr';
}

// ── Types ──────────────────────────────────────────────────────────────────

interface AiProduct {
  id: number;
  nom: string;
  slug: string;
  prix_unitaire: string;
  image_principale: string;
}

interface AiEssence {
  id: number;
  lot_essence_id?: number;
  nom: string;
  code_reference?: string;
  prix_par_ml?: string;
  quantite_ml: number;
  prix_total_quantite: string;
}

export interface AiResponse {
  message: string;
  quantite_demandee_ml?: number;
  flacon?: { id?: number; nom?: string; prix_unitaire?: string; contenance_ml?: number; [key: string]: unknown } | number;
  parfums_existants?: AiProduct[];
  essences_pre_faites?: AiEssence[];
  ingredients_sur_mesure?: { id?: number; nom?: string; essenceName?: string; quantityMl?: number; quantite_ml?: number }[];
  accessoires?: Accessory[];
}

type MessageRole = 'user' | 'ai';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  text: string;
  aiData?: AiResponse;
  composition?: CustomComposition;
  metadata?: Record<string, unknown>;
  suggestions?: Product[];
  isError503?: boolean;
  retryPayload?: SendPayload;
  animateText?: boolean;
}

interface SendPayload {
  content: string;
  bottleSize: string | null;
  budget: string | number;
}

// ── Blending color helper ───────────────────────────────────────────────────

function blendHexColors(colors: { hex: string; weight: number }[]): string {
  if (colors.length === 0) return '#C5A059';
  let r = 0, g = 0, b = 0, totalWeight = 0;
  colors.forEach(c => {
    let hex = c.hex.replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(char => char + char).join('');
    const weight = c.weight || 1;
    r += parseInt(hex.substring(0, 2), 16) * weight;
    g += parseInt(hex.substring(2, 4), 16) * weight;
    b += parseInt(hex.substring(4, 6), 16) * weight;
    totalWeight += weight;
  });
  if (totalWeight === 0) return '#C5A059';
  const toHex = (n: number) => Math.round(n / totalWeight).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function getAiBottleId(flacon: AiResponse['flacon']): number | null {
  const rawId = typeof flacon === 'number'
    ? flacon
    : flacon?.id ?? flacon?.flacon_id ?? flacon?.bottle_id;
  const bottleId = Number(rawId);
  return Number.isInteger(bottleId) && bottleId > 0 ? bottleId : null;
}

// ── Sub-components ──────────────────────────────────────────────────────────

// ── NameCreationModal ──────────────────────────────────────────────────────

function NameCreationModal({
  defaultName,
  onConfirm,
  onSave,
  onClose,
  isLoading,
  savedPerfumeId,
}: {
  defaultName: string;
  onConfirm: (name: string, color: string) => void;
  onSave: (name: string, color: string) => void;
  onClose: () => void;
  isLoading: boolean;
  savedPerfumeId: number | null;
}) {
  const t = dict[getLang()];
  const [name, setName] = useState(defaultName);
  const [color, setColor] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 80);
  }, []);

  const handleConfirm = () => {
    if (!name.trim()) { setError(t.nameRequired); return; }
    onConfirm(name.trim(), color);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, scale: 0.93, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.93, y: 16 }}
        transition={{ type: 'spring', stiffness: 340, damping: 28 }}
        className="relative z-10 w-full max-w-sm rounded-2xl border border-white/10 bg-background shadow-2xl p-6 space-y-4"
      >
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-foreground">{t.nameModalTitle}</h3>
          <p className="text-xs text-foreground/50">{t.nameModalDesc}</p>
        </div>

        <div className="space-y-1">
          <input
            ref={inputRef}
            type="text"
            value={name}
            onChange={e => { setName(e.target.value); setError(''); }}
            onKeyDown={e => { if (e.key === 'Enter') handleConfirm(); if (e.key === 'Escape') onClose(); }}
            placeholder={t.nameModalPlaceholder}
            className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-foreground outline-none focus:border-gold/50 placeholder:text-foreground/30 transition-colors"
          />
          {error && <p className="text-[11px] text-red-400">{error}</p>}
        </div>

        <ColorPicker value={color} onChange={setColor} label={t.liquidColor} />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="flex-1 rounded-xl border border-white/10 py-2.5 text-xs font-medium text-foreground/60 hover:bg-white/5 transition-colors disabled:opacity-40"
          >
            {t.nameModalCancel}
          </button>
          {!savedPerfumeId && (
            <button
              type="button"
              onClick={() => {
                if (!name.trim()) { setError(t.nameRequired); return; }
                onSave(name.trim(), color);
              }}
              disabled={isLoading}
              className="flex-1 rounded-xl border border-gold/50 py-2.5 text-xs font-bold text-gold hover:bg-gold/10 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <Save size={13} />
              {t.saveComposition}
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isLoading || !savedPerfumeId}
            className="flex-1 rounded-xl bg-gold py-2.5 text-xs font-bold text-black hover:bg-gold/85 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {isLoading ? <Loader2 size={13} className="animate-spin" /> : <ShoppingCart size={13} />}
            {isLoading ? t.addingToCart : t.nameModalConfirm}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ── LoadingBubble ───────────────────────────────────────────────────────────

function LoadingBubble() {
  const [textIdx, setTextIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  const t = dict[getLang()];

  useEffect(() => {
    const interval = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setTextIdx(i => (i + 1) % t.loadingTexts.length);
        setVisible(true);
      }, 350);
    }, 2200);
    return () => clearInterval(interval);
  }, [t.loadingTexts.length]);

  return (
    <div className="flex items-end gap-3 justify-start">
      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gold/30 to-gold/10 border border-gold/30 flex items-center justify-center flex-shrink-0 shadow-sm p-1.5">
        <img
          src="/logo/Numba gold.svg"
          alt="Numba"
          className="w-full h-full object-contain"
        />
      </div>
      <div className="max-w-xs md:max-w-md bg-white/5 border border-white/10 rounded-3xl rounded-bl-md px-5 py-4 shadow-sm backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            {[0, 1, 2].map(i => (
              <motion.span
                key={i}
                className="w-1.5 h-1.5 rounded-full bg-gold"
                animate={{ opacity: [0.3, 1, 0.3], y: [0, -4, 0] }}
                transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
              />
            ))}
          </div>
          <AnimatePresence mode="wait">
            {visible && (
              <motion.p
                key={textIdx}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
                className="text-xs text-foreground/60 italic"
              >
                {t.loadingTexts[textIdx]}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function getMetadataValue(metadata: Record<string, unknown> | undefined, keys: string[]) {
  if (!metadata) return null;
  for (const key of keys) {
    const value = metadata[key];
    if (value !== null && value !== undefined && value !== '') return value;
  }
  return null;
}

function normalizeNumericValue(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;

    if (trimmed.toLowerCase() === 'non spécifié' || trimmed.toLowerCase() === 'non-specifie') return null;

    const normalized = trimmed
      .replace(/[^\d.,-]/g, '')
      .replace(/\.(?=\d{3}(?:\D|$))/g, '')
      .replace(',', '.');

    const numeric = Number(normalized);
    return Number.isFinite(numeric) ? numeric : null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const numeric = normalizeNumericValue(item);
      if (numeric !== null) return numeric;
    }
    return null;
  }

  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const candidateKeys = ['value', 'amount', 'total', 'prix', 'price', 'quantity', 'quantity_ml', 'quantite_ml', 'budget', 'budget_fcfa', 'montant', 'montant_budget'];
    for (const key of candidateKeys) {
      const numeric = normalizeNumericValue(obj[key]);
      if (numeric !== null) return numeric;
    }
  }

  return null;
}

function normalizeQuantity(metadata: Record<string, unknown> | undefined) {
  const raw = getMetadataValue(metadata, ['quantity', 'quantity_ml', 'quantityMl', 'quantite_ml', 'quantite', 'volume_ml', 'volume', 'bottleSize', 'bottle_size', 'format', 'taille_flacon']);
  const numericValue = normalizeNumericValue(raw);
  if (numericValue === null || numericValue <= 0) return null;
  return `${Math.round(numericValue)} ml`;
}

function normalizeBudget(metadata: Record<string, unknown> | undefined) {
  const raw = getMetadataValue(metadata, ['budget', 'budget_fcfa', 'budget_fcfa_total', 'montant_budget', 'budget_total', 'montant']);
  const numericBudget = normalizeNumericValue(raw);
  if (numericBudget === null || numericBudget <= 0) return null;
  return `${numericBudget.toLocaleString('fr-FR')} FCFA`;
}

function extractPromptMetadata(text: string, metadata?: Record<string, unknown>) {
  const normalizedMetadata = metadata ?? {};
  let cleanedText = text.trim();
  let quantity = normalizeQuantity(normalizedMetadata);
  let budget = normalizeBudget(normalizedMetadata);

  const quantityMatch = cleanedText.match(/(?:^|[\s—-])Format:\s*([0-9]+(?:[.,][0-9]+)?)\s*ml/i);
  if (!quantity && quantityMatch) {
    const numeric = Number(quantityMatch[1].replace(',', '.'));
    if (Number.isFinite(numeric) && numeric > 0) {
      quantity = `${Math.round(numeric)} ml`;
    }
  }

  const budgetMatch = cleanedText.match(/(?:^|[\s—-])Budget:\s*([0-9]+(?:[\s.][0-9]{3})*)\s*(?:FCFA|f cfa)?/i);
  if (!budget && budgetMatch) {
    const numeric = Number(budgetMatch[1].replace(/[\s.]/g, ''));
    if (Number.isFinite(numeric) && numeric > 0) {
      budget = `${numeric.toLocaleString('fr-FR')} FCFA`;
    }
  }

  cleanedText = cleanedText
    .replace(/\s*(?:—|-|:)?\s*Format:\s*[0-9]+(?:[.,][0-9]+)?\s*ml\s*/gi, ' ')
    .replace(/\s*(?:—|-|:)?\s*Budget:\s*[0-9]+(?:[\s.][0-9]{3})*\s*(?:FCFA|f cfa)?\s*/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return { cleanedText, quantity, budget };
}

function collectSuggestionIds(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.flatMap((item) => collectSuggestionIds(item));
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const directId = obj.id ?? obj.product_id ?? obj.parfum_id ?? obj.accessoire_id ?? obj.produit_id ?? obj.productId ?? obj.parfumId ?? obj.accessoryId ?? obj.item_id;
    if (directId) return [String(directId)];
    const nestedKeys = ['products', 'parfums', 'parfums_existants', 'suggestions', 'recommandations', 'recommended_products', 'accessoires', 'diffuseurs', 'items', 'data', 'results', 'suggested_products', 'produits_suggeres'];
    const nested = nestedKeys.flatMap((key) => collectSuggestionIds(obj[key]));
    return nested.filter(Boolean);
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const trimmed = String(value).trim();
    if (!trimmed) return [];
    const match = trimmed.match(/-?\d+/);
    return match ? [match[0]] : [trimmed];
  }
  return [];
}

function extractAiResponseFromMetadata(metadata?: Record<string, unknown>): Partial<AiResponse> | null {
  if (!metadata) return null;

  const preferredKeys = ['response', 'ai_response', 'aiData', 'ai_data', 'result', 'payload', 'data'];
  const explored: unknown[] = [...preferredKeys.map(key => metadata[key]), metadata];
  const seen = new Set<unknown>();

  while (explored.length > 0) {
    const current = explored.pop();
    if (!current || typeof current !== 'object' || seen.has(current)) continue;
    seen.add(current);

    const obj = current as Record<string, unknown>;
    const candidateKeys = ['message', 'quantite_demandee_ml', 'flacon', 'flacon_id', 'parfums_existants', 'essences_pre_faites', 'ingredients_sur_mesure', 'accessoires', 'diffuseurs'];
    const presentKeys = candidateKeys.filter((key) => obj[key] !== undefined && obj[key] !== null);

    if (presentKeys.length > 0) {
      const extracted: Partial<AiResponse> = {} as Partial<AiResponse>;
      for (const key of candidateKeys) {
        if (obj[key] !== undefined && obj[key] !== null) {
          (extracted as Record<string, unknown>)[key] = obj[key];
        }
      }
      const extractedRecord = extracted as Record<string, unknown>;
      const historicalBottleId = obj['flacon_id'];
      if (extractedRecord.flacon === undefined && historicalBottleId !== undefined) {
        const bottleId = Number(historicalBottleId);
        if (Number.isInteger(bottleId) && bottleId > 0) {
          extractedRecord.flacon = bottleId;
        }
      }
      delete extractedRecord.flacon_id;
      return extracted;
    }

    for (const value of Object.values(obj)) {
      if (value && typeof value === 'object') {
        explored.push(value);
      } else if (typeof value === 'string') {
        try {
          const parsed = JSON.parse(value);
          if (parsed && typeof parsed === 'object') explored.push(parsed);
        } catch {
          // Ignore ordinary metadata text.
        }
      }
    }
  }

  return null;
}

interface BottleInfo {
  id: number | string;
  nom?: string;
  prix_unitaire?: string | number;
  contenance_ml?: number;
}

function extractBottlesList(res: unknown): BottleInfo[] {
  if (Array.isArray(res)) return res as BottleInfo[];
  if (res && typeof res === 'object') {
    const obj = res as { results?: unknown; resultats?: unknown };
    if (Array.isArray(obj.results)) return obj.results as BottleInfo[];
    if (Array.isArray(obj.resultats)) return obj.resultats as BottleInfo[];
  }
  return [];
}

function buildCompositionFromAiResponse(
  aiData: AiResponse,
  essences: Array<{ id: string; name: string; pricePerMl: number; backendId?: number; lotEssenceId?: number; itemType?: 'essence' | 'ingredient'; color?: string; inStock?: boolean }>,
  createdBy: string | number | undefined,
  defaultName: string,
  bottles: BottleInfo[] = []
): CustomComposition | undefined {
  let totalPrice = 0;
  let totalMl = 0;
  const compositionEssences: CompositionEssence[] = [];

  if (aiData.essences_pre_faites && aiData.essences_pre_faites.length > 0) {
    aiData.essences_pre_faites.forEach(item => {
      let essence = essences.find(
        e => e.id === String(item.id) ||
          (e.backendId !== undefined && Number(e.backendId) === Number(item.id)) ||
          (e.lotEssenceId && item.lot_essence_id && String(e.lotEssenceId) === String(item.lot_essence_id)) ||
          (item.nom && e.name === item.nom) ||
          (item.nom && String((e as unknown as { nom?: string }).nom || '') === item.nom)
      );

      const itemPricePerMl = Number(item.prix_par_ml || 0);

      if (!essence) {
        essence = {
          id: String(item.id),
          name: item.nom || `Essence #${item.id}`,
          pricePerMl: itemPricePerMl,
          inStock: true,
          backendId: item.id,
          lotEssenceId: item.lot_essence_id,
          itemType: 'essence',
          color: '#C5A059',
        } as any;
      }

      if (!essence) return;

      const quantityMl = Number(item.quantite_ml || 0);
      const unitPricePerMl = itemPricePerMl > 0 ? itemPricePerMl : Number(essence.pricePerMl || 0);
      const explicitLineTotal = Number(item.prix_total_quantite || 0);
      const linePrice = explicitLineTotal > 0 ? explicitLineTotal : unitPricePerMl * quantityMl;

      compositionEssences.push({ essence: essence as any, quantityMl });
      totalPrice += linePrice;
      totalMl += quantityMl;
    });
  } else if (aiData.ingredients_sur_mesure && aiData.ingredients_sur_mesure.length > 0) {
    aiData.ingredients_sur_mesure.forEach(item => {
      const essence = essences.find(e =>
        (item.essenceName && e.name === item.essenceName) ||
        (item.nom && e.name === item.nom) ||
        (item.id !== undefined && (e.id === String(item.id) || e.backendId === item.id))
      ) || (item.id !== undefined && item.nom ? {
        id: String(item.id),
        name: item.nom,
        pricePerMl: Number((item as { prix_par_ml?: number | string }).prix_par_ml || 0),
        backendId: item.id,
        itemType: 'ingredient' as const,
        color: '#C5A059',
        inStock: true,
      } : undefined);
      if (essence) {
        const quantityMl = Number(item.quantityMl ?? item.quantite_ml ?? 0);
        if (quantityMl <= 0) return;
        const unitPrice = Number(essence.pricePerMl || (item as { prix_par_ml?: number | string }).prix_par_ml || 0);
        const explicitTotal = Number((item as { prix_total_quantite?: number | string }).prix_total_quantite || 0);
        compositionEssences.push({ essence: essence as any, quantityMl });
        totalPrice += explicitTotal > 0 ? explicitTotal : unitPrice * quantityMl;
        totalMl += quantityMl;
      }
    });
  }

  const bottleObj = typeof aiData.flacon === 'object' && aiData.flacon !== null ? aiData.flacon : undefined;
  const bottleId = getAiBottleId(aiData.flacon);
  const matchedBottle = bottleId ? bottles.find(b => Number(b.id) === bottleId) : undefined;
  const bottlePrice = Number(bottleObj?.prix_unitaire ?? matchedBottle?.prix_unitaire ?? 0);
  if (bottlePrice > 0) totalPrice += bottlePrice;

  const bottleName = bottleObj?.nom || matchedBottle?.nom;

  const composition = compositionEssences.length > 0 ? {
    id: generateId(),
    name: bottleName
      ? `${defaultName} (${bottleName})`
      : defaultName,
    essences: compositionEssences,
    totalMl,
    totalPrice: Math.round(totalPrice),
    createdBy: String(createdBy || 'guest'),
    createdAt: new Date().toISOString(),
    isAiGenerated: true,
  } as CustomComposition : undefined;

  const bottleCapacity = bottleObj?.contenance_ml ?? matchedBottle?.contenance_ml ?? aiData.quantite_demandee_ml;
  if (bottleCapacity && composition) {
    (composition as (CustomComposition & { bottleSizeMl?: number })).bottleSizeMl = bottleCapacity;
  }

  return composition;
}

function resolveSuggestionIds(metadata: Record<string, unknown> | undefined) {
  if (!metadata) return [] as string[];

  const values = [
    getMetadataValue(metadata, ['parfums_existants_recommandes', 'parfums_existants', 'suggested_products', 'suggestions', 'recommandations', 'recommended_products', 'products', 'produits_suggeres']),
    getMetadataValue(metadata, ['accessoires', 'accessory_ids', 'accessory_ids_recommandes']),
    getMetadataValue(metadata, ['diffuseurs', 'diffuser_ids']),
  ];

  const ids = values.flatMap((value) => collectSuggestionIds(value));
  return Array.from(new Set(ids.filter(Boolean)));
}

function UserBubble({ text, metadata }: { text: string; metadata?: Record<string, unknown> }) {
  const t = dict[getLang()];
  const { cleanedText, quantity, budget } = extractPromptMetadata(text, metadata);

  const chips = [
    quantity ? `${t.formatLabel} ${quantity}` : null,
    budget ? `${t.budgetLabel} ${budget}` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="flex justify-end">
      <div className="flex flex-col items-end gap-2 max-w-xs md:max-w-md">
        <div className="bg-gold text-black font-medium rounded-3xl rounded-br-md px-5 py-3.5 shadow-lg shadow-gold/20 text-sm leading-relaxed">
          {cleanedText || text}
        </div>
        {chips.length > 0 && (
          <div className="flex flex-wrap justify-end gap-2">
            {chips.map((chip) => (
              <div key={chip} className="rounded-full border border-gold/20 bg-gold/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-gold">
                {chip}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ProductCard({
  image, name, price, onAdd, onClick,
}: {
  image?: string; name: string; price: string | number; onAdd: () => Promise<boolean>; onClick?: () => void;
}) {
  const [added, setAdded] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const router = useRouter();
  const t = dict[getLang()];
  const handleAdd = async (event?: React.MouseEvent<HTMLButtonElement>) => {
    event?.stopPropagation();
    if (added) {
      router.push('/cart');
      return;
    }

    setIsAdding(true);
    try {
      setAdded(await onAdd());
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div
      className="flex-shrink-0 w-44 h-full min-h-[280px] bg-white/5 border border-white/10 rounded-2xl overflow-hidden hover:border-gold/30 transition-all group flex flex-col self-stretch cursor-pointer"
      onClick={onClick}
      onKeyDown={(event) => {
        if ((event.key === 'Enter' || event.key === ' ') && onClick) {
          event.preventDefault();
          onClick();
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`Open product details for ${name}`}
    >
      <div className="relative w-full h-36 bg-black/20 overflow-hidden flex-shrink-0">
        {image ? (
          <AppImage
            src={image.startsWith('http') ? image : `${API_ROOT}${image}`}
            alt={name}
            className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
            fill
          />
        ) : (
          <div className="flex items-center justify-center w-full h-full text-foreground/20">
            <Package size={32} />
          </div>
        )}
      </div>
      <div className="p-3 flex-1 flex flex-col">
        <p className="text-xs font-bold text-foreground/80 line-clamp-2 leading-tight mb-2">{name}</p>
        <p className="text-xs text-gold font-semibold mt-auto">{typeof price === 'number' ? formatPrice(price) : formatPrice(Number(price))}</p>
      </div>
      <button
        type="button"
        onClick={event => { void handleAdd(event); }}
        disabled={isAdding}
        className={`mt-auto w-full py-2.5 text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all border-t border-white/5 disabled:opacity-60 ${
          added ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/5 hover:bg-gold hover:text-black text-foreground/60'
        }`}
      >
        {isAdding ? <Loader2 size={12} className="animate-spin" /> : added ? <><ShoppingBag size={11} /><span>{t.viewCart}</span></> : <><Plus size={11} /><span>{t.add}</span></>}
      </button>
    </div>
  );
}

function MiniBottleVisual({ composition }: { composition: CustomComposition }) {
  const bottleSizeMl = Number((composition as CustomComposition & { bottleSizeMl?: number }).bottleSizeMl) || composition.totalMl || 100;
  const percentage = 100;
  const colors = composition.essences.map(e => ({ hex: e.essence.color || '#C5A059', weight: e.quantityMl || 10 }));
  const blendedColor = blendHexColors(colors);

  return (
    <div className="relative flex flex-col items-center justify-center p-4 bg-charcoal/40 rounded-2xl border border-white/5 w-44 flex-shrink-0">
      <div className="absolute inset-0 rounded-2xl opacity-10 blur-xl transition-colors duration-1000" style={{ backgroundColor: blendedColor }} />
      <div className="relative z-10 w-24 h-36 border-2 border-white/20 rounded-b-2xl rounded-t-lg bg-deep-black overflow-hidden flex flex-col justify-end">
        <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-8 h-6 border-2 border-white/20 rounded-t-sm bg-deep-black" />
        <motion.div
          className="w-full relative"
          initial={{ height: 5 }}
          animate={{ height: `${percentage}%` }}
          transition={{ type: 'spring', bounce: 0.1, duration: 1 }}
          style={{ backgroundColor: blendedColor }}
        >
          <div className="absolute top-0 inset-x-0 h-2 bg-white/20 mix-blend-overlay" />
          {percentage > 0 && (
            <div className="absolute inset-0 flex items-center justify-center opacity-20">
              <Droplets size={24} className="text-foreground mix-blend-overlay" />
            </div>
          )}
        </motion.div>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-foreground mix-blend-difference pointer-events-none">
          <span className="font-display text-lg font-bold">{bottleSizeMl}ml</span>
        </div>
      </div>
      <p className="text-[10px] text-foreground/50 mt-3 uppercase tracking-wider truncate max-w-full font-bold">
        {composition.name}
      </p>
    </div>
  );
}

function TypingBubble({ text, onComplete }: { text: string; onComplete?: () => void }) {
  const [displayedText, setDisplayedText] = useState('');

  useEffect(() => {
    setDisplayedText('');

    if (!text) {
      onComplete?.();
      return;
    }

    let index = 0;
    const interval = setInterval(() => {
      index += 1;
      setDisplayedText(text.slice(0, index));

      if (index >= text.length) {
        clearInterval(interval);
        onComplete?.();
      }
    }, 15);

    return () => clearInterval(interval);
  }, [text, onComplete]);

  return (
    <div className="inline-block max-w-xs md:max-w-lg bg-white/5 border border-white/10 rounded-3xl rounded-tl-md px-5 py-4 shadow-sm backdrop-blur-md">
      <p className="text-sm text-foreground/85 leading-relaxed italic">&ldquo;{displayedText}&rdquo;</p>
    </div>
  );
}

function AiBubble({
  messageObj, onAddAllToCart, onRetry,
}: {
  messageObj: ChatMessage;
  onAddAllToCart: (aiData: AiResponse, composition?: CustomComposition) => void;
  onRetry: (payload: SendPayload) => void;
}) {
  const [isTypingComplete, setIsTypingComplete] = useState(!messageObj.animateText);
  const { addProduct, addCustomPerfume } = useCartStore();
  const { addFavorite } = useFavoritesStore();
  const { addToast } = useToastStore();
  const t = dict[getLang()];
  const { text, aiData, composition, suggestions, isError503, retryPayload, animateText } = messageObj;

  const [showNameModal, setShowNameModal] = useState(false);
  const [isAddingComposition, setIsAddingComposition] = useState(false);
  const [compositionAddedToCart, setCompositionAddedToCart] = useState(false);
  const [savedPerfumeId, setSavedPerfumeId] = useState<number | null>(null);
  const [modalProductId, setModalProductId] = useState<string | null>(null);
  const [modalProductType, setModalProductType] = useState<'perfume' | 'accessory' | 'diffuseur'>('perfume');
  const router = useRouter();

  useEffect(() => {
    if (!animateText) {
      setIsTypingComplete(true);
    }
  }, [animateText]);

  const hasProducts = (aiData?.parfums_existants?.length ?? 0) > 0;
  const hasEssences = (aiData?.essences_pre_faites?.length ?? 0) > 0;
  const hasAccessories = (aiData?.accessoires?.length ?? 0) > 0;
  const hasComposition = composition && composition.essences.length > 0;
  const hasAnyItems = hasProducts || hasEssences || hasComposition || hasAccessories;
  const shouldShowContent = !isError503 && (isTypingComplete || !animateText);

  const buildProductFromAiProduct = useCallback((p: AiProduct): Product => ({
    id: String(p.id),
    slug: p.slug,
    name: p.nom,
    description: '',
    price: Number(p.prix_unitaire),
    category: 'perfume-brand',
    images: p.image_principale ? [p.image_principale] : [],
    inStock: true,
    createdAt: new Date().toISOString(),
  }), []);

  const buildProductFromAccessory = useCallback((a: Accessory): Product => {
    const rawAcc = a as unknown as Record<string, unknown>;
    return {
      ...a,
      id: String(a.id),
      slug: String(rawAcc.slug || a.id),
      name: a.name || String(rawAcc.nom || ''),
      price: Number(a.price || rawAcc.prix_unitaire || 0),
      category: 'accessory',
      images: a.images || (rawAcc.image_principale ? [String(rawAcc.image_principale)] : []),
    };
  }, []);

  const openProductDetail = useCallback((product: Product) => {
    const isDiffuseur = Boolean(
      product.type_technologie ||
      product.capacite_reservoir_ml !== undefined ||
      product.est_connecte !== undefined ||
      product.a_jeux_de_lumiere !== undefined ||
      (product.name || '').toLowerCase().includes('diffuseur') ||
      (product.description || '').toLowerCase().includes('diffuseur')
    );

    setModalProductType(isDiffuseur ? 'diffuseur' : product.category === 'accessory' ? 'accessory' : 'perfume');
    setModalProductId(String(product.slug || product.id));
  }, []);

  const closeProductDetail = useCallback(() => {
    setModalProductId(null);
  }, []);

  const handleAddProduct = async (p: AiProduct) => {
    await addProduct(buildProductFromAiProduct(p));
    return !useCartStore.getState().error;
  };

  const handleAddAccessory = async (a: Accessory) => {
    await addProduct(buildProductFromAccessory(a));
    return !useCartStore.getState().error;
  };

  const handleTypingComplete = useCallback(() => {
    setIsTypingComplete(true);
  }, []);

  const buildCompositionLines = useCallback(() => composition?.essences
    .map(({ essence, quantityMl }) => {
      const lotId = essence.lotEssenceId;
      const backendId = essence.backendId;
      if (!lotId && !backendId) return null;
      if (essence.itemType === 'ingredient') {
        return { ingredient: backendId ?? Number(essence.id), quantite_ml: quantityMl };
      }
      return { lot_essence_id: lotId || backendId || Number(essence.id), quantite_ml: quantityMl };
    })
    .filter((line): line is NonNullable<typeof line> => line !== null) ?? [], [composition]);

  const handleConfirmCompositionName = useCallback(async () => {
    if (!savedPerfumeId) {
      addToast(t.addCartError, 'error');
      return;
    }
    setIsAddingComposition(true);
    try {
      await addCustomPerfume(savedPerfumeId, 1, undefined, { silent: true });
      const cartError = useCartStore.getState().error;
      if (cartError) throw new Error(cartError);

      setCompositionAddedToCart(true);
      setShowNameModal(false);
      addToast(t.addCartSuccess, 'success');
    } catch {
      addToast(t.addCartError, 'error');
    } finally {
      setIsAddingComposition(false);
    }
  }, [savedPerfumeId, addCustomPerfume, addToast, t]);

  const handleSaveComposition = useCallback(async (name: string, color: string) => {
    const bottleId = getAiBottleId(aiData?.flacon);
    if (!composition || !bottleId) {
      addToast(t.saveError, 'error');
      return;
    }
    setIsAddingComposition(true);
    try {
      const lignes = buildCompositionLines().map(line =>
        'ingredient' in line
          ? line
          : { essence: line.lot_essence_id, quantite_ml: line.quantite_ml }
      );
      if (lignes.length === 0) {
        addToast(t.saveError, 'error');
        return;
      }

      const response = await apiLabService.createCustomPerfume({
        nom: name,
        flacon: bottleId,
        lignes,
        couleur: color || undefined,
      });
      setSavedPerfumeId(Number(response.id));
      await addFavorite({
        id: `composition-${response.id}`,
        name,
        description: t.saveCompositionDesc,
        price: composition.totalPrice,
        originalPrice: composition.totalPrice,
        category: 'numba-creation',
        images: ['/parfume1.png'],
        brand: 'Numba Atelier',
        inStock: true,
        slug: `composition-${response.id}`,
        createdAt: new Date().toISOString(),
        isCustomComposition: true,
        volume: `${composition.totalMl}ml`,
        image_principale: '/parfume1.png',
      });
      addToast(t.saveSuccess, 'success');
    } catch {
      addToast(t.saveError, 'error');
    } finally {
      setIsAddingComposition(false);
    }
  }, [composition, aiData, buildCompositionLines, addFavorite, addToast, t]);

  return (
    <>
      <div className="flex items-start gap-3 justify-start">
      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gold/30 to-gold/10 border border-gold/30 flex items-center justify-center flex-shrink-0 shadow-sm mt-1 p-1.5">
        <img
          src="/logo/Numba gold.svg"
          alt="Numba"
          className="w-full h-full object-contain"
        />
      </div>
      <div className="flex-1 min-w-0 space-y-4">
        {isError503 ? (
          <div className="bg-red-500/10 border border-red-500/35 rounded-3xl p-5 max-w-md space-y-4">
            <div className="flex items-center gap-2 text-red-400">
              <AlertTriangle size={18} />
              <p className="text-sm font-bold">{t.errorTitle}</p>
            </div>
            <p className="text-xs text-foreground/80 leading-relaxed">
              {t.errorBody}
            </p>
            {retryPayload && (
              <button
                onClick={() => onRetry(retryPayload)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-500/30 text-xs font-bold transition-all"
              >
                <RefreshCw size={12} />
                {t.retry}
              </button>
            )}
          </div>
        ) : animateText ? (
          <TypingBubble key={`${messageObj.id}-${text}`} text={text} onComplete={handleTypingComplete} />
        ) : (
          <div className="max-w-xs md:max-w-lg bg-white/5 border border-white/10 rounded-3xl rounded-tl-md px-5 py-4 shadow-sm backdrop-blur-md">
            <p className="text-sm text-foreground/85 leading-relaxed">{text}</p>
          </div>
        )}

        {!isError503 && shouldShowContent && hasComposition && (
          <div className="flex flex-col sm:flex-row gap-4 max-w-lg">
            <MiniBottleVisual composition={composition!} />
            <div className="flex-1 bg-white/5 border border-gold/15 rounded-2xl p-4 flex flex-col justify-between">
              <div>
                {(() => {
                  const bottleSizeMl = Number((composition as CustomComposition & { bottleSizeMl?: number }).bottleSizeMl) || composition!.totalMl || 100;
                  const expertiseMl = Math.max(0, bottleSizeMl - composition!.totalMl);
                  return (
                    <>
                <div className="flex items-center gap-2 mb-3">
                  <Beaker size={14} className="text-gold" />
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gold">
                    {t.aiFormula} ({bottleSizeMl}ml)
                  </p>
                </div>
                <div className="space-y-2">
                  {composition!.essences.map(item => (
                    <div key={item.essence.id} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.essence.color || '#C5A059' }} />
                        <span className="text-foreground/70">{item.essence.name}</span>
                      </div>
                      <span className="font-bold font-mono text-foreground/50">{item.quantityMl}ml</span>
                    </div>
                  ))}
                  {expertiseMl > 0 && (
                    <div className="flex items-center justify-between text-xs border-t border-white/5 pt-2">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full flex-shrink-0 bg-gold/50" />
                        <span className="text-foreground/70">{t.expertise}</span>
                      </div>
                      <span className="font-bold font-mono text-foreground/50">{expertiseMl}ml</span>
                    </div>
                  )}
                </div>
                    </>
                  );
                })()}
              </div>
              <div className="mt-3 pt-3 border-t border-white/10 flex justify-between items-center">
                <span className="text-[10px] text-foreground/40 uppercase font-semibold">{t.formulaPrice}</span>
                <span className="text-sm font-bold text-gold">{formatPrice(composition!.totalPrice)}</span>
              </div>
            </div>
          </div>
        )}

        {!isError503 && shouldShowContent && hasProducts && (
          <div>
            <p className="text-[10px] text-foreground/40 uppercase tracking-widest font-bold mb-2 ml-1">{t.suggestedPerfumes}</p>
            <div className="flex gap-3 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              {aiData!.parfums_existants!.map(p => (
                <ProductCard
                  key={p.id}
                  image={p.image_principale}
                  name={p.nom}
                  price={p.prix_unitaire}
                  onAdd={() => handleAddProduct(p)}
                  onClick={() => openProductDetail(buildProductFromAiProduct(p))}
                />
              ))}
            </div>
          </div>
        )}

        {!isError503 && suggestions && suggestions.length > 0 && (
          <div>
            <p className="text-[10px] text-foreground/40 uppercase tracking-widest font-bold mb-2 ml-1">{t.previousProducts}</p>
            <div className="flex gap-3 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              {suggestions.map((product) => (
                <ProductCard
                  key={product.id}
                  image={product.images?.[0]}
                  name={product.name}
                  price={product.price}
                  onAdd={async () => {
                    await addProduct(product);
                    return !useCartStore.getState().error;
                  }}
                  onClick={() => openProductDetail(product)}
                />
              ))}
            </div>
          </div>
        )}

        {!isError503 && shouldShowContent && hasAccessories && (
          <div>
            <p className="text-[10px] text-foreground/40 uppercase tracking-widest font-bold mb-2 ml-1">{t.proposedAccessories}</p>
            <div className="flex gap-3 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              {aiData!.accessoires!.map(a => {
                const accessoryLike = a as unknown as { image_principale?: string; nom?: string; prix_unitaire?: number | string };
                const image = a.images?.[0] || accessoryLike.image_principale;
                const name = a.name || String(accessoryLike.nom || '');
                const price = a.price || Number(accessoryLike.prix_unitaire || 0);
                return <ProductCard
                  key={a.id}
                  image={image}
                  name={name}
                  price={price}
                  onAdd={() => handleAddAccessory(a)}
                  onClick={() => openProductDetail(buildProductFromAccessory(a))}
                />;
              })}
            </div>
          </div>
        )}

        {!isError503 && shouldShowContent && hasAnyItems && (
          <div className="flex flex-wrap gap-2">
            {hasComposition && (
              <button
                onClick={() => {
                  if (compositionAddedToCart) {
                    router.push('/cart');
                    return;
                  }
                  setShowNameModal(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gold text-black font-bold text-xs uppercase tracking-wider hover:bg-gold/80 transition-all active:scale-95 shadow-lg shadow-gold/20"
              >
                {compositionAddedToCart ? <ShoppingBag size={13} /> : <ShoppingCart size={13} />}
                {compositionAddedToCart ? t.viewCart : t.addComposition}
              </button>
            )}
            {(hasProducts || hasAccessories) && (
              <button
                onClick={() => {
                  if (hasComposition) {
                    aiData!.parfums_existants?.forEach(handleAddProduct);
                    aiData!.accessoires?.forEach(handleAddAccessory);
                    setShowNameModal(true);
                  } else {
                    onAddAllToCart(aiData!, composition);
                  }
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:border-gold/30 hover:text-gold text-foreground/60 font-bold text-xs uppercase tracking-wider transition-all active:scale-95"
              >
                <ShoppingBag size={13} />
                {t.addAllToCart}
              </button>
            )}
          </div>
        )}
      </div>
    </div>

    <AnimatePresence>
      {showNameModal && (
        <NameCreationModal
          defaultName={composition?.name ?? (getLang() === 'en' ? 'My AI Creation' : 'Ma Création IA')}
          onConfirm={handleConfirmCompositionName}
          onSave={handleSaveComposition}
          onClose={() => setShowNameModal(false)}
          isLoading={isAddingComposition}
          savedPerfumeId={savedPerfumeId}
        />
      )}
    </AnimatePresence>

    {modalProductId && (
      <ProductDetailModal
        productId={modalProductId}
        productType={modalProductType}
        onClose={closeProductDetail}
      />
    )}
    </>
  );
}

function buildPrompt({ content, bottleSize, budget }: SendPayload): string {
  const parts: string[] = [content.trim()];
  const normalizedBottleSize = (() => {
    if (bottleSize === null || bottleSize === undefined || bottleSize === '') return null;
    const raw = String(bottleSize).trim();
    if (!raw) return null;
    const normalized = raw.replace(/\s*ml\s*$/i, '').trim();
    return Number.isFinite(Number(normalized)) ? `${normalized}ml` : raw;
  })();

  if (normalizedBottleSize) parts.push(`Format: ${normalizedBottleSize}`);

  const parsedBudget = (() => {
    if (budget === '' || budget === null || budget === undefined) return null;
    const raw = String(budget).trim();
    if (!raw) return null;
    const numericBudget = Number(raw.replace(/[^\d.-]/g, ''));
    return Number.isFinite(numericBudget) ? numericBudget : null;
  })();

  if (parsedBudget !== null) {
    parts.push(`Budget: ${parsedBudget.toLocaleString('fr-FR')} FCFA`);
  }

  return parts.join(' — ');
}

// ── Main Component ──────────────────────────────────────────────────────────

export interface GeminiChatProps {
  onChatStarted?: (started: boolean) => void;
}

export function GeminiChat({ onChatStarted }: GeminiChatProps) {
  const [mounted, setMounted] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [isHistoryClearing, setIsHistoryClearing] = useState(false);
  const [essences, setEssences] = useState<EssenceClient[]>([]);
  const [bottles, setBottles] = useState<BottleInfo[]>([]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const { addProduct, addComposition } = useCartStore();
  const { user } = useAuthStore();
  const { addToast } = useToastStore();
  const t = dict[getLang()];

  const resolveSuggestionsFromMetadata = useCallback(async (metadata?: Record<string, unknown>) => {
    if (!metadata) return [] as Product[];

    const ids = resolveSuggestionIds(metadata);
    if (ids.length === 0) return [] as Product[];

    const resolved = await Promise.all(
      ids.map(async (id) => {
        try {
          const product = await productService.getProductById(id);
          return product ? product : null;
        } catch {
          return null;
        }
      })
    );

    return resolved.filter((product): product is Product => Boolean(product));
  }, []);

  const bottomRef = useRef<HTMLDivElement>(null);
  const chatAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    labService.getEssences().then(setEssences).catch(err => console.error('Failed to load essences:', err));
    shopService.getBottles().then(res => setBottles(extractBottlesList(res))).catch(err => console.error('Failed to load bottles:', err));
  }, []);

  useEffect(() => {
    async function fetchHistory() {
      setIsHistoryLoading(true);
      try {
        const conv = await apiLabService.getIAConversations();
        if (conv && conv.messages && conv.messages.length > 0) {
          const [allEssences, bottlesRes] = await Promise.all([
            labService.getEssences(),
            shopService.getBottles().catch(() => []),
          ]);
          const allBottles = extractBottlesList(bottlesRes);
          const historyMsgs: ChatMessage[] = await Promise.all(
            conv.messages.map(async (m) => {
              const displayText = typeof m.content === 'string' ? m.content : '';
              const baseMessage: ChatMessage = {
                id: String(m.id),
                role: m.role === 'assistant' ? 'ai' : 'user',
                text: displayText,
                metadata: m.metadata,
                animateText: false,
              };

              if (m.role === 'assistant') {
                const suggestions = await resolveSuggestionsFromMetadata(m.metadata);
                const aiDataFromMetadata = extractAiResponseFromMetadata(m.metadata);
                const aiData = aiDataFromMetadata as AiResponse | null;
                const composition = aiData ? buildCompositionFromAiResponse(aiData, allEssences, user?.id, t.creationIa, allBottles) : undefined;

                return {
                  ...baseMessage,
                  aiData: aiData ?? undefined,
                  composition: composition ?? undefined,
                  suggestions: suggestions.length > 0 ? suggestions : undefined,
                };
              }

              return baseMessage;
            })
          );
          setMessages(historyMsgs);
          onChatStarted?.(true);
        } else {
          setMessages([]);
          onChatStarted?.(false);
        }
      } catch (err) {
        console.warn('Failed to load AI conversation history:', err);
        setMessages([]);
        onChatStarted?.(false);
      } finally {
        setIsHistoryLoading(false);
      }
    }
    fetchHistory();
  }, [onChatStarted, resolveSuggestionsFromMetadata]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    return () => { abortControllerRef.current?.abort(); };
  }, []);

  const handleResetConversation = useCallback(async () => {
    setIsHistoryClearing(true);
    const results = await Promise.allSettled([
      apiLabService.clearIAConversations(),
      apiLabService.resetIAChatSummary(),
    ]);
    const [conversationResult, summaryResult] = results;

    if (conversationResult.status === 'fulfilled') {
      setMessages([]);
      onChatStarted?.(false);
    }

    if (conversationResult.status === 'fulfilled' && summaryResult.status === 'fulfilled') {
      addToast(t.resetSuccess, 'success');
    } else {
      console.warn('Failed to clear complete AI chat history.');
      addToast(t.resetError, 'error');
    }
    setIsHistoryClearing(false);
  }, [addToast, onChatStarted, t.resetError, t.resetSuccess]);

  const handleAbort = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsLoading(false);
      addToast(t.abortInfo, 'info');
    }
  }, [addToast, t.abortInfo]);

  const handleSend = useCallback(async (data: SendPayload) => {
    if (!data.content.trim() || isLoading) return;

    abortControllerRef.current = new AbortController();

    const userMsg: ChatMessage = {
      id: generateId(),
      role: 'user',
      text: data.content.trim(),
      metadata: { bottleSize: data.bottleSize, budget: data.budget },
    };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);
    onChatStarted?.(true);

    try {
      const fullPrompt = buildPrompt(data);

      const apiResponse = await api.post(
        'lab/ia-recommandation/',
        { prompt: fullPrompt },
        { signal: abortControllerRef.current.signal, timeout: 60000 }
      );

      const response: AiResponse = apiResponse.data;

      const composition = buildCompositionFromAiResponse(response, essences, user?.id, t.creationIa, bottles);
      setMessages(prev => [...prev, { id: generateId(), role: 'ai', text: response.message, aiData: response, composition, animateText: true }]);
    } catch (error: unknown) {
      const axiosError = error as { name?: string; response?: { status?: number } };
      if (axiosError.name === 'CanceledError' || axiosError.name === 'AbortError' || axios.isCancel(error)) return;

      if (axiosError.response?.status === 503) {
        setMessages(prev => [...prev, { id: generateId(), role: 'ai', text: '', isError503: true, retryPayload: data }]);
      } else {
        addToast(t.toastError, 'error');
        setMessages(prev => [...prev, {
          id: generateId(), role: 'ai',
          text: t.technicalError,
        }]);
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  }, [isLoading, essences, user, addToast, onChatStarted, t]);

  const handleAddAll = useCallback((aiData: AiResponse, composition?: CustomComposition) => {
    if (composition) { addComposition(composition); }

    aiData.parfums_existants?.forEach(p => {
      addProduct({
        id: String(p.id), name: p.nom, description: '', price: Number(p.prix_unitaire),
        category: 'perfume-brand', images: p.image_principale ? [p.image_principale] : [],
        inStock: true, createdAt: new Date().toISOString(), slug: p.slug,
      });
    });

    aiData.accessoires?.forEach(a => {
      const accessoryLike = a as unknown as { image_principale?: string; nom?: string; prix_unitaire?: number | string };
      addProduct({
        ...a, id: String(a.id), name: a.name || String(accessoryLike.nom || ''),
        price: Number(a.price || Number(accessoryLike.prix_unitaire || 0)), category: 'accessory',
        images: a.images || (accessoryLike.image_principale ? [String(accessoryLike.image_principale)] : []),
      });
    });
  }, [addProduct, addComposition]);

  if (!mounted) return null;

  const isEmpty = messages.length === 0;
  const showEmptyState = !isHistoryLoading && isEmpty;

  return (
    <div className="w-full max-w-3xl mx-auto flex flex-col h-full">
      <div
        ref={chatAreaRef}
        className="flex-1 overflow-y-auto pr-1 space-y-6 scroll-smooth"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', overscrollBehaviorY: 'contain' }}
      >
        <style dangerouslySetInnerHTML={{ __html: `div::-webkit-scrollbar { display: none !important; }` }} />

        <AnimatePresence>
          {isHistoryLoading && (
            <motion.div
              key="history-loading"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
              className="flex flex-col items-center justify-center h-full text-center py-12 gap-4"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-gold/20 bg-gold/10 text-gold shadow-sm shadow-gold/10">
                <Loader2 size={24} className="animate-spin" />
              </div>
              <p className="text-sm text-foreground/60">{t.loadingHistory}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showEmptyState && (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20, transition: { duration: 0.2 } }}
              className="flex flex-col items-center justify-center h-full text-center py-12 gap-6"
            >
              <div className="w-20 h-20 rounded-3xl bg-gold/10 border border-gold/20 flex items-center justify-center shadow-sm shadow-gold/10 p-4">
                <img
                  src="/logo/Numba gold.svg"
                  alt="Numba"
                  className="w-full h-full object-contain "
                />
              </div>
              <div>
                <h1 className="font-display text-3xl md:text-5xl font-bold text-foreground mb-3">
                  {t.emptyTitle.split('IA')[0]}<span className="text-gradient-gold">IA</span>
                </h1>
                <p className="text-sm text-foreground/70 max-w-md mx-auto font-light leading-relaxed">
                  {t.emptyDescription}
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2 max-w-md">
                {t.suggestions.map(s => (
                  <button
                    key={s}
                    onClick={() => handleSend({ content: s, bottleSize: null, budget: '' })}
                    className="text-xs px-4 py-2 rounded-full bg-white/5 border border-white/10 text-foreground/60 hover:text-gold hover:border-gold/30 hover:bg-gold/5 transition-all"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {messages.map((msg, index) => (
            <motion.div key={`${msg.role}-${msg.id}-${index}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
              {msg.role === 'user' ? (
                <UserBubble text={msg.text} metadata={msg.metadata} />
              ) : (
                <AiBubble messageObj={msg} onAddAllToCart={handleAddAll} onRetry={handleSend} />
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        <AnimatePresence>
          {isLoading && (
            <motion.div key="loading" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <LoadingBubble />
            </motion.div>
          )}
        </AnimatePresence>

        <div ref={bottomRef} />
      </div>

      {!isEmpty && (
        <div className="flex items-center gap-3 py-3">
          <div className="flex-1 h-px bg-white/5" />
          <button
            onClick={handleResetConversation}
            disabled={isHistoryClearing}
            className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-foreground/30 hover:text-gold transition-colors font-bold disabled:cursor-wait disabled:opacity-50"
          >
            {isHistoryClearing ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
            {isHistoryClearing ? t.loadingHistory : t.newChat}
          </button>
          <div className="flex-1 h-px bg-white/5" />
        </div>
      )}

      <div className="flex-shrink-0 pt-2">
        <InputBar
          onSend={handleSend}
          onStop={handleAbort}
          status={isLoading ? 'streaming' : 'ready'}
          placeholder={t.placeholder}
          className="px-0 pb-0"
        />
      </div>
    </div>
  );
}