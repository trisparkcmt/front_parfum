'use client';

import React, { useEffect, useRef, useState } from 'react';
import { partnerService } from '@/services/apiService';
import { useToastStore } from '@/store/useToastStore';
import { useAuthStore } from '@/store/useAuthStore';
import { setPartnerApplicationPending } from '@/lib/partnerApplicationState';
import { Loader2, UserPlus, UploadCloud } from 'lucide-react';
import { useRouter } from 'next/navigation';

const promoCodePattern = /^[A-Za-z0-9_-]{3,50}$/;

export default function ApplyPrestatairePage() {
  const router = useRouter();
  const addToast = useToastStore((s) => s.addToast);
  const user = useAuthStore((s) => s.user);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [promoCheck, setPromoCheck] = useState<{
    code: string;
    status: 'idle' | 'checking' | 'available' | 'taken' | 'invalid' | 'error';
  }>({ code: '', status: 'idle' });
  const promoCheckRequestRef = useRef(0);
  const normalizedPromoCode = promoCode;
  const isPromoCodeValid = promoCodePattern.test(normalizedPromoCode);

  useEffect(() => {
    if (!isPromoCodeValid) return;

    const requestId = ++promoCheckRequestRef.current;
    const timer = window.setTimeout(() => {
      partnerService.checkPromoCode(normalizedPromoCode).then(
        (result) => {
          if (promoCheckRequestRef.current !== requestId) return;
          setPromoCheck({ code: normalizedPromoCode, status: result.available ? 'available' : 'taken' });
        },
        () => {
          if (promoCheckRequestRef.current !== requestId) return;
          setPromoCheck({ code: normalizedPromoCode, status: 'error' });
        }
      );
    }, 1000);

    return () => {
      window.clearTimeout(timer);
      promoCheckRequestRef.current += 1;
    };
  }, [isPromoCodeValid, normalizedPromoCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      addToast('Une photo (profil/pièce d\'identité) est obligatoire', 'error');
      return;
    }

    if (
      !isPromoCodeValid ||
      promoCheck.code !== normalizedPromoCode ||
      promoCheck.status !== 'available'
    ) {
      addToast('Veuillez choisir un code promotionnel disponible.', 'error');
      return;
    }

    setLoading(true);
    try {
      const payload = new FormData();
      payload.append('photo', file);
      payload.append('code_promo', normalizedPromoCode);

      await partnerService.applyAsPartner(payload);
      if (user?.id) setPartnerApplicationPending(user.id, true);
      addToast('Votre demande a été envoyée avec succès !', 'success');
      router.push('/dashboard/profile');
    } catch (err: unknown) {
      const error = err as {
        response?: {
          data?: {
            detail?: string;
            code_promo?: string | string[];
          };
        };
      } | null;
      const promoCodeError = error?.response?.data?.code_promo;
      if (promoCodeError) {
        setPromoCheck({ code: normalizedPromoCode, status: 'taken' });
      }
      const errorMessage = Array.isArray(promoCodeError)
        ? promoCodeError.join(' ')
        : (typeof promoCodeError === 'string' ? promoCodeError : error?.response?.data?.detail) ||
          'Erreur lors de la candidature';
      addToast(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#0a0a0a] border border-white/10 p-8 rounded-3xl shadow-2xl">
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 bg-gold/10 rounded-full flex items-center justify-center border border-gold/20">
            <UserPlus className="text-gold" size={32} />
          </div>
        </div>
        
        <h1 className="text-2xl font-bold text-center text-foreground mb-2">Devenir Prestataire</h1>
        <p className="text-center text-sm text-foreground/50 mb-8">
          Rejoignez la plateforme et gagnez des commissions sur vos ventes affiliées.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-foreground/60 mb-2">Photo de profil ou Identité *</label>
            <div className="relative border-2 border-dashed border-white/20 rounded-xl p-6 text-center hover:bg-white/5 hover:border-gold/50 transition-colors cursor-pointer">
              <input
                type="file"
                required
                accept="image/*"
                onChange={e => {
                  const selected = e.target.files?.[0] || null;
                  setFile(selected);
                  setPreviewUrl(selected ? URL.createObjectURL(selected) : null);
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {previewUrl ? (
                <div className="mb-4 flex justify-center">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="h-28 w-28 rounded-full object-cover border border-gold/30 shadow-lg shadow-gold/10"
                  />
                </div>
              ) : (
                <UploadCloud className="mx-auto text-foreground/40 mb-2" size={24} />
              )}
              <p className="text-sm font-semibold text-foreground/70">
                {file ? file.name : 'Cliquez ou glissez votre photo'}
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="code_promo" className="block text-xs font-bold uppercase tracking-wider text-foreground/60 mb-2">
              Code promotionnel *
            </label>
            <input
              id="code_promo"
              type="text"
              value={promoCode}
              onChange={(e) => {
                const value = e.target.value;
                setPromoCode(value);
                setPromoCheck({
                  code: value,
                  status: !value ? 'idle' : promoCodePattern.test(value) ? 'checking' : 'invalid',
                });
              }}
              required
              minLength={3}
              maxLength={50}
              pattern="[A-Za-z0-9_-]{3,50}"
              autoComplete="off"
              aria-describedby="code_promo_status"
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
              placeholder="Ex. Alice-2026"
            />
            <p
              id="code_promo_status"
              role="status"
              aria-live="polite"
              className={`mt-2 text-xs ${
                promoCheck.status === 'available'
                  ? 'text-emerald-400'
                  : promoCheck.status === 'taken' || promoCheck.status === 'invalid' || promoCheck.status === 'error'
                    ? 'text-red-400'
                    : 'text-foreground/50'
              }`}
            >
              {promoCheck.status === 'checking'
                ? 'Vérification du code…'
                : promoCheck.status === 'available'
                  ? 'Ce code promo est disponible.'
                  : promoCheck.status === 'taken'
                    ? 'Ce code promo est déjà utilisé.'
                    : promoCheck.status === 'invalid'
                      ? 'Utilisez 3 à 50 caractères : lettres, chiffres, tirets ou underscores.'
                      : promoCheck.status === 'error'
                        ? 'Impossible de vérifier ce code. Modifiez-le pour réessayer.'
                        : 'Choisissez un code unique de 3 à 50 caractères.'}
            </p>
          </div>

          <button
            type="submit"
            disabled={
              loading ||
              promoCheck.code !== normalizedPromoCode ||
              promoCheck.status !== 'available'
            }
            className="w-full bg-gold text-black font-bold py-3.5 rounded-xl uppercase tracking-wider text-sm hover:bg-gold/90 transition-colors flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" size={18} /> : 'Soumettre ma demande'}
          </button>
        </form>
      </div>
    </div>
  );
}
