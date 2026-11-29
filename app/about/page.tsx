'use client';

import { PageLayout } from '@/components/layout/page-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2, Shield, Users, Target } from 'lucide-react';
import { useTranslations } from '@/i18n';

export default function AboutPage() {
  const t = useTranslations();
  return (
    <PageLayout>
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-primary text-primary-foreground mx-auto mb-6">
              <Building2 className="h-10 w-10" />
            </div>
            <h1 className="text-4xl font-bold text-foreground mb-4">{t.common.footer.aboutTitle}</h1>
            <p className="text-xl text-muted-foreground">
              {t.common.footer.tagline}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Target className="h-6 w-6 mr-2 text-primary" />
                  {t.common.footer.ourMission}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  {t.common.footer.missionDesc}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Shield className="h-6 w-6 mr-2 text-primary" />
                  {t.common.footer.ourValues}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-muted-foreground">
                  <li>• {t.common.footer.value1}</li>
                  <li>• {t.common.footer.value2}</li>
                  <li>• {t.common.footer.value3}</li>
                  <li>• {t.common.footer.value4}</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Users className="h-6 w-6 mr-2 text-primary" />
                  {t.common.footer.forTenants}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  {t.common.footer.forTenantsDesc}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Building2 className="h-6 w-6 mr-2 text-primary" />
                  {t.common.footer.forLandlords}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  {t.common.footer.forLandlordsDesc}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-8 text-center">
              <h2 className="text-2xl font-bold text-foreground mb-4">
                {t.common.footer.builtForBangladesh}
              </h2>
              <p className="text-muted-foreground mb-6">
                {t.common.footer.builtForBangladeshDesc}
              </p>
              <p className="text-sm text-muted-foreground">
                {t.common.footer.prototypeNote}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageLayout>
  );
}
