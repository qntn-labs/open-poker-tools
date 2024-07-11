import OPTReadOnlyField from '@/components/ui/OPTReadOnlyField';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { StaticCombobox } from '@/components/ui/combobox';
import { Form, FormField } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { db } from '@/db';
import { eq } from 'drizzle-orm';
import { tournamentsTable } from '@/db/schema';
import { CalendarIcon, ChevronsUpDown, Search } from 'lucide-react';
import { Tournament } from '@/types';
import DateTimePicker from '@/components/ui/date-time-picker';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { notFound } from 'next/navigation';
import { Checkbox } from '@/components/ui/checkbox';

type ViewTournamentPageProps = {
  params: {
    tournamentId: string;
  };
};

export default function ViewTournamentPage({
  params: { tournamentId },
}: ViewTournamentPageProps) {
  if (!tournamentId || isNaN(parseInt(tournamentId))) return notFound();

  return (
    <div className='flex flex-col items-stretch text-center mt-8 gap-6 mb-4'>
      <TournamentDetails tournamentId={parseInt(tournamentId)} />
    </div>
  );
}

type TournamentDetailsProps = {
  tournamentId: number;
};
async function TournamentDetails({ tournamentId }: TournamentDetailsProps) {
  const tournamentDetails = await fetchTournamentDetails();

  if (!tournamentDetails) {
    return <section className='text-lg'>Tournament details not found</section>;
  }

  return (
    <section>
      <Collapsible>
        <CollapsibleTrigger asChild>
          <div className='flex items-center justify-center gap-2'>
            <h2 className='text-xl'>Tournament details</h2>
            <Button variant='ghost' className='p-2'>
              <ChevronsUpDown size={16} />
            </Button>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className='flex flex-col gap-2 my-4'>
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
                  readOnly
                  placeholder='Select series'
                  defaultValue={tournamentDetails.seriesId?.toString() ?? ''}
                />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Date' className='col-span-2'>
                <Button
                  disabled
                  variant={'outline'}
                  className={cn(
                    'w-full justify-start text-left font-normal',
                    !tournamentDetails.date && 'text-muted-foreground'
                  )}>
                  <CalendarIcon className='mr-2 h-4 w-4' />
                  {tournamentDetails.date ? (
                    format(tournamentDetails.date, 'PPP p')
                  ) : (
                    <span>No date</span>
                  )}
                </Button>
              </OPTReadOnlyField>
            </div>
            <div className='grid grid-cols-2 gap-4'>
              <OPTReadOnlyField label='Buy-in'>
                <Input defaultValue={tournamentDetails.buyIn} type='number' />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Starting stack'>
                <Input
                  defaultValue={tournamentDetails.startingStack}
                  type='number'
                  step={1000}
                />
              </OPTReadOnlyField>
            </div>
            <div className='grid grid-cols-2 gap-4'>
              <OPTReadOnlyField label='Structure'>
                <div className='flex items-center gap-2'>
                  <Input
                    className='flex-grow'
                    placeholder='Select structure'
                    defaultValue={
                      tournamentDetails.structureId.toString() ?? ''
                    }
                  />
                  <Button
                    type='button'
                    disabled={tournamentDetails.structureId === null}
                    // onClick={() => setStructureModalOpen(true)}
                  >
                    <Search size={16} />
                  </Button>
                  {/* <Modal
                    isOpen={structureModalOpen}
                    onRequestClose={() => setStructureModalOpen(false)}
                    overlayClassName='fixed flex justify-center items-center top-0 left-0 w-full h-full bg-black bg-opacity-50 z-50'
                    className='w-2/3 h-[32rem] flex flex-col text-center bg-white px-4 py-4 gap-4 rounded-sm'>
                    <StructureModal structureId={watch('structureId')!} />
                  </Modal> */}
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
                  />
                </OPTReadOnlyField>
              </div>
            </div>
            <div className='grid grid-cols-4 gap-4'>
              <OPTReadOnlyField label='Table size'>
                <Input
                  defaultValue={tournamentDetails.tableSize}
                  type='number'
                />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Final table size'>
                <Input
                  defaultValue={tournamentDetails.finalTableSize}
                  type='number'
                />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Minimum players per table'>
                <Input
                  defaultValue={tournamentDetails.minTableSize}
                  type='number'
                />
              </OPTReadOnlyField>
              <OPTReadOnlyField label='Maximum players' sup='(0 for unlimited)'>
                <Input
                  defaultValue={tournamentDetails.maxPlayers}
                  type='number'
                />
              </OPTReadOnlyField>
            </div>
            <div className='grid grid-cols-5 min-h-20 gap-4'>
              <div className='grid grid-cols-2 col-span-2'>
                <div className='space-y-2 flex flex-col justify-center items-center'>
                  <OPTReadOnlyField
                    label='Re-entry allowed'
                    className='flex flex-row items-center space-x-3 space-y-0'>
                    <Checkbox checked={tournamentDetails.canReentry} />
                  </OPTReadOnlyField>
                </div>
                <OPTReadOnlyField label='Re-entry end' sup='(number of levels)'>
                  <Input
                    defaultValue={tournamentDetails.reentryEnd ?? 0}
                    type='number'
                  />
                </OPTReadOnlyField>
              </div>
              <div className='grid grid-cols-2 col-span-2'>
                <div className='space-y-2 flex flex-col justify-center items-center'>
                  <OPTReadOnlyField
                    label='Late registration'
                    className='flex flex-row items-center space-x-3 space-y-0'>
                    <Checkbox checked={tournamentDetails.canLateReg} />
                  </OPTReadOnlyField>
                </div>
                <OPTReadOnlyField label='Late reg end' sup='(number of levels)'>
                  <Input
                    defaultValue={tournamentDetails.lateRegEnd ?? 0}
                    type='number'
                  />
                </OPTReadOnlyField>
              </div>
              <OPTReadOnlyField label='Variant'>
                <Input
                  placeholder='Select variant'
                  defaultValue={tournamentDetails.variant}
                />
              </OPTReadOnlyField>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  );

  async function fetchTournamentDetails(): Promise<Tournament | null> {
    try {
      const [tournament] = await db
        .select()
        .from(tournamentsTable)
        .where(eq(tournamentsTable.id, tournamentId));
      return tournament;
    } catch (e) {
      console.error(e);
      return null;
    }
  }
}
