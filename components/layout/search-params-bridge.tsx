'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

function SearchParamsReporter({ onChange }: { onChange: (queryString: string) => void }) {
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  useEffect(() => {
    onChange(queryString);
  }, [queryString, onChange]);

  return null;
}

export function SearchParamsBridge({ onChange }: { onChange: (queryString: string) => void }) {
  return (
    <Suspense fallback={null}>
      <SearchParamsReporter onChange={onChange} />
    </Suspense>
  );
}
