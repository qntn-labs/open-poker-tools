'use client';

import { format } from 'date-fns';
import { CalendarIcon, ChevronsUpDown } from 'lucide-react';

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
import { Tournament, TournamentInfo } from '@/types';

interface TournamentDetails extends Tournament {
  series: string;
  structure: string;
}

export default function TournamentDetails({
  tournament,
}: {
  tournament: TournamentInfo;
}) {
  if (!tournament) {
    return <section className='text-lg'>Tournament details not found</section>;
  }

  return (
    <section>
      <Collapsible
        className='flex flex-col items-stretch gap-8 my-4'
        defaultOpen={true}>
        <CollapsibleTrigger asChild>
          <div className='flex justify-center items-center'>
            <h1 className='text-xl'>Tournament details</h1>
            {/* spacer */}
            <div className='w-2'></div>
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
                  defaultValue={tournament.name}
                  readOnly
                  title={tournament.name}
                />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Series' className='col-span-2'>
                <Input
                  defaultValue={tournament.series ?? 'No series'}
                  readOnly
                  title={tournament.series ?? 'No series'}
                />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Date' className='col-span-2'>
                <div className='flex items-center'>
                  <CalendarIcon className='mr-2 h-4 w-4 absolute mx-4' />
                  <Input
                    className='pl-10'
                    defaultValue={
                      tournament.date
                        ? format(tournament.date, 'PPP p')
                        : 'No date'
                    }
                    readOnly
                  />
                </div>
              </OPTReadOnlyField>
            </div>
            <div className='grid grid-cols-2 gap-4'>
              <OPTReadOnlyField label='Buy-in'>
                <Input defaultValue={tournament.buyIn} type='number' readOnly />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Starting stack'>
                <Input
                  defaultValue={tournament.startingStack}
                  type='number'
                  step={1000}
                  readOnly
                />
              </OPTReadOnlyField>
            </div>
            <div className='grid grid-cols-2 gap-4'>
              <div className='grid grid-cols-2 gap-2'>
                <OPTReadOnlyField label='Location'>
                  <div className='flex items-center gap-2'>
                    <Input
                      className='flex-grow'
                      defaultValue={tournament.location ?? ''}
                      readOnly
                    />
                  </div>
                </OPTReadOnlyField>
                <OPTReadOnlyField label='Structure'>
                  <div className='flex items-center gap-2'>
                    <Input
                      className='flex-grow'
                      defaultValue={tournament.structure ?? ''}
                      readOnly
                    />
                    {!!tournament.structureId && (
                      <StructureModalButton
                        structureId={tournament.structureId}
                      />
                    )}
                  </div>
                </OPTReadOnlyField>
              </div>
              <div className='grid grid-cols-2 min-h-20'>
                <div className='space-y-2 flex flex-col justify-center items-center'>
                  <div className='flex flex-col gap-1'>
                    <OPTReadOnlyField
                      label='Knockout tournament'
                      className='flex flex-row items-center space-x-3 space-y-0'>
                      <Checkbox disabled checked={tournament.knockout} />
                    </OPTReadOnlyField>
                    <OPTReadOnlyField
                      label='Progressive ?'
                      className='flex flex-row items-center space-x-3 space-y-0'>
                      <Checkbox disabled checked={tournament.progressiveKo} />
                    </OPTReadOnlyField>
                  </div>
                </div>
                <OPTReadOnlyField label='Bounty'>
                  <Input
                    defaultValue={tournament.knockoutBounty}
                    type='number'
                    readOnly
                  />
                </OPTReadOnlyField>
              </div>
            </div>
            <div className='grid grid-cols-4 gap-4'>
              <OPTReadOnlyField label='Table size'>
                <Input
                  defaultValue={tournament.tableSize}
                  type='number'
                  readOnly
                />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Final table size'>
                <Input
                  defaultValue={tournament.finalTableSize}
                  type='number'
                  readOnly
                />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Minimum players per table'>
                <Input
                  defaultValue={tournament.minTableSize}
                  type='number'
                  readOnly
                />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Maximum players' sup='(0 for unlimited)'>
                <Input
                  defaultValue={tournament.maxPlayers}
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
                    <Checkbox checked={tournament.canReentry} disabled />
                  </OPTReadOnlyField>
                </div>
                <OPTReadOnlyField label='Re-entry end' sup='(number of levels)'>
                  <Input
                    defaultValue={tournament.reentryEnd ?? 0}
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
                    <Checkbox checked={tournament.canLateReg} disabled />
                  </OPTReadOnlyField>
                </div>
                <OPTReadOnlyField label='Late reg end' sup='(number of levels)'>
                  <Input
                    defaultValue={tournament.lateRegEnd ?? 0}
                    type='number'
                    readOnly
                  />
                </OPTReadOnlyField>
              </div>
              <OPTReadOnlyField label='Variant'>
                <Input
                  placeholder='Select variant'
                  defaultValue={tournament.variant}
                  readOnly
                />
              </OPTReadOnlyField>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
