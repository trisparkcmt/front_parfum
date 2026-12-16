'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, Tag } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { shopService, type PerfumeColor } from '@/services/apiService';
import { useToastStore } from '@/store/useToastStore';
import { SlideOver } from '@/components/ui/SlideOver';

const HEX_COLOR_PATTERN = /^#[0-9A-F]{6}$/i;

export default function ColorManagementPanel() {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en') ?? false;
  const [colors, setColors] = useState<PerfumeColor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [colorCode, setColorCode] = useState('#D4B87A');
  const [formError, setFormError] = useState('');
  const addToast = useToastStore(state => state.addToast);

  const fetchColors = useCallback(async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      setColors(await shopService.getPerfumeColors());
    } catch {
      setLoadError(true);
      addToast(isEn ? 'Unable to load colors' : 'Impossible de charger les couleurs', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [addToast, isEn]);

  useEffect(() => {
    let active = true;
    shopService.getPerfumeColors()
      .then(data => {
        if (active) setColors(data);
      })
      .catch(() => {
        if (active) {
          setLoadError(true);
          addToast(isEn ? 'Unable to load colors' : 'Impossible de charger les couleurs', 'error');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [addToast, isEn]);

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setFormError('');
  };

  const handleSave = async () => {
    const normalizedCode = colorCode.trim().toUpperCase();
    if (!HEX_COLOR_PATTERN.test(normalizedCode)) {
      setFormError(isEn ? 'Enter a valid 6-digit hex color code.' : 'Saisissez un code couleur hexadécimal valide à 6 chiffres.');
      return;
    }
    if (colors.some(color => color.couleur_hex.toLowerCase() === normalizedCode.toLowerCase())) {
      setFormError(isEn ? 'This color already exists.' : 'Cette couleur existe déjà.');
      return;
    }

    setIsSaving(true);
    setFormError('');
    try {
      const createdColor = await shopService.createPerfumeColor(normalizedCode);
      setColors(previous => [...previous, createdColor]);
      setIsModalOpen(false);
      addToast(isEn ? 'Color added' : 'Couleur ajoutée', 'success');
    } catch {
      setFormError(isEn ? 'Could not save this color. Please try again.' : 'Impossible d’enregistrer cette couleur. Réessayez.');
      addToast(isEn ? 'Unable to save color' : 'Impossible d’enregistrer la couleur', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const previewColor = HEX_COLOR_PATTERN.test(colorCode) ? colorCode : '#27272a';

  return (
    <>
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {isEn ? 'Perfume colors' : 'Couleurs de parfum'}
            </h2>
            <p className="mt-1 text-xs text-foreground/45">
              {isEn ? 'Manage the colors available when creating a perfume.' : 'Gérez les couleurs proposées lors de la création d’un parfum.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setColorCode('#D4B87A');
              setFormError('');
              setIsModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-3.5 py-2 text-xs font-semibold text-black transition-colors hover:bg-gold/85"
          >
            <Plus size={14} />
            {isEn ? 'Add color' : 'Ajouter une couleur'}
          </button>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-foreground/45" role="status">
            <Loader2 size={16} className="animate-spin" />
            {isEn ? 'Loading colors…' : 'Chargement des couleurs…'}
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-center">
            <p className="text-sm text-red-400">
              {isEn ? 'Colors could not be loaded.' : 'Les couleurs n’ont pas pu être chargées.'}
            </p>
            <button type="button" onClick={() => void fetchColors()} className="mt-3 text-xs font-semibold text-gold hover:text-gold-light">
              {isEn ? 'Try again' : 'Réessayer'}
            </button>
          </div>
        ) : colors.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-10 text-center">
            <Tag size={28} className="mx-auto text-foreground/30" />
            <p className="mt-3 text-sm text-foreground/55">
              {isEn ? 'No colors have been added yet.' : 'Aucune couleur n’a encore été ajoutée.'}
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.02]">
                  <th className="px-4 py-3 font-semibold uppercase tracking-wider text-foreground/40">
                    {isEn ? 'Preview' : 'Aperçu'}
                  </th>
                  <th className="px-4 py-3 font-semibold uppercase tracking-wider text-foreground/40">
                    {isEn ? 'Color code' : 'Code couleur'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {colors.map(color => (
                  <tr key={color.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <span
                        className="inline-block h-7 w-7 rounded-full border border-white/20"
                        style={{ backgroundColor: color.couleur_hex }}
                        aria-label={color.couleur_hex}
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-foreground/75">{color.couleur_hex}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SlideOver
        isOpen={isModalOpen}
        onClose={closeModal}
        title={isEn ? 'Add a perfume color' : 'Ajouter une couleur de parfum'}
        description={isEn ? 'Choose a color or enter its hex code.' : 'Choisissez une couleur ou saisissez son code hexadécimal.'}
        size="md"
        footer={
          <div className="flex gap-3">
            <button
              type="button"
              onClick={closeModal}
              disabled={isSaving}
              className="flex-1 rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-foreground/60 transition-colors hover:bg-white/5 disabled:opacity-50"
            >
              {isEn ? 'Cancel' : 'Annuler'}
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="flex-1 rounded-lg bg-gold px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-gold/85 disabled:opacity-60"
            >
              {isSaving ? (isEn ? 'Saving…' : 'Enregistrement…') : (isEn ? 'Add' : 'Ajouter')}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <label className="block space-y-2">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-foreground/45">
              {isEn ? 'Choose a color' : 'Choisir une couleur'}
            </span>
            <input
              type="color"
              value={previewColor}
              onChange={event => {
                setColorCode(event.target.value.toUpperCase());
                setFormError('');
              }}
              className="h-16 w-full cursor-pointer rounded-lg border border-white/10 bg-white/[0.03] p-1"
            />
          </label>

          <label className="block space-y-2">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-foreground/45">
              {isEn ? 'Hex color code' : 'Code couleur hexadécimal'}
            </span>
            <input
              type="text"
              value={colorCode}
              onChange={event => {
                setColorCode(event.target.value);
                setFormError('');
              }}
              placeholder="#D4B87A"
              maxLength={7}
              autoComplete="off"
              className="w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 font-mono text-sm text-foreground outline-none transition-colors focus:border-gold/50"
            />
          </label>

          <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] p-3">
            <span className="h-10 w-10 rounded-full border border-white/20" style={{ backgroundColor: previewColor }} />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-foreground/40">
                {isEn ? 'Live preview' : 'Aperçu'}
              </p>
              <p className="font-mono text-xs text-foreground/80">{colorCode || '—'}</p>
            </div>
          </div>

          {formError && <p className="text-xs text-red-400" role="alert">{formError}</p>}
        </div>
      </SlideOver>
    </>
  );
}
