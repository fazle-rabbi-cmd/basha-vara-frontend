'use client';

import { useEffect, memo, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useRouter } from 'next/navigation';

interface Property {
  id: string;
  title: string;
  address: string;
  area: string;
  rent: number;
  bedrooms: number;
  bathrooms: number;
  size?: number;
  photos: Array<{ url: string; isPrimary: boolean }>;
  lat?: number;
  lng?: number;
}

interface PropertyMapProps {
  properties: Property[];
  center?: [number, number];
  zoom?: number;
  height?: string;
}

// Format rent amount as short format (e.g., ৳25k for 25000)
const formatRentShort = (rent: number): string => {
  if (rent >= 1000) {
    return `৳${Math.round(rent / 1000)}k`;
  }
  return `৳${rent}`;
};

// Format rent amount with commas (e.g., ৳25,000)
const formatRentFull = (rent: number): string => {
  return `৳${rent.toLocaleString()}`;
};

// Create custom price pill marker icon
const createPricePillIcon = (rent: number, isSelected: boolean): L.DivIcon => {
  const priceText = formatRentShort(rent);
  const bgColor = isSelected ? '#0F766E' : '#FFFFFF';
  const textColor = isSelected ? '#FFFFFF' : '#111827';
  const scale = isSelected ? 'scale(1.1)' : 'scale(1)';
  const zIndex = isSelected ? 1000 : 1;
  const border = isSelected ? 'none' : '1px solid #e5e7eb';

  const htmlString = `<div style="background-color: ${bgColor}; color: ${textColor}; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 700; border: ${border}; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06); transform: ${scale}; z-index: ${zIndex}; white-space: nowrap; transition: all 0.2s ease;">${priceText}</div>`;

  return L.divIcon({
    className: 'custom-price-pill',
    html: htmlString,
    iconSize: [60, 28],
    iconAnchor: [30, 14],
  });
};

interface MapBoundsControllerProps {
  properties: Property[];
}

const MapBoundsController = memo(function MapBoundsController({ properties }: MapBoundsControllerProps) {
  const map = useMap();

  useEffect(() => {
    const propertiesWithLocation = properties.filter(
      (property) => Number.isFinite(property.lat) && Number.isFinite(property.lng),
    );

    if (propertiesWithLocation.length === 0) return;

    if (propertiesWithLocation.length === 1) {
      const lat = propertiesWithLocation[0].lat!;
      const lng = propertiesWithLocation[0].lng!;
      map.setView([lat, lng], 15);
    } else {
      const bounds = L.latLngBounds(
        propertiesWithLocation.map((p) => [p.lat!, p.lng!] as [number, number]),
      );
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [map, properties]);

  return null;
});

interface PropertyMarkerProps {
  property: Property;
  isSelected: boolean;
  onClick: (property: Property) => void;
}

const PropertyMarker = memo(function PropertyMarker({ property, isSelected, onClick }: PropertyMarkerProps) {
  const icon = createPricePillIcon(property.rent, isSelected);

  const handleClick = () => {
    onClick(property);
  };

  return (
    <Marker
      position={[property.lat!, property.lng!]}
      icon={icon}
      eventHandlers={{
        click: handleClick,
      }}
    />
  );
});

interface PropertyPreviewCardProps {
  property: Property;
  onClose: () => void;
  onNavigate: () => void;
}

const PropertyPreviewCard = memo(function PropertyPreviewCard({ property, onClose, onNavigate }: PropertyPreviewCardProps) {
  const primaryPhoto = property.photos.find((p) => p.isPrimary) || property.photos[0];

  return (
    <div className="absolute bottom-4 left-4 right-4 z-[1000] bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
      <div className="flex">
        <div
          className="w-24 h-24 flex-shrink-0 bg-gray-100 bg-cover bg-center"
          style={{
            backgroundImage: primaryPhoto ? `url(${primaryPhoto.url})` : undefined,
          }}
        />
        <div className="flex-1 p-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="font-bold text-gray-900 text-sm">
                {formatRentFull(property.rent)} <span className="font-normal text-gray-500">/ month</span>
              </div>
              <div className="text-xs text-gray-900 font-medium truncate mt-0.5">{property.title}</div>
              <div className="text-xs text-gray-500 truncate">{property.area}</div>
              <div className="text-xs text-gray-600 mt-1">
                {property.bedrooms} Beds · {property.bathrooms} Baths
                {property.size && ` · ${property.size} sqft`}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
              aria-label="Close"
            >
              ×
            </button>
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onNavigate}
        className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors"
      >
        View Details
      </button>
    </div>
  );
});

export const PropertyMap = memo(function PropertyMap({
  properties = [],
  center,
  zoom = 13,
  height = '400px',
}: PropertyMapProps) {
  const router = useRouter();
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);

  const propertiesWithLocation = (properties || []).filter(
    (property) => Number.isFinite(property.lat) && Number.isFinite(property.lng),
  );

  const mapCenter = center || (propertiesWithLocation.length > 0
    ? [propertiesWithLocation[0].lat!, propertiesWithLocation[0].lng!]
    : [23.8103, 90.4125]);

  const handleMarkerClick = (property: Property) => {
    setSelectedProperty(property);
  };

  const handleMapClick = () => {
    setSelectedProperty(null);
  };

  const handleClosePreview = () => {
    setSelectedProperty(null);
  };

  const handleNavigateToProperty = () => {
    if (selectedProperty) {
      router.push(`/property-detail?id=${selectedProperty.id}`);
    }
  };

  if (propertiesWithLocation.length === 0) {
    return (
      <div style={{ height, width: '100%' }} className="bg-muted rounded-lg flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Location not available</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg overflow-hidden relative z-0" style={{ height, width: '100%' }}>
      <MapContainer
        center={mapCenter}
        zoom={zoom}
        style={{ height: '100%', width: '100%', zIndex: 0 }}
        onClick={handleMapClick}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapBoundsController properties={propertiesWithLocation} />

        {propertiesWithLocation.map((property) => (
          <PropertyMarker
            key={property.id}
            property={property}
            isSelected={selectedProperty?.id === property.id}
            onClick={handleMarkerClick}
          />
        ))}
      </MapContainer>

      {selectedProperty && (
        <PropertyPreviewCard
          property={selectedProperty}
          onClose={handleClosePreview}
          onNavigate={handleNavigateToProperty}
        />
      )}
    </div>
  );
});
