import { PropertyDetailContent } from './property-detail-content';

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PropertyDetailContent propertyId={id} />;
}
