import { redirect } from 'next/navigation';

export default function LandlordContactPrivacyRedirect() {
  redirect('/settings?tab=contact-privacy');
}