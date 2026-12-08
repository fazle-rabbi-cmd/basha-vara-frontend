import { redirect } from 'next/navigation';

export default function TenantProfileRedirect() {
  redirect('/settings?tab=profile');
}