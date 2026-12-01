import { PageLayout } from '@/components/layout/page-layout';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function PropertyDetailLoading() {
  return (
    <PageLayout>
      <div className="w-full max-w-full overflow-x-hidden">
        <div className="container mx-auto px-4 py-6 sm:py-8">
          <div className="mb-6">
            <Skeleton variant="text" className="h-5 w-1/2 sm:w-1/4" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
            <div className="lg:col-span-2 space-y-6 min-w-0">
              <Card>
                <CardContent className="p-0">
                  <Skeleton variant="rectangular" className="w-full h-64 sm:h-96" />
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 sm:p-6 space-y-6">
                  <Skeleton variant="text" className="h-8 w-3/4" />
                  <Skeleton variant="text" className="h-4 w-1/2" />
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="text-center p-4 bg-muted rounded-lg">
                        <Skeleton variant="circular" className="h-6 w-6 mx-auto mb-2" />
                        <Skeleton variant="text" className="h-6 w-8 mx-auto" />
                        <Skeleton variant="text" className="h-4 w-16 mx-auto" />
                      </div>
                    ))}
                  </div>
                  <Skeleton variant="text" className="h-5 w-1/4" />
                  <Skeleton variant="text" className="h-4 w-full" />
                  <Skeleton variant="text" className="h-4 w-full" />
                  <Skeleton variant="text" className="h-4 w-3/4" />
                </CardContent>
              </Card>
            </div>
            <div className="space-y-6">
              <Card>
                <CardContent className="p-6 space-y-4">
                  <Skeleton variant="text" className="h-8 w-1/2" />
                  <Skeleton variant="text" className="h-4 w-1/4" />
                  <Skeleton variant="rectangular" className="h-10 w-full" />
                  <Skeleton variant="rectangular" className="h-10 w-full" />
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}
