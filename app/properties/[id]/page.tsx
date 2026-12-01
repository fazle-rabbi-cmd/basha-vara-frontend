'use client';

import { PropertyDetailContent } from './property-detail-content';
import { useParams } from 'next/navigation';

// Generate static params for static export
export async function generateStaticParams() {
  return [{ id: 'placeholder' }];
}

export default function PropertyPage() {
  const params = useParams();
  const id = params.id as string;
  return <PropertyDetailContent propertyId={id} />;
}
