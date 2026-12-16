'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Trash2 } from 'lucide-react';
import { shopService, type PerfumeColor } from '@/services/apiService';
import { useToastStore } from '@/store/useToastStore';

interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  label?: string;
  className?: string;
}

export default function ColorPicker({
  value,
  onChange,
  label,
  className = '',
}: ColorPickerProps) {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en') ?? false;
  const [colors, setColors] = useState<PerfumeColor[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const addToast = useToastStore(state => state.addToast);

  useEffect(() => {
    let active = true;
    shopService.getPerfumeColors()
      .then(data => {
        if (active) setColors(data.filter(color => color.actif));
      })
      .catch(() => {
        if (active) {
          setLoadError(true);
          addToast(isEn ? 'Unable to load available colors' : 'Impossible de charger les couleurs disponibles', 'error');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [addToast, isEn]);

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <span className="block text-xs font-bold text-foreground/50 uppercase tracking-widest">
          {label}
        </span>
      )}

      {isLoading ? (
        <div className="flex items-center gap-2 py-2 text-xs text-foreground/45" role="status">
          <Loader2 size={14} className="animate-spin" />
          {isEn ? 'Loading colors…' : 'Chargement des couleurs…'}
        </div>
      ) : (
        <>
          {loadError ? (
            <p className="text-xs text-red-400">
              {isEn ? 'Colors could not be loaded.' : 'Les couleurs n’ont pas pu être chargées.'}
            </p>
          ) : colors.length === 0 ? (
            <p className="text-xs text-foreground/45">
              {isEn ? 'No colors are available yet.' : 'Aucune couleur disponible pour le moment.'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2" role="group" aria-label={label || (isEn ? 'Available colors' : 'Couleurs disponibles')}>
              {colors.map(color => {
                const isSelected = value.toLowerCase() === color.code_hex.toLowerCase();
                return (
                  <button
                    key={color.id}
                    type="button"
                    onClick={() => onChange(color.code_hex)}
                    aria-label={color.nom}
                    aria-pressed={isSelected}
                    title={`${color.nom} (${color.code_hex})`}
                    className={`h-9 w-9 rounded-full border-2 transition-transform hover:scale-110 ${
                      isSelected ? 'border-gold ring-2 ring-gold/30' : 'border-white/25 hover:border-white/60'
                    }`}
                    style={{ backgroundColor: color.code_hex }}
                  />
                );
              })}
            </div>
          )}

          {value && (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-foreground/55">
                {isEn ? 'Selected' : 'Sélectionnée'}: {value}
              </span>
              <button
                type="button"
                onClick={() => onChange('')}
                className="rounded p-1 text-foreground/40 transition-colors hover:bg-white/10 hover:text-red-400"
                title={isEn ? 'Clear color' : 'Effacer la couleur'}
                aria-label={isEn ? 'Clear color' : 'Effacer la couleur'}
              >
                <Trash2 size={13} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
