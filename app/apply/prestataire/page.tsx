import type { Metadata } from 'next';
import ApplyPrestataireClient from './ApplyPrestataireClient';

export const metadata: Metadata = {
  title: 'Devenir Prestataire',
  description:
    'Rejoignez la plateforme, choisissez votre code promotionnel et gagnez des commissions sur vos ventes affiliées.',
};

export default function ApplyPrestatairePage() {
  return <ApplyPrestataireClient />;
}
