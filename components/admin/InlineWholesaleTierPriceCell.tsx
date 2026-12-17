'use client';

import { useState } from 'react';
import { Check, Loader2, Pencil, X } from 'lucide-react';
import { shopService, type WholesalePriceTier } from '@/services/apiService';
import { extractApiError } from '@/lib/apiError';
import { useToastStore } from '@/store/useToastStore';

type TierProductType = Extract<WholesalePriceTier['type_produit'], 'parfum' | 'huile'>;

export function InlineWholesaleTierPriceCell({
  productType,
  productId,
  disabled = false,
}: {
  productType: TierProductType;
  productId: number;
  disabled?: boolean;
}) {
  const addToast = useToastStore(state => state.addToast);
  const [tier, setTier] = useState<WholesalePriceTier | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [price, setPrice] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const startEditing = async () => {
    if (disabled || isLoading || isSaving) return;
    if (isLoaded) {
      setPrice(tier?.prix_unitaire ?? '');
      setIsEditing(true);
      return;
    }

    setIsLoading(true);
    try {
      const tiers = await shopService.getWholesalePriceTiers({
        type_produit: productType,
        produit_id: productId,
      });
      const minimumTier = [...tiers].sort((a, b) => a.quantite_min - b.quantite_min)[0] ?? null;
      setTier(minimumTier);
      setPrice(minimumTier?.prix_unitaire ?? '');
      setIsLoaded(true);
      setIsEditing(true);
    } catch (error) {
      addToast(extractApiError(error, 'Impossible de charger le prix de gros.'), 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const save = async () => {
    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      addToast('Saisissez un prix de gros supérieur à zéro.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      if (tier) {
        const updated = await shopService.updateWholesalePriceTier(tier.id, {
          prix_unitaire: price.trim(),
        });
        setTier(updated);
      } else {
        const configuration = await shopService.getWholesaleConfiguration();
        const minimumQuantity = productType === 'parfum'
          ? configuration.minimum_parfums
          : configuration.minimum_huiles;
        const created = await shopService.createWholesalePriceTier({
          type_produit: productType,
          produit_id: productId,
          quantite_min: minimumQuantity,
          prix_unitaire: price.trim(),
          marge_minimale_pct: '20.00',
          actif: true,
        });
        setTier(created);
      }
      setIsLoaded(true);
      setIsEditing(false);
      addToast('Prix de gros enregistré.', 'success');
    } catch (error) {
      addToast(extractApiError(error, 'Impossible d’enregistrer le prix de gros.'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  if (isEditing) {
    return (
      <div className="flex min-w-36 items-center gap-1" onClick={event => event.stopPropagation()}>
        <input
          type="number"
          min="0.01"
          step="0.01"
          autoFocus
          value={price}
          onChange={event => setPrice(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter') void save();
            if (event.key === 'Escape') setIsEditing(false);
          }}
          aria-label="Prix de gros"
          className="w-28 rounded border border-gold/50 bg-white/[0.06] px-2 py-1 text-xs text-foreground outline-none focus:ring-1 focus:ring-gold/30"
        />
        <button type="button" onClick={() => void save()} disabled={isSaving} aria-label="Enregistrer le prix de gros" className="rounded p-1 text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-50">
          {isSaving ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
        </button>
        <button type="button" onClick={() => setIsEditing(false)} disabled={isSaving} aria-label="Annuler la modification" className="rounded p-1 text-foreground/45 hover:bg-white/10 disabled:opacity-50">
          <X size={13} />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void startEditing()}
      disabled={disabled || isLoading}
      title={isLoaded ? 'Modifier le premier palier de gros' : 'Charger et modifier le prix de gros'}
      className="inline-flex items-center gap-1.5 rounded px-1 py-0.5 text-left text-xs text-gold transition-colors hover:bg-white/[0.06] disabled:opacity-50"
    >
      {isLoading ? <Loader2 size={12} className="animate-spin" /> : isLoaded && tier ? `${Number(tier.prix_unitaire).toLocaleString('fr-FR')} FCFA` : '—'}
      {!disabled && !isLoading && <Pencil size={10} className="opacity-50" />}
    </button>
  );
}
