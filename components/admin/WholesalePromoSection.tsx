'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Loader2,
  RefreshCw,
  Eye,
  CheckCircle,
  Lock,
  Copy,
  Package,
  AlertCircle,
  Layers,
} from 'lucide-react';
import { api } from '@/services/apiService';
import { useToastStore } from '@/store/useToastStore';
import { SlideOver } from '@/components/ui/SlideOver';

interface ApiErrorShape {
  response?: {
    status?: number;
    data?: unknown;
  };
}

export interface WholesalePromoCode {
  id: number;
  code: string;
  mode_remise: 'globale' | 'familles';
  montant_global?: string | number | null;
  montant_parfums?: string | number | null;
  montant_huiles?: string | number | null;
  montant_essences?: string | number | null;
  min_parfums?: number | null;
  max_parfums?: number | null;
  min_huiles?: number | null;
  max_huiles?: number | null;
  min_essences_litres?: string | number | null;
  max_essences_litres?: string | number | null;
  familles_autorisees?: string[];
  client_id?: number | null;
  commande_utilisatrice?: number | string | null;
  est_actif: boolean;
  date_creation?: string;
}

const wholesalePromoApi = {
  list: async () => {
    const r = await api.get('orders/admin/codes-promo-gros/');
    return r.data;
  },
  create: async (data: Record<string, unknown>) => {
    const r = await api.post('orders/admin/codes-promo-gros/', data);
    return r.data;
  },
};

function formatApiError(err: unknown, fallback: string): string {
  const data = (err as ApiErrorShape)?.response?.data;
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === 'string') return record.detail;
    if (typeof record.message === 'string') return record.message;
    const parts = Object.entries(record).map(([key, val]) => {
      if (Array.isArray(val)) return `${key}: ${val.join(', ')}`;
      if (val && typeof val === 'object') return `${key}: ${JSON.stringify(val)}`;
      return `${key}: ${String(val)}`;
    });
    if (parts.length > 0) return parts.join(' · ');
  }
  return fallback;
}

function formatAmount(val?: string | number | null): string {
  if (val === null || val === undefined || val === '') return '0';
  const num = Number(val);
  if (Number.isNaN(num)) return String(val);
  return `${num.toLocaleString('fr-FR')} FCFA`;
}

function formatPromoShareText(c: WholesalePromoCode): string {
  const lines: string[] = [
    `Code promo gros : ${c.code}`,
    `Mode de remise : ${c.mode_remise === 'globale' ? 'Globale' : 'Par familles'}`,
  ];

  if (c.mode_remise === 'globale') {
    lines.push(`Remise globale : ${formatAmount(c.montant_global)}`);
  } else {
    const discounts: string[] = [];
    if (Number(c.montant_parfums) > 0) {
      discounts.push(`Parfums ${formatAmount(c.montant_parfums)}`);
    }
    if (Number(c.montant_huiles) > 0) {
      discounts.push(`Huiles ${formatAmount(c.montant_huiles)}`);
    }
    if (Number(c.montant_essences) > 0) {
      discounts.push(`Essences ${formatAmount(c.montant_essences)}`);
    }
    if (discounts.length > 0) {
      lines.push(`Remises par famille : ${discounts.join(' | ')}`);
    }
  }

  const families: string[] = [];
  const ranges: string[] = [];

  if (c.min_parfums !== null && c.min_parfums !== undefined) {
    families.push('Parfums');
    ranges.push(`- Parfums : min ${c.min_parfums} / max ${c.max_parfums} unités`);
  }
  if (c.min_huiles !== null && c.min_huiles !== undefined) {
    families.push('Huiles');
    ranges.push(`- Huiles : min ${c.min_huiles} / max ${c.max_huiles} flacons`);
  }
  if (c.min_essences_litres !== null && c.min_essences_litres !== undefined) {
    families.push('Essences');
    ranges.push(
      `- Essences : min ${c.min_essences_litres} / max ${c.max_essences_litres} L`
    );
  }

  const resolvedFamilies =
    c.familles_autorisees && c.familles_autorisees.length > 0
      ? c.familles_autorisees
      : families;

  if (resolvedFamilies.length > 0) {
    lines.push(`Familles applicables : ${resolvedFamilies.join(', ')}`);
  }
  if (ranges.length > 0) {
    lines.push('Quantités autorisées :');
    lines.push(...ranges);
  }

  lines.push(
    `Statut : ${
      c.commande_utilisatrice ? 'Utilisé' : c.est_actif ? 'Actif' : 'Inactif'
    }`
  );

  return lines.join('\n');
}

