'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X, Check, MapPin, DollarSign, Home, Layers, Users, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Property } from '@/types';
import { formatCurrency } from '@/lib/utils';

interface PropertyComparisonProps {
  properties: Property[];
  onClose: () => void;
}

export function PropertyComparison({ properties, onClose }: PropertyComparisonProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 3)
    );
  };

  const selectedProperties = properties.filter((p) => selectedIds.includes(p.id));

  if (selectedProperties.length === 0) {
    return null;
  }

  const comparisonFeatures = [
    {
      key: 'type',
      label: 'Property Type',
      icon: Home,
      getValue: (p: Property) => p.type || 'Apartment',
    },
    {
      key: 'area',
      label: 'Area',
      icon: MapPin,
      getValue: (p: Property) => p.area || 'Not specified',
    },
    {
      key: 'rent',
      label: 'Monthly Rent',
      icon: DollarSign,
      getValue: (p: Property) => formatCurrency(p.rent || 0),
    },
    {
      key: 'deposit',
      label: 'Deposit',
      icon: DollarSign,
      getValue: (p: Property) => formatCurrency(p.deposit || 0),
    },
    {
      key: 'bedrooms',
      label: 'Bedrooms',
      icon: Layers,
      getValue: (p: Property) => p.bedrooms?.toString() || '-',
    },
    {
      key: 'bathrooms',
      label: 'Bathrooms',
      icon: Layers,
      getValue: (p: Property) => p.bathrooms?.toString() || '-',
    },
    {
      key: 'size',
      label: 'Size (sqft)',
      icon: Home,
      getValue: (p: Property) => p.sizeSqft?.toString() || '-',
    },
    {
      key: 'availableFrom',
      label: 'Available From',
      icon: Calendar,
      getValue: (p: Property) => p.availableFrom ? new Date(p.availableFrom).toLocaleDateString() : 'Immediately',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col rounded-xl shadow-lg">
        <CardHeader className="border-b border-border/70 flex-shrink-0">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold leading-tight">Compare Properties</CardTitle>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-auto p-6">
          <div className="grid gap-6" style={{ gridTemplateColumns: `repeat(${selectedProperties.length}, minmax(0, 1fr))` }}>
            {selectedProperties.map((property) => (
              <div key={property.id} className="flex flex-col">
                <div className="mb-4 p-3 bg-muted rounded-lg">
                  <h3 className="font-semibold text-foreground text-sm leading-tight mb-1 line-clamp-2">
                    {property.title}
                  </h3>
                  <p className="text-xs text-muted-foreground line-clamp-1">{property.address}</p>
                </div>
                <div className="space-y-3 flex-1">
                  {comparisonFeatures.map((feature) => {
                    const Icon = feature.icon;
                    const value = feature.getValue(property);
                    return (
                      <div key={feature.key} className="flex items-start gap-2 text-sm">
                        <Icon className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-muted-foreground mb-0.5">{feature.label}</p>
                          <p className="font-medium text-foreground leading-tight">{value}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface CompareToggleProps {
  isSelected: boolean;
  onToggle: () => void;
  count?: number;
}

export function CompareToggle({ isSelected, onToggle, count }: CompareToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn(
        'absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all duration-200 ease-out motion-reduce:transition-none',
        isSelected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-background bg-background/80 text-foreground hover:border-primary',
      )}
      aria-label={isSelected ? 'Remove from comparison' : 'Add to comparison'}
    >
      {isSelected ? <Check className="h-4 w-4" /> : <Users className="h-4 w-4" />}
      {count !== undefined && count > 0 && (
        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
          {count}
        </span>
      )}
    </button>
  );
}
