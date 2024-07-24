import { format } from 'date-fns';
import { eq } from 'drizzle-orm';
import { CalendarIcon, ChevronsUpDown } from 'lucide-react';
import { notFound } from 'next/navigation';

import StructureModalButton from '@/components/modals/tournament/StructureModalButton';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import OPTReadOnlyField from '@/components/ui/OPTReadOnlyField';
import { db } from '@/db';
import { seriesTable, structuresTable, tournamentsTable } from '@/db/schema';
import { Tournament } from '@/types';

type ViewTournamentPageProps = {
  params: {
    tournamentId: string;
  };
};

interface TournamentDetails extends Tournament {
  series: string;
  structure: string;
}

export default async function ViewTournamentPage({
  params: { tournamentId },
}: ViewTournamentPageProps) {
  if (!tournamentId || isNaN(parseInt(tournamentId))) return notFound();

  const tournamentDetails = await fetchTournamentDetails();

  if (!tournamentDetails) {
    return <section className='text-lg'>Tournament details not found</section>;
  }

  return (
    <Collapsible className='flex flex-col items-stretch gap-8 my-4'>
      <CollapsibleTrigger asChild>
        <div className='flex justify-center items-center'>
          <h1 className='text-xl'>Tournament details</h1>
          <Button variant='ghost' className='p-2'>
            <ChevronsUpDown size={16} />
          </Button>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className='grid gap-2'>
          <div className='grid grid-cols-8 gap-4'>
            <OPTReadOnlyField label='Tournament name' className='col-span-4'>
              <Input
                defaultValue={tournamentDetails.name}
                readOnly
                title={tournamentDetails.name}
              />
            </OPTReadOnlyField>
            <OPTReadOnlyField label='Series' className='col-span-2'>
              <Input
                defaultValue={tournamentDetails.series}
                readOnly
                title={tournamentDetails.series}
              />
            </OPTReadOnlyField>
            <OPTReadOnlyField label='Date' className='col-span-2'>
              <div className='flex items-center'>
                <CalendarIcon className='mr-2 h-4 w-4 absolute mx-4' />
                <Input
                  className='pl-10'
                  defaultValue={
                    tournamentDetails.date
                      ? format(tournamentDetails.date, 'PPP p')
                      : 'No date'
                  }
                  readOnly
                />
              </div>
            </OPTReadOnlyField>
          </div>
          <div className='grid grid-cols-2 gap-4'>
            <OPTReadOnlyField label='Buy-in'>
              <Input
                defaultValue={tournamentDetails.buyIn}
                type='number'
                readOnly
              />
            </OPTReadOnlyField>
            <OPTReadOnlyField label='Starting stack'>
              <Input
                defaultValue={tournamentDetails.startingStack}
                type='number'
                step={1000}
                readOnly
              />
            </OPTReadOnlyField>
          </div>
          <div className='grid grid-cols-2 gap-4'>
            <OPTReadOnlyField label='Structure'>
              <div className='flex items-center gap-2'>
                <Input
                  className='flex-grow'
                  placeholder='Select structure'
                  defaultValue={tournamentDetails.structure ?? ''}
                  readOnly
                />
                <StructureModalButton
                  structureId={tournamentDetails.structureId}
                />
              </div>
            </OPTReadOnlyField>
            <div className='grid grid-cols-2 min-h-20'>
              <div className='space-y-2 flex flex-col justify-center items-center'>
                <div className='flex flex-col gap-1'>
                  <OPTReadOnlyField
                    label='Knockout tournament'
                    className='flex flex-row items-center space-x-3 space-y-0'>
                    <Checkbox disabled checked={tournamentDetails.knockout} />
                  </OPTReadOnlyField>
                  <OPTReadOnlyField
                    label='Progressive ?'
                    className='flex flex-row items-center space-x-3 space-y-0'>
                    <Checkbox
                      disabled
                      checked={tournamentDetails.progressiveKo}
                    />
                  </OPTReadOnlyField>
                </div>
              </div>
              <OPTReadOnlyField label='Bounty'>
                <Input
                  defaultValue={tournamentDetails.knockoutBounty}
                  type='number'
                  readOnly
                />
              </OPTReadOnlyField>
            </div>
          </div>
          <div className='grid grid-cols-4 gap-4'>
            <OPTReadOnlyField label='Table size'>
              <Input
                defaultValue={tournamentDetails.tableSize}
                type='number'
                readOnly
              />
            </OPTReadOnlyField>
            <OPTReadOnlyField label='Final table size'>
              <Input
                defaultValue={tournamentDetails.finalTableSize}
                type='number'
                readOnly
              />
            </OPTReadOnlyField>
            <OPTReadOnlyField label='Minimum players per table'>
              <Input
                defaultValue={tournamentDetails.minTableSize}
                type='number'
                readOnly
              />
            </OPTReadOnlyField>
            <OPTReadOnlyField label='Maximum players' sup='(0 for unlimited)'>
              <Input
                defaultValue={tournamentDetails.maxPlayers}
                type='number'
                readOnly
              />
            </OPTReadOnlyField>
          </div>
          <div className='grid grid-cols-5 min-h-20 gap-4'>
            <div className='grid grid-cols-2 col-span-2'>
              <div className='space-y-2 flex flex-col justify-center items-center'>
                <OPTReadOnlyField
                  label='Re-entry allowed'
                  className='flex flex-row items-center space-x-3 space-y-0'>
                  <Checkbox checked={tournamentDetails.canReentry} disabled />
                </OPTReadOnlyField>
              </div>
              <OPTReadOnlyField label='Re-entry end' sup='(number of levels)'>
                <Input
                  defaultValue={tournamentDetails.reentryEnd ?? 0}
                  type='number'
                  readOnly
                />
              </OPTReadOnlyField>
            </div>
            <div className='grid grid-cols-2 col-span-2'>
              <div className='space-y-2 flex flex-col justify-center items-center'>
                <OPTReadOnlyField
                  label='Late registration'
                  className='flex flex-row items-center space-x-3 space-y-0'>
                  <Checkbox checked={tournamentDetails.canLateReg} disabled />
                </OPTReadOnlyField>
              </div>
              <OPTReadOnlyField label='Late reg end' sup='(number of levels)'>
                <Input
                  defaultValue={tournamentDetails.lateRegEnd ?? 0}
                  type='number'
                  readOnly
                />
              </OPTReadOnlyField>
            </div>
            <OPTReadOnlyField label='Variant'>
              <Input
                placeholder='Select variant'
                defaultValue={tournamentDetails.variant}
                readOnly
              />
            </OPTReadOnlyField>
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );

  async function fetchTournamentDetails(): Promise<TournamentDetails | null> {
    try {
      const [tournament] = await db
        .select({
          id: tournamentsTable.id,
          name: tournamentsTable.name,
          date: tournamentsTable.date,
          buyIn: tournamentsTable.buyIn,
          startingStack: tournamentsTable.startingStack,
          knockout: tournamentsTable.knockout,
          progressiveKo: tournamentsTable.progressiveKo,
          knockoutBounty: tournamentsTable.knockoutBounty,
          tableSize: tournamentsTable.tableSize,
          finalTableSize: tournamentsTable.finalTableSize,
          minTableSize: tournamentsTable.minTableSize,
          maxPlayers: tournamentsTable.maxPlayers,
          canReentry: tournamentsTable.canReentry,
          reentryEnd: tournamentsTable.reentryEnd,
          canLateReg: tournamentsTable.canLateReg,
          lateRegEnd: tournamentsTable.lateRegEnd,
          variant: tournamentsTable.variant,
          seriesId: tournamentsTable.seriesId,
          structureId: tournamentsTable.structureId,
          series: seriesTable.name,
          structure: structuresTable.name,
        })
        .from(tournamentsTable)
        .innerJoin(seriesTable, eq(tournamentsTable.seriesId, seriesTable.id))
        .innerJoin(
          structuresTable,
          eq(tournamentsTable.structureId, structuresTable.id)
        )
        .where(eq(tournamentsTable.id, parseInt(tournamentId)));
      return tournament;
    } catch (e) {
      console.error(e);
      return null;
    }
  }
}