function WholesaleStatusChip({
  active,
  used,
}: {
  active: boolean;
  used: boolean;
}) {
  if (used) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset bg-blue-500/10 text-blue-400 ring-blue-500/20">
        <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
        Utilisé
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${
        active
          ? 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/20'
          : 'bg-white/5 text-foreground/40 ring-white/10'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? 'bg-emerald-400' : 'bg-foreground/40'
        }`}
      />
      {active ? 'Actif' : 'Inactif'}
    </span>
  );
}

export function WholesalePromoSection() {
  const { addToast } = useToastStore();

  const [codes, setCodes] = useState<WholesalePromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedCode, setSelectedCode] = useState<WholesalePromoCode | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Creation form state
  const [codeInput, setCodeInput] = useState('');
  const [modeRemise, setModeRemise] = useState<'globale' | 'familles'>('globale');
  const [montantGlobal, setMontantGlobal] = useState('');
  const [estActif, setEstActif] = useState(true);

  // Parfums
  const [enableParfums, setEnableParfums] = useState(true);
  const [minParfums, setMinParfums] = useState('');
  const [maxParfums, setMaxParfums] = useState('');
  const [montantParfums, setMontantParfums] = useState('');

  // Huiles
  const [enableHuiles, setEnableHuiles] = useState(false);
  const [minHuiles, setMinHuiles] = useState('');
  const [maxHuiles, setMaxHuiles] = useState('');
  const [montantHuiles, setMontantHuiles] = useState('');

  // Essences
  const [enableEssences, setEnableEssences] = useState(false);
  const [minEssencesLitres, setMinEssencesLitres] = useState('');
  const [maxEssencesLitres, setMaxEssencesLitres] = useState('');
  const [montantEssences, setMontantEssences] = useState('');

  const fetchWholesaleCodes = useCallback(async () => {
    setLoading(true);
    setForbidden(false);
    try {
      const data = await wholesalePromoApi.list();
      setCodes(
        data?.results ?? data?.resultats ?? (Array.isArray(data) ? data : [])
      );
    } catch (err: unknown) {
      if ((err as ApiErrorShape)?.response?.status === 403) {
        setForbidden(true);
      } else {
        addToast(
          'Erreur lors du chargement des codes promo de vente en gros',
          'error'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    let active = true;
    wholesalePromoApi
      .list()
      .then((data) => {
        if (!active) return;
        setForbidden(false);
        setCodes(
          data?.results ?? data?.resultats ?? (Array.isArray(data) ? data : [])
        );
      })
      .catch((err: unknown) => {
        if (!active) return;
        if ((err as ApiErrorShape)?.response?.status === 403) {
          setForbidden(true);
        } else {
          addToast(
            'Erreur lors du chargement des codes promo de vente en gros',
            'error'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [addToast]);

  const resetForm = () => {
    setFormError(null);
    setCodeInput('');
    setModeRemise('globale');
    setMontantGlobal('');
    setEstActif(true);
    setEnableParfums(true);
    setMinParfums('');
    setMaxParfums('');
    setMontantParfums('');
    setEnableHuiles(false);
    setMinHuiles('');
    setMaxHuiles('');
    setMontantHuiles('');
    setEnableEssences(false);
    setMinEssencesLitres('');
    setMaxEssencesLitres('');
    setMontantEssences('');
  };

  const openCreateModal = () => {
    resetForm();
    setShowCreateModal(true);
  };

  const handleCopyCode = async (promo: WholesalePromoCode) => {
    try {
      await navigator.clipboard.writeText(formatPromoShareText(promo));
      addToast(`Détails du code ${promo.code} copiés`, 'success');
    } catch {
      addToast('Impossible de copier les détails du code', 'error');
    }
  };

  const handleCreate = async () => {
    setFormError(null);

    if (!enableParfums && !enableHuiles && !enableEssences) {
      setFormError(
        'Veuillez activer au moins une famille autorisée.'
      );
      return;
    }

    const payload: Record<string, unknown> = {
      mode_remise: modeRemise,
      est_actif: estActif,
    };

    if (codeInput.trim()) {
      payload.code = codeInput.trim().toUpperCase();
    }

    if (modeRemise === 'globale') {
      const mg = Number(montantGlobal);
      if (!montantGlobal.trim() || Number.isNaN(mg) || mg <= 0) {
        setFormError(
          'En mode globale, le montant de remise doit être supérieur à zéro.'
        );
        return;
      }
      payload.montant_global = mg;
    }

    let hasAnyFamilyDiscount = false;

    if (enableParfums) {
      const minP = Number(minParfums);
      const maxP = Number(maxParfums);
      if (
        minParfums.trim() === '' ||
        maxParfums.trim() === '' ||
        !Number.isInteger(minP) ||
        !Number.isInteger(maxP) ||
        minP < 0 ||
        minP > maxP
      ) {
        setFormError(
          'Parfums : les bornes min et max doivent être des entiers positifs avec min ≤ max.'
        );
        return;
      }
      payload.min_parfums = minP;
      payload.max_parfums = maxP;

      if (modeRemise === 'familles') {
        const mp = montantParfums.trim() === '' ? 0 : Number(montantParfums);
        if (Number.isNaN(mp) || mp < 0) {
          setFormError('Montant de remise parfums invalide.');
          return;
        }
        if (mp > 0) hasAnyFamilyDiscount = true;
        payload.montant_parfums = mp;
      }
    }

    if (enableHuiles) {
      const minH = Number(minHuiles);
      const maxH = Number(maxHuiles);
      if (
        minHuiles.trim() === '' ||
        maxHuiles.trim() === '' ||
        !Number.isInteger(minH) ||
        !Number.isInteger(maxH) ||
        minH < 0 ||
        minH > maxH
      ) {
        setFormError(
          'Huiles : les bornes min et max doivent être des entiers positifs avec min ≤ max.'
        );
        return;
      }
      payload.min_huiles = minH;
      payload.max_huiles = maxH;

      if (modeRemise === 'familles') {
        const mh = montantHuiles.trim() === '' ? 0 : Number(montantHuiles);
        if (Number.isNaN(mh) || mh < 0) {
          setFormError('Montant de remise huiles invalide.');
          return;
        }
        if (mh > 0) hasAnyFamilyDiscount = true;
        payload.montant_huiles = mh;
      }
    }

    if (enableEssences) {
      const minE = Number(minEssencesLitres);
      const maxE = Number(maxEssencesLitres);
      if (
        minEssencesLitres.trim() === '' ||
        maxEssencesLitres.trim() === '' ||
        Number.isNaN(minE) ||
        Number.isNaN(maxE) ||
        minE < 0 ||
        minE > maxE
      ) {
        setFormError(
          'Essences : les bornes min et max (en litres) doivent être valides avec min ≤ max.'
        );
        return;
      }
      payload.min_essences_litres = minE;
      payload.max_essences_litres = maxE;

      if (modeRemise === 'familles') {
        const me = montantEssences.trim() === '' ? 0 : Number(montantEssences);
        if (Number.isNaN(me) || me < 0) {
          setFormError('Montant de remise essences invalide.');
          return;
        }
        if (me > 0) hasAnyFamilyDiscount = true;
        payload.montant_essences = me;
      }
    }

    if (modeRemise === 'familles' && !hasAnyFamilyDiscount) {
      setFormError(
        'En mode par familles, veuillez définir au moins un montant de remise supérieur à zéro.'
      );
      return;
    }

    setSaving(true);
    try {
      const created = await wholesalePromoApi.create(payload);
      setShowCreateModal(false);
      if (created?.id) {
        setCodes((prev) => [created, ...prev]);
      } else {
        fetchWholesaleCodes();
      }
      addToast(
        `Code promo gros ${created?.code ? `(${created.code}) ` : ''}créé avec succès`,
        'success'
      );
    } catch (err: unknown) {
      const msg = formatApiError(
        err,
        'Erreur lors de la création du code promo gros'
      );
      setFormError(msg);
      addToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const fmtDate = (d?: string) =>
    d
      ? new Date(d).toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : '—';

  const renderDiscountSummary = (c: WholesalePromoCode) => {
    if (c.mode_remise === 'globale') {
      return (
        <span className="font-semibold text-emerald-400 tabular-nums">
          {formatAmount(c.montant_global)}
        </span>
      );
    }
    const parts: string[] = [];
    if (Number(c.montant_parfums) > 0)
      parts.push(`Parfums: ${formatAmount(c.montant_parfums)}`);
    if (Number(c.montant_huiles) > 0)
      parts.push(`Huiles: ${formatAmount(c.montant_huiles)}`);
    if (Number(c.montant_essences) > 0)
      parts.push(`Essences: ${formatAmount(c.montant_essences)}`);
    return (
      <span className="text-emerald-400 font-medium text-[11px]">
        {parts.length > 0 ? parts.join(' · ') : '—'}
      </span>
    );
  };

  const renderRangesSummary = (c: WholesalePromoCode) => {
    const badges: string[] = [];
    if (c.min_parfums !== null && c.min_parfums !== undefined) {
      badges.push(`Parfums: ${c.min_parfums}–${c.max_parfums} u`);
    }
    if (c.min_huiles !== null && c.min_huiles !== undefined) {
      badges.push(`Huiles: ${c.min_huiles}–${c.max_huiles} fl.`);
    }
    if (c.min_essences_litres !== null && c.min_essences_litres !== undefined) {
      badges.push(
        `Essences: ${c.min_essences_litres}–${c.max_essences_litres} L`
      );
    }
    if (badges.length === 0) return <span className="text-foreground/30">—</span>;
    return (
      <div className="flex flex-wrap gap-1">
        {badges.map((b) => (
          <span
            key={b}
            className="inline-flex items-center rounded bg-white/5 border border-white/10 px-2 py-0.5 text-[10px] text-foreground/70"
          >
            {b}
          </span>
        ))}
      </div>
    );
  };

  return (
    <section className="pt-8 border-t border-white/10 space-y-6">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-foreground">
              Codes Promo — Vente en Gros
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-gold/10 border border-gold/25 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold">
              <Package size={10} /> Remise fixe
            </span>
          </div>
          <p className="text-sm text-foreground/45 mt-0.5">
            Attribuez un code de remise fixe (globale ou par famille) au panier gros d&apos;un client avec plages de quantités.
          </p>
        </div>

        {!forbidden && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchWholesaleCodes}
              className="flex items-center gap-2 border border-white/10 px-3 py-2 rounded-lg text-xs font-medium text-foreground/60 hover:bg-white/[0.06] transition-colors"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Actualiser
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="flex items-center gap-2 bg-gold text-black px-3.5 py-2 rounded-lg text-xs font-semibold hover:bg-gold/90 transition-colors"
            >
              <Plus size={15} /> Créer un code gros
            </button>
          </div>
        )}
      </div>

      {/* Superuser restriction notice */}
      {forbidden ? (
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3">
          <Lock size={16} className="text-amber-400 mt-0.5 shrink-0" />
          <div className="text-xs">
            <p className="font-semibold text-amber-400">
              Accès réservé aux superutilisateurs
            </p>
            <p className="text-foreground/60 mt-0.5">
              Un compte administrateur qui n&apos;est pas superutilisateur n&apos;a pas accès à la création ni à la liste des codes promo de vente en gros.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* Info Notice */}
          <div className="bg-white/[0.02] border border-white/10 rounded-xl p-4 flex items-start gap-3">
            <Package size={16} className="text-gold mt-0.5 shrink-0" />
            <div className="text-xs space-y-1">
              <p className="font-semibold text-gold">
                Fonctionnement des codes promo gros
              </p>
              <p className="text-foreground/60 leading-relaxed">
                Créez un code de remise fixe (globale ou par famille) avec des plages de quantités autorisées. Il reste valable tant que les familles et quantités du panier respectent les plages configurées.
              </p>
            </div>
          </div>

          {/* Table */}
          <div className="shadow-black/30 shadow-sm rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-xs text-foreground/40">
                <Loader2 size={16} className="animate-spin text-gold" />
                <span>Chargement des codes promo gros...</span>
              </div>
            ) : codes.length === 0 ? (
              <div className="text-center py-12 text-sm italic text-foreground/30">
                Aucun code promo de vente en gros créé.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-white/[0.02] border-b border-white/10 text-[10px] font-semibold uppercase tracking-wider text-foreground/35">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Mode</th>
                      <th className="px-4 py-3">Remise</th>
                      <th className="px-4 py-3">Familles &amp; Plages</th>
                      <th className="px-4 py-3">Client</th>
                      <th className="px-4 py-3">Statut</th>
                      <th className="px-4 py-3">Créé le</th>
                      <th className="px-4 py-3 text-right">Détails</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {codes.map((c) => {
                      const isUsed = Boolean(c.commande_utilisatrice);
                      return (
                        <tr
                          key={c.id}
                          onClick={() => setSelectedCode(c)}
                          className="hover:bg-white/[0.04] transition-colors cursor-pointer"
                        >
                          <td className="px-4 py-3">
                            <div className="inline-flex items-center gap-1.5">
                              <span className="font-mono font-bold text-gold tracking-wider bg-gold/10 px-2 py-0.5 rounded border border-gold/20 text-xs">
                                {c.code}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyCode(c);
                                }}
                                title="Copier le code et ses paramètres"
                                className="p-1 text-foreground/35 hover:text-gold transition-colors"
                              >
                                <Copy size={12} />
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 text-[11px] font-medium text-foreground/80 capitalize">
                              <Layers size={11} className="text-gold" />
                              {c.mode_remise}
                            </span>
                          </td>
                          <td className="px-4 py-3">{renderDiscountSummary(c)}</td>
                          <td className="px-4 py-3">{renderRangesSummary(c)}</td>
                          <td className="px-4 py-3 text-foreground/70 font-mono">
                            {c.client_id ? `#${c.client_id}` : '—'}
                          </td>
                          <td className="px-4 py-3">
                            <WholesaleStatusChip
                              active={c.est_actif}
                              used={isUsed}
                            />
                          </td>
                          <td className="px-4 py-3 text-foreground/40 whitespace-nowrap">
                            {fmtDate(c.date_creation)}
                          </td>
                          <td
                            className="px-4 py-3 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedCode(c)}
                              title="Voir les détails"
                              className="rounded-md p-1.5 text-foreground/45 hover:text-gold hover:bg-gold/10 transition-colors"
                            >
                              <Eye size={14} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Creation SlideOver */}
      <SlideOver
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Créer un code promo gros"
        description="Configurez la remise et les plages de quantités autorisées."
        size="xl"
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleCreate}
              disabled={saving}
              className="flex-1 bg-gold text-black rounded-xl py-3 text-sm font-bold flex items-center justify-center gap-2 hover:bg-gold/80 transition-all disabled:opacity-50"
            >
              {saving ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <CheckCircle size={16} />
              )}
              Créer le code gros
            </button>
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              disabled={saving}
              className="px-5 border border-white/10 rounded-xl py-3 text-sm text-foreground/60 hover:bg-white/5 transition-all disabled:opacity-50"
            >
              Annuler
            </button>
          </div>
        }
      >
        <div className="space-y-5">
          {formError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400 flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* optional code */}
          <div>
            <label className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest mb-2 block">
              Code promo (optionnel)
            </label>
            <input
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Généré: GROS-XXXXXXXX"
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm font-mono font-bold text-gold tracking-widest outline-none focus:border-gold transition-all placeholder:text-foreground/20 placeholder:font-normal placeholder:tracking-normal"
            />
            <p className="text-[10px] text-foreground/40 mt-1">
              Laissez vide pour une génération automatique.
            </p>
          </div>

          {/* Mode remise */}
          <div>
            <label className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest mb-2 block">
              Mode de remise *
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/5 border border-white/10">
              <button
                type="button"
                onClick={() => setModeRemise('globale')}
                className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  modeRemise === 'globale'
                    ? 'bg-gold text-black'
                    : 'text-foreground/60 hover:text-foreground'
                }`}
              >
                Remise globale
              </button>
              <button
                type="button"
                onClick={() => setModeRemise('familles')}
                className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  modeRemise === 'familles'
                    ? 'bg-gold text-black'
                    : 'text-foreground/60 hover:text-foreground'
                }`}
              >
                Remise par famille
              </button>
            </div>
          </div>

          {/* Global discount amount */}
          {modeRemise === 'globale' && (
            <div>
              <label className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest mb-2 block">
                Montant global de remise (FCFA) *
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={montantGlobal}
                onChange={(e) => setMontantGlobal(e.target.value)}
                placeholder="Ex: 15000"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-foreground outline-none focus:border-gold transition-all"
              />
              <p className="text-[10px] text-foreground/40 mt-1">
                Déduit du sous-total gros (plafonné à ce sous-total).
              </p>
            </div>
          )}

          {/* Families & Quantity Bounds */}
          <div className="space-y-3">
            <div>
              <p className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest">
                Familles présentes &amp; plages autorisées
              </p>
              <p className="text-[11px] text-foreground/50 mt-0.5">
                Cochez les familles présentes dans le panier source. Les quantités actuelles du panier doivent être comprises entre min et max.
              </p>
            </div>

            {/* Parfums */}
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={enableParfums}
                  onChange={(e) => setEnableParfums(e.target.checked)}
                  className="accent-gold h-4 w-4 rounded"
                />
                <span className="text-sm font-semibold text-foreground">
                  Parfums (en unités)
                </span>
              </label>
              {enableParfums && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="text-[10px] text-foreground/50 block mb-1">
                      Min parfums *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={minParfums}
                      onChange={(e) => setMinParfums(e.target.value)}
                      placeholder="Ex: 12"
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-foreground outline-none focus:border-gold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-foreground/50 block mb-1">
                      Max parfums *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={maxParfums}
                      onChange={(e) => setMaxParfums(e.target.value)}
                      placeholder="Ex: 15"
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-foreground outline-none focus:border-gold"
                    />
                  </div>
                  {modeRemise === 'familles' && (
                    <div className="col-span-2 sm:col-span-1">
                      <label className="text-[10px] text-foreground/50 block mb-1">
                        Remise parfums (FCFA)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={montantParfums}
                        onChange={(e) => setMontantParfums(e.target.value)}
                        placeholder="Ex: 10000"
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-foreground outline-none focus:border-gold"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Huiles */}
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={enableHuiles}
                  onChange={(e) => setEnableHuiles(e.target.checked)}
                  className="accent-gold h-4 w-4 rounded"
                />
                <span className="text-sm font-semibold text-foreground">
                  Huiles (en flacons)
                </span>
              </label>
              {enableHuiles && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="text-[10px] text-foreground/50 block mb-1">
                      Min huiles *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={minHuiles}
                      onChange={(e) => setMinHuiles(e.target.value)}
                      placeholder="Ex: 5"
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-foreground outline-none focus:border-gold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-foreground/50 block mb-1">
                      Max huiles *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={maxHuiles}
                      onChange={(e) => setMaxHuiles(e.target.value)}
                      placeholder="Ex: 10"
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-foreground outline-none focus:border-gold"
                    />
                  </div>
                  {modeRemise === 'familles' && (
                    <div className="col-span-2 sm:col-span-1">
                      <label className="text-[10px] text-foreground/50 block mb-1">
                        Remise huiles (FCFA)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={montantHuiles}
                        onChange={(e) => setMontantHuiles(e.target.value)}
                        placeholder="Ex: 5000"
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-foreground outline-none focus:border-gold"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Essences */}
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={enableEssences}
                  onChange={(e) => setEnableEssences(e.target.checked)}
                  className="accent-gold h-4 w-4 rounded"
                />
                <span className="text-sm font-semibold text-foreground">
                  Essences (en litres)
                </span>
              </label>
              {enableEssences && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="text-[10px] text-foreground/50 block mb-1">
                      Min essences (L) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={minEssencesLitres}
                      onChange={(e) => setMinEssencesLitres(e.target.value)}
                      placeholder="Ex: 0.5"
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-foreground outline-none focus:border-gold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-foreground/50 block mb-1">
                      Max essences (L) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={maxEssencesLitres}
                      onChange={(e) => setMaxEssencesLitres(e.target.value)}
                      placeholder="Ex: 2"
                      className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-foreground outline-none focus:border-gold"
                    />
                  </div>
                  {modeRemise === 'familles' && (
                    <div className="col-span-2 sm:col-span-1">
                      <label className="text-[10px] text-foreground/50 block mb-1">
                        Remise essences (FCFA)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={montantEssences}
                        onChange={(e) => setMontantEssences(e.target.value)}
                        placeholder="Ex: 8000"
                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-foreground outline-none focus:border-gold"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* est_actif */}
          <label className="flex items-center gap-3 cursor-pointer select-none">
            <div
              onClick={() => setEstActif((v) => !v)}
              className={`w-10 h-5 rounded-full transition-all relative flex-shrink-0 ${
                estActif ? 'bg-gold' : 'bg-white/10'
              }`}
            >
              <span
                className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${
                  estActif ? 'left-5' : 'left-0.5'
                }`}
              />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                {estActif ? 'Actif' : 'Inactif'}
              </p>
              <p className="text-[10px] text-foreground/40">
                Le code peut être appliqué par le client attribué
              </p>
            </div>
          </label>
        </div>
      </SlideOver>

      {/* Details SlideOver */}
      <SlideOver
        isOpen={selectedCode !== null}
        onClose={() => setSelectedCode(null)}
        title={`Code Promo Gros : ${selectedCode?.code ?? ''}`}
        description="Configuration complète et état d'utilisation du code."
        size="lg"
        footer={
          <div className="flex justify-between items-center gap-3 w-full">
            {selectedCode && (
              <button
                type="button"
                onClick={() => handleCopyCode(selectedCode)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold/10 border border-gold/25 text-xs font-semibold text-gold hover:bg-gold/20 transition-all"
              >
                <Copy size={13} /> Copier les paramètres
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedCode(null)}
              className="px-5 border border-white/10 rounded-xl py-2.5 text-xs font-semibold text-foreground/60 hover:bg-white/5 transition-all ml-auto"
            >
              Fermer
            </button>
          </div>
        }
      >
        {selectedCode && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/[0.02] border border-white/10 rounded-xl p-4">
                <p className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest mb-1.5">
                  Mode de remise
                </p>
                <p className="text-sm font-semibold text-foreground capitalize">
                  {selectedCode.mode_remise}
                </p>
              </div>
              <div className="bg-white/[0.02] border border-white/10 rounded-xl p-4">
                <p className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest mb-1.5">
                  Statut
                </p>
                <WholesaleStatusChip
                  active={selectedCode.est_actif}
                  used={Boolean(selectedCode.commande_utilisatrice)}
                />
              </div>
              <div className="bg-white/[0.02] border border-white/10 rounded-xl p-4">
                <p className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest mb-1.5">
                  Client attribué
                </p>
                <p className="text-sm font-mono text-foreground">
                  {selectedCode.client_id ? `Client #${selectedCode.client_id}` : '—'}
                </p>
              </div>
              <div className="bg-white/[0.02] border border-white/10 rounded-xl p-4">
                <p className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest mb-1.5">
                  Commande utilisatrice
                </p>
                <p className="text-sm font-mono text-foreground">
                  {selectedCode.commande_utilisatrice
                    ? `#${selectedCode.commande_utilisatrice}`
                    : 'Non utilisé'}
                </p>
              </div>
            </div>

            <div className="bg-white/[0.02] border border-white/10 rounded-xl p-4 space-y-3">
              <p className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest">
                Remise configurée
              </p>
              {selectedCode.mode_remise === 'globale' ? (
                <p className="text-lg font-bold text-emerald-400 tabular-nums">
                  {formatAmount(selectedCode.montant_global)}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-lg bg-white/5 p-3">
                    <p className="text-foreground/40">Parfums</p>
                    <p className="font-semibold text-emerald-400 mt-1">
                      {formatAmount(selectedCode.montant_parfums)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/5 p-3">
                    <p className="text-foreground/40">Huiles</p>
                    <p className="font-semibold text-emerald-400 mt-1">
                      {formatAmount(selectedCode.montant_huiles)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white/5 p-3">
                    <p className="text-foreground/40">Essences</p>
                    <p className="font-semibold text-emerald-400 mt-1">
                      {formatAmount(selectedCode.montant_essences)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white/[0.02] border border-white/10 rounded-xl p-4 space-y-3">
              <p className="text-[10px] font-bold text-foreground/40 uppercase tracking-widest">
                Familles autorisées &amp; plages de quantités
              </p>
              {selectedCode.familles_autorisees &&
                selectedCode.familles_autorisees.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCode.familles_autorisees.map((f) => (
                      <span
                        key={f}
                        className="rounded-full bg-gold/10 border border-gold/20 px-2.5 py-0.5 text-[11px] font-medium text-gold capitalize"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                )}
              <div className="pt-1">{renderRangesSummary(selectedCode)}</div>
            </div>
          </div>
        )}
      </SlideOver>
    </section>
  );
}
