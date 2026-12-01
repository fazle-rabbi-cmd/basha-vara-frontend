import { PropertyDetailContent } from './property-detail-content';

// Generate static params for static export
export async function generateStaticParams() {
  return [{ id: 'placeholder' }];
}

export const dynamic = 'force-dynamic';

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PropertyDetailContent propertyId={id} />;
}
