'use client';

import { useEffect, useRef, useState } from 'react';
import { Trash2, Upload, Video } from 'lucide-react';
import { resolveImageUrl } from '@/lib/utils';

interface VideoUploadFieldProps {
  initialVideo?: string | null;
  isEn?: boolean;
  onChange: (file: File | null, removed: boolean) => void;
}

const MAX_VIDEO_DURATION_SECONDS = 5;

export function VideoUploadField({ initialVideo, isEn = false, onChange }: VideoUploadFieldProps) {
  const [preview, setPreview] = useState<string | null>(initialVideo || null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const localPreviewUrl = useRef<string | null>(null);
  const validationRequest = useRef(0);

  useEffect(() => () => {
    validationRequest.current += 1;
    if (localPreviewUrl.current) URL.revokeObjectURL(localPreviewUrl.current);
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|ogg)$/i.test(file.name)) {
      setError(isEn ? 'Choose a video file.' : 'Veuillez choisir un fichier vidéo.');
      return;
    }

    setError(null);
    const requestId = ++validationRequest.current;
    const objectUrl = URL.createObjectURL(file);
    if (localPreviewUrl.current) URL.revokeObjectURL(localPreviewUrl.current);
    localPreviewUrl.current = objectUrl;
    setPreview(objectUrl);
    setFileName(file.name);
    onChange(file, false);

    const video = document.createElement('video');
    video.preload = 'metadata';

    const rejectFile = (message: string) => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();

      if (requestId !== validationRequest.current) return;
      if (localPreviewUrl.current === objectUrl) localPreviewUrl.current = null;
      URL.revokeObjectURL(objectUrl);
      setPreview(initialVideo || null);
      onChange(null, false);
      setError(message);
    };

    video.onloadedmetadata = () => {
      const duration = video.duration;

      if (requestId !== validationRequest.current) {
        video.onloadedmetadata = null;
        video.onerror = null;
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(objectUrl);
        return;
      }

      if (Number.isFinite(duration) && duration > MAX_VIDEO_DURATION_SECONDS) {
        rejectFile(
          isEn
            ? 'The video must be no longer than 5 seconds.'
            : 'La vidéo ne doit pas dépasser 5 secondes.'
        );
        return;
      }

      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
      if (!Number.isFinite(duration)) {
        setError(
          isEn
            ? 'The duration could not be checked in this browser; the server will validate it.'
            : 'La durée ne peut pas être vérifiée par ce navigateur ; le serveur la validera.'
        );
      }
    };

    video.onerror = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.removeAttribute('src');
      video.load();
      if (requestId === validationRequest.current) {
        setError(
          isEn
            ? 'The duration could not be checked in this browser; the server will validate it.'
            : 'La durée ne peut pas être vérifiée par ce navigateur ; le serveur la validera.'
        );
      }
    };

    video.src = objectUrl;
  };

  const handleRemove = () => {
    validationRequest.current += 1;
    if (localPreviewUrl.current) {
      URL.revokeObjectURL(localPreviewUrl.current);
      localPreviewUrl.current = null;
    }
    setPreview(null);
    setFileName(null);
    setError(null);
    onChange(null, true);
  };

  const previewSrc = preview?.startsWith('blob:') ? preview : resolveImageUrl(preview);

  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-white/15 bg-white/[0.02] px-4 py-3 text-xs text-foreground/70 transition-colors hover:border-gold/50 hover:bg-gold/5">
        <Upload size={15} className="text-gold" />
        <span>
          {isEn ? 'Choose a product video (5 seconds max)' : 'Ajouter une vidéo produit (5 secondes maximum)'}
        </span>
        <input
          type="file"
          accept="video/*"
          onChange={handleFileChange}
          className="sr-only"
        />
      </label>

      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}

      {previewSrc ? (
        <>
          <div className="relative overflow-hidden rounded-lg border border-white/10 bg-black">
            <video
              src={previewSrc}
              controls
              muted
              playsInline
              preload="metadata"
              className="max-h-56 w-full object-contain"
            />
            <button
              type="button"
              onClick={handleRemove}
              aria-label={isEn ? 'Remove video' : 'Supprimer la vidéo'}
              className="absolute right-2 top-2 rounded-full bg-black/70 p-2 text-white transition-colors hover:bg-red-600"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <p className="truncate text-[11px] text-foreground/50">
            {fileName || preview?.split('/').pop() || ''}
          </p>
        </>
      ) : (
        <div className="flex items-center gap-2 text-[11px] text-foreground/40">
          <Video size={14} />
          {isEn ? 'No video selected' : 'Aucune vidéo sélectionnée'}
        </div>
      )}
    </div>
  );
}
