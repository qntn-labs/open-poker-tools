'use client';

import { getStructureData } from '@/app/actions/structure';
import TableSkeleton from '@/components/TableSkeleton';
import { useQuery } from '@tanstack/react-query';
import { readOnlyColumns } from '@/components/structure/levels/Columns';
import { ReadOnlyDataTable } from '@/components/ReadOnlyDataTable';
import { notFound } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';

export default function ViewStructurePage({
  params,
}: {
  params: { structureId: string };
}) {
  const structureId = parseInt(params.structureId);
  const { status, data, error, isFetching } = useQuery({
    queryKey: [`structure_${structureId}`],
    queryFn: () => getStructureData(structureId),
  });

  if (isFetching) {
    return (
      <section className='flex flex-col items-center text-center mt-8 gap-6'>
        <div className='h-8 w-48 flex gap-4 items-center justify-center'>
          <Skeleton className='w-20 h-6' />
          <Skeleton className='w-16 h-6' />
          <Skeleton className='w-12 h-6' />
        </div>
        <TableSkeleton colsCount={readOnlyColumns.length} />
      </section>
    );
  }

  if (status === 'error') {
    return <div>Error: {error.message}</div>;
  }

  if (!data) {
    notFound();
  }

  return (
    <section className='flex flex-col items-stretch text-center mt-8 gap-6 mb-4'>
      <h1 className='text-2xl'>{data!.name}</h1>
      <ReadOnlyDataTable columns={readOnlyColumns} data={data!.levels} />
    </section>
  );
}
