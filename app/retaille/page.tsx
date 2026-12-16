import type { Metadata } from 'next';
import WholesaleShopClient from './WholesaleShopClient';

export const metadata: Metadata = {
  title: 'Vente en gros',
  description: 'Catalogue professionnel de parfums, huiles conditionnées et essences en vrac.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function WholesaleShopPage() {
  return <WholesaleShopClient />;
}
