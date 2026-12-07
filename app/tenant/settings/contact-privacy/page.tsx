import { redirect } from 'next/navigation';

export default function TenantContactPrivacyRedirect() {
  redirect('/settings?tab=contact-privacy');
}