'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar, Clock, MapPin, Video, Users, CheckCircle2, X, MessageSquare, Lock, Shield, Pencil, ExternalLink } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { cn } from '@/lib/utils';
import type { VisitRequest } from '@/types';

interface VisitTimelineProps {
  visits: Array<VisitRequest & { property?: any }>;
  onMessageLandlord?: (landlordId: string, propertyId: string) => void;
  onVideoCall?: (visitId: string) => void;
  onTokenHold?: (visit: any) => void;
  onCheckIn?: (visit: any) => void;
  onEdit?: (visit: VisitRequest) => void;
  onCancel?: (visitId: string) => void;
  onApply?: (visit: any) => void;
  onViewProperty?: (propertyId: string) => void;
}

export function VisitTimeline({
  visits,
  onMessageLandlord,
  onVideoCall,
  onTokenHold,
  onCheckIn,
  onEdit,
  onCancel,
  onApply,
  onViewProperty,
}: VisitTimelineProps) {
  const groupedVisits = visits.reduce((acc, visit) => {
    const dateKey = new Date(visit.requestedDate).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(visit);
    return acc;
  }, {} as Record<string, typeof visits>);

  return (
    <div className="space-y-6">
      {Object.entries(groupedVisits).map(([month, monthVisits]) => (
        <div key={month}>
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" />
            {month}
          </h3>
          <div className="space-y-4">
            {monthVisits.map((visit) => (
              <Card key={visit.id} className="rounded-xl border-border/70 shadow-sm overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                    <div className="flex-shrink-0 flex flex-col items-center gap-1">
                      <div
                        className={cn(
                          'flex h-10 w-10 items-center justify-center rounded-full border-2',
                          visit.status?.toLowerCase() === 'completed'
                            ? 'border-success bg-success/10 text-success'
                            : visit.status?.toLowerCase() === 'accepted'
                              ? 'border-primary bg-primary/10 text-primary'
                              : visit.status?.toLowerCase() === 'cancelled' || visit.status?.toLowerCase() === 'declined'
                                ? 'border-error bg-error/10 text-error'
                                : 'border-border bg-muted text-muted-foreground',
                        )}
                      >
                        {visit.visitType === 'VIDEO_CALL' ? (
                          <Video className="h-5 w-5" />
                        ) : (
                          <Users className="h-5 w-5" />
                        )}
                      </div>
                      <Badge variant={getStatusBadgeVariant(visit.status)} className="text-xs">
                        {visit.status.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                      </Badge>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <h4 className="font-semibold text-foreground text-sm leading-tight mb-1">
                            {visit.property?.title || 'Rental Property'}
                          </h4>
                          <p className="text-xs text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {visit.property?.area || 'Area not specified'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground mb-3">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-primary" />
                          {formatDate(visit.requestedDate)}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          {visit.requestedTime}
                        </div>
                        {visit.visitType === 'IN_PERSON' && (
                          <div className="flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5" />
                            {visit.guestCount || 1} guest(s)
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(visit.status?.toLowerCase() === 'completed' || visit.visitVerifiedAt) && onApply && (
                          <Button size="sm" onClick={() => onApply(visit)} className="bg-success hover:bg-success/90 text-white">
                            <CheckCircle2 className="mr-1 h-3.5 w-3.5" /> Apply
                          </Button>
                        )}
                        {visit.property?.landlord && onMessageLandlord && (
                          <Button variant="ghost" size="sm" onClick={() => onMessageLandlord(visit.property.landlord.id, visit.propertyId)}>
                            <MessageSquare className="mr-1 h-3.5 w-3.5" /> Message
                          </Button>
                        )}
                        {visit.status?.toLowerCase() === 'accepted' && visit.visitType === 'VIDEO_CALL' && onVideoCall && (
                          <Button variant="outline" size="sm" onClick={() => onVideoCall(visit.id)}>
                            <Video className="mr-1 h-3.5 w-3.5" /> Call
                          </Button>
                        )}
                        {visit.status?.toLowerCase() === 'accepted' && !visit.tokenHoldAmount && onTokenHold && (
                          <Button variant="outline" size="sm" onClick={() => onTokenHold(visit)}>
                            <Lock className="mr-1 h-3.5 w-3.5" /> Token
                          </Button>
                        )}
                        {visit.status?.toLowerCase() === 'accepted' && !visit.visitVerifiedAt && onCheckIn && (
                          <Button size="sm" onClick={() => onCheckIn(visit)}>
                            <Shield className="mr-1 h-3.5 w-3.5" /> Check-in
                          </Button>
                        )}
                        {visit.status?.toLowerCase() === 'pending' && onEdit && (
                          <Button variant="outline" size="sm" onClick={() => onEdit(visit)}>
                            <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                          </Button>
                        )}
                        {(visit.status?.toLowerCase() === 'pending' || visit.status?.toLowerCase() === 'accepted') && onCancel && (
                          <Button variant="ghost" size="sm" onClick={() => onCancel(visit.id)}>
                            <X className="mr-1 h-3.5 w-3.5" /> Cancel
                          </Button>
                        )}
                        {onViewProperty && (
                          <Button variant="ghost" size="icon" asChild onClick={() => onViewProperty(visit.propertyId)}>
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
