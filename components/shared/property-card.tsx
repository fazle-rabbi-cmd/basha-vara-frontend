'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Bed, Bath, Maximize, Heart, ImageOff, Camera, Pencil, Eye, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { PropertyStatusPill } from '@/components/shared/property-status-pill';
import { formatCurrency } from '@/lib/utils';
import { useState, memo } from 'react';
import { usePlatform } from '@/lib/platform/platform-context';
import { useFavourites } from '@/features/favourites/favourite-context';
import { useAuth } from '@/features/auth/auth-context';

interface PropertyCardProps {
  property: {
    id: string;
    title: string;
    area: string;
    bedrooms: number;
    bathrooms: number;
    size?: number;
    rent: number;
    status: string;
    photos: Array<{ url: string; isPrimary?: boolean }>;
    isVerified?: boolean;
  };
  onToggleFavourite?: (propertyId: string) => void;
  showFavouriteButton?: boolean;
  isFavourited?: boolean;
  onEdit?: (id: string) => void;
}

export const PropertyCard = memo(function PropertyCard({
  property,
  onToggleFavourite,
  showFavouriteButton = true,
  isFavourited: propIsFavourited,
  onEdit,
}: PropertyCardProps) {
  const { triggerHaptic } = usePlatform();
  const { user } = useAuth();
  const { toggleFavourite, isFavourited: contextIsFavourited } = useFavourites();
  const primaryPhoto = property.photos.find((p) => p.isPrimary) || property.photos[0];
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const hasPhoto = !!primaryPhoto?.url && !imageError;
  const photoCount = property.photos.length;

  const isLandlordView = !!onEdit;
  const detailsHref = `/property-detail?id=${property.id}`;

  const isFavourited = propIsFavourited !== undefined ? propIsFavourited : contextIsFavourited(property.id);

  const handleFavouriteClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    triggerHaptic();
    if (onToggleFavourite) {
      onToggleFavourite(property.id);
    } else if (user?.role === 'tenant') {
      await toggleFavourite(property.id);
    }
  };

  return (
    <Card className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm transition-all duration-300 hover:shadow-xl hover:border-teal-500/40 hover:-translate-y-1 active:scale-[0.99] focus-within:ring-2 focus-within:ring-primary/40">
      {/* Media Container */}
      <div className="relative aspect-[16/11] w-full overflow-hidden bg-muted">
        {hasPhoto ? (
          <>
            <Image
              src={primaryPhoto.url}
              alt={property.title}
              fill
              className={`object-cover transition-all duration-700 ease-out group-hover:scale-105 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageError(true)}
            />
            {/* Bottom gradient for better text contrast */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageOff className="h-10 w-10 stroke-[1.5]" />
            <span className="text-xs font-medium">No photo available</span>
          </div>
        )}

        {/* Photo count pill - bottom right, more visible */}
        {hasPhoto && photoCount > 1 && (
          <span className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md shadow-md">
            <Camera className="h-3 w-3" aria-hidden="true" />
            {photoCount}
          </span>
        )}
      </div>

      {/* Content */}
      <CardContent className="flex flex-1 flex-col p-4 sm:p-5">
        {/* Price & Status Row */}
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-extrabold tracking-tight text-teal-600 dark:text-teal-400">
              {formatCurrency(property.rent)}
            </span>
            <span className="text-xs font-medium text-muted-foreground">/ month</span>
          </div>
          {/* Status Badge - moved to content area for better visibility */}
          <PropertyStatusPill status={property.status} />
        </div>

        {/* Title */}
        <h3 className="min-w-0 text-base font-bold leading-snug text-foreground">
          {isLandlordView ? (
            <span className="line-clamp-1">{property.title}</span>
          ) : (
            <Link
              href={detailsHref}
              className="line-clamp-1 hover:text-primary transition-colors focus:outline-none after:absolute after:inset-0 after:z-0 after:content-['']"
            >
              {property.title}
            </Link>
          )}
        </h3>

        {/* Location */}
        <div className="mt-1.5 flex min-w-0 items-center text-xs font-medium text-muted-foreground">
          <MapPin className="mr-1 h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          <span className="truncate">{property.area}</span>
        </div>

        {/* Specs Pill Rail */}
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/70 pt-3 text-xs">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Bed className="h-4 w-4 shrink-0 text-muted-foreground/80" aria-hidden="true" />
            <span className="truncate">
              <strong className="font-semibold text-foreground">{property.bedrooms}</strong> Beds
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Bath className="h-4 w-4 shrink-0 text-muted-foreground/80" aria-hidden="true" />
            <span className="truncate">
              <strong className="font-semibold text-foreground">{property.bathrooms}</strong> Baths
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <Maximize className="h-4 w-4 shrink-0 text-muted-foreground/80" aria-hidden="true" />
            <span className="truncate">
              {property.size ? (
                <>
                  <strong className="font-semibold text-foreground">{property.size}</strong> sqft
                </>
              ) : (
                'N/A'
              )}
            </span>
          </div>
        </div>

        {/* Favourite Button - moved to bottom for clean design, only for logged-in tenants */}
        {!isLandlordView && showFavouriteButton && user?.role === 'tenant' && (
          <div className="mt-4">
            <Button
              type="button"
              variant={isFavourited ? 'default' : 'outline'}
              size="sm"
              className="w-full h-9 rounded-xl"
              onClick={handleFavouriteClick}
            >
              <Heart
                className={`mr-1.5 h-4 w-4 transition-colors ${
                  isFavourited ? 'fill-rose-500 text-rose-500' : ''
                }`}
              />
              {isFavourited ? 'Saved' : 'Save'}
            </Button>
          </div>
        )}

        {/* Landlord Actions */}
        {isLandlordView && (
          <div className="mt-4 grid grid-cols-2 gap-2 relative z-10">
            <Button variant="outline" size="sm" className="h-9 rounded-xl" asChild>
              <Link href={detailsHref}>
                <Eye className="mr-1.5 h-3.5 w-3.5" />
                View
              </Link>
            </Button>
            <Button variant="secondary" size="sm" className="h-9 rounded-xl" onClick={() => onEdit?.(property.id)}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
});