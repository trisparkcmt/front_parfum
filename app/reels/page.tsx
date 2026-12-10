import { Metadata } from 'next';
import ReelsClient from './ReelsClient';

export const metadata: Metadata = {
  title: 'Nos Reels TikTok | Accessoires Exclusifs',
  description: 'Découvrez nos dernières vidéos, tutoriels et nouveautés sur notre feed TikTok.',
  alternates: {
    canonical: '/reels',
  },
};

export default function ReelsPage() {
  return (
    <div className="min-h-screen flex flex-col pt-24 pb-12 px-4 max-w-7xl mx-auto w-full">
      <div className="mb-10 text-center">
        <h1 className="text-4xl md:text-5xl font-bold font-serif mb-4 text-foreground">
          Nos <span className="text-gold">Reels</span>
        </h1>
        <p className="text-foreground/70 max-w-2xl mx-auto text-lg">
          Plongez dans l'univers d'Accessoires Exclusifs à travers nos dernières vidéos TikTok. 
          Découvrez nos créations, nos conseils et nos nouveautés en vidéo.
        </p>
      </div>

      <ReelsClient />
    </div>
  );
}
