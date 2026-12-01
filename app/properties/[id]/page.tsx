'use client';

import { PropertyDetailContent } from './property-detail-content';
import { useParams } from 'next/navigation';

export default function PropertyPage() {
  const params = useParams();
  const id = params.id as string;
  return <PropertyDetailContent propertyId={id} />;
}
