import type { Metadata } from 'next';
import { PublicCustomerServiceView } from '@/components/customer-service/PublicCustomerServiceView';

export const metadata: Metadata = {
  title: 'Contact Us | Toentoen',
  description:
    'Hubungi tim Toentoen untuk pertanyaan umum, kemitraan merchant, dan bantuan pengguna.',
};

export default function ContactUsPage() {
  return <PublicCustomerServiceView />;
}
