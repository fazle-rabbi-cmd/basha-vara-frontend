'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FileText, MapPin, Calendar, DollarSign, Upload, X, MessageSquare, CreditCard, FileSignature, Pencil, CheckCircle2, ExternalLink } from 'lucide-react';
import { formatDate, formatCurrency } from '@/lib/utils';
import { getStatusBadgeVariant } from '@/lib/status-utils';
import { cn } from '@/lib/utils';
import type { RentalApplication } from '@/types';

interface ApplicationPipelineProps {
  applications: Array<RentalApplication & { property?: any }>;
  onMessageLandlord?: (landlordId: string, propertyId: string) => void;
  onDocs?: () => void;
  onEdit?: (application: RentalApplication) => void;
  onWithdraw?: (applicationId: string) => void;
  onLease?: (application: any) => void;
  onDeposit?: (application: any) => void;
  onViewProperty?: (propertyId: string) => void;
}

const pipelineStages = [
  { id: 'submitted', label: 'Submitted', color: 'bg-blue-500' },
  { id: 'under_review', label: 'Under Review', color: 'bg-amber-500' },
  { id: 'shortlisted', label: 'Shortlisted', color: 'bg-purple-500' },
  { id: 'selected', label: 'Selected', color: 'bg-success' },
  { id: 'rejected', label: 'Rejected', color: 'bg-error' },
  { id: 'withdrawn', label: 'Withdrawn', color: 'bg-muted-foreground' },
] as const;

export function ApplicationPipeline({
  applications,
  onMessageLandlord,
  onDocs,
  onEdit,
  onWithdraw,
  onLease,
  onDeposit,
  onViewProperty,
}: ApplicationPipelineProps) {
  const groupedApplications = applications.reduce((acc, app) => {
    const stage = pipelineStages.find((s) => s.id === app.status?.toLowerCase()) || pipelineStages[0];
    if (!acc[stage.id]) acc[stage.id] = [];
    acc[stage.id].push(app);
    return acc;
  }, {} as Record<string, typeof applications>);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
      {pipelineStages.map((stage) => {
        const stageApps = groupedApplications[stage.id] || [];
        return (
          <div key={stage.id} className="flex flex-col">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border/70">
              <div className={cn('h-2 w-2 rounded-full', stage.color)} />
              <h3 className="text-sm font-semibold text-foreground">{stage.label}</h3>
              <Badge variant="outline" className="ml-auto text-xs">
                {stageApps.length}
              </Badge>
            </div>
            <div className="space-y-3 flex-1">
              {stageApps.map((app) => (
                <Card key={app.id} className="rounded-lg border-border/70 shadow-sm">
                  <CardContent className="p-3">
                    <div className="mb-2">
                      <h4 className="font-semibold text-foreground text-xs leading-tight mb-1 line-clamp-2">
                        {app.property?.title || 'Rental Property'}
                      </h4>
                      <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                        <MapPin className="h-2.5 w-2.5" />
                        {app.property?.area || 'Area not specified'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground mb-2">
                      <DollarSign className="h-3 w-3" />
                      {formatCurrency(app.property?.rent || 0)} / mo
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {app.verifiedVisitId && (
                        <Badge variant="outline" className="text-[10px] border-success/30 bg-success/10 text-success">
                          <CheckCircle2 className="mr-0.5 h-2.5 w-2.5" />Verified
                        </Badge>
                      )}
                      {app.property?.landlord && onMessageLandlord && (
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onMessageLandlord(app.property!.landlord!.id, app.propertyId)}>
                          <MessageSquare className="h-3 w-3" />
                        </Button>
                      )}
                      {(app.status?.toLowerCase() === 'submitted' || app.status?.toLowerCase() === 'under_review') && onDocs && (
                        <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={onDocs}>
                          <Upload className="mr-0.5 h-2.5 w-2.5" />Docs
                        </Button>
                      )}
                      {app.status?.toLowerCase() === 'submitted' && onEdit && (
                        <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={() => onEdit(app)}>
                          <Pencil className="mr-0.5 h-2.5 w-2.5" />Edit
                        </Button>
                      )}
                      {(app.status?.toLowerCase() === 'submitted' || app.status?.toLowerCase() === 'under_review' || app.status?.toLowerCase() === 'shortlisted') && onWithdraw && (
                        <Button variant="ghost" size="sm" className="h-6 text-[10px] px-2" onClick={() => onWithdraw(app.id)}>
                          <X className="mr-0.5 h-2.5 w-2.5" />Withdraw
                        </Button>
                      )}
                      {app.status?.toLowerCase() === 'selected' && (
                        <>
                          {onLease && (
                            <Button size="sm" className="h-6 text-[10px] px-2" onClick={() => onLease(app)}>
                              <FileSignature className="mr-0.5 h-2.5 w-2.5" />Lease
                            </Button>
                          )}
                          {onDeposit && (
                            <Button variant="outline" size="sm" className="h-6 text-[10px] px-2" onClick={() => onDeposit(app)}>
                              <CreditCard className="mr-0.5 h-2.5 w-2.5" />Deposit
                            </Button>
                          )}
                        </>
                      )}
                      {onViewProperty && (
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => onViewProperty(app.propertyId)}>
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
              {stageApps.length === 0 && (
                <div className="text-center py-4 text-xs text-muted-foreground">No applications</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
