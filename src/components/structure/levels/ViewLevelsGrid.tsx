'use client';

import { readOnlyColumns } from '@/components/structure/levels/Columns';
import { ReadOnlyDataTable } from '@/components/ReadOnlyDataTable';
import { Level } from '@/types';

export default function ViewLevelsGrid({ data }: { data: Level[] }) {
  return <ReadOnlyDataTable columns={readOnlyColumns} data={data} />;
}
