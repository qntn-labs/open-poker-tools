import { and, count, eq, gte, isNotNull } from 'drizzle-orm';
import { Crosshair } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { db } from '@/db';
import {
  locationsTable,
  seriesTable,
  tournamentPlayersTable,
  tournamentsTable,
} from '@/db/schema';
import { cn } from '@/lib/utils';
import { Tournament } from '@/types';

interface TournamentCard extends Partial<Tournament> {
  location: string;
  series: string;
  currentPlayers: number;
}

async function fetchTournaments(): Promise<TournamentCard[] | null> {
  const tournaments = await db
    .select({
      id: tournamentsTable.id,
      name: tournamentsTable.name,
      date: tournamentsTable.date,
      location: locationsTable.name,
      buyIn: tournamentsTable.buyIn,
      knockout: tournamentsTable.knockout,
      progressiveKo: tournamentsTable.progressiveKo,
      tableSize: tournamentsTable.tableSize,
      currentPlayers: count(tournamentPlayersTable.playerId),
      maxPlayers: tournamentsTable.maxPlayers,
      variant: tournamentsTable.variant,
      series: seriesTable.name,
    })
    .from(tournamentsTable)
    .leftJoin(
      locationsTable,
      eq(tournamentsTable.locationId, locationsTable.id)
    )
    .leftJoin(seriesTable, eq(tournamentsTable.seriesId, seriesTable.id))
    .leftJoin(
      tournamentPlayersTable,
      eq(tournamentsTable.id, tournamentPlayersTable.tournamentId)
    )
    .where(
      and(
        isNotNull(tournamentsTable.date),
        gte(tournamentsTable.date, new Date())
      )
    )
    .groupBy(tournamentsTable.id, locationsTable.name, seriesTable.name);
  return tournaments as TournamentCard[];
}

async function TournamentCard({ tournament }: { tournament: TournamentCard }) {
  return (
    <Link href={`/tournament/${tournament.id}`}>
      <Card
        aria-label={`Details of tournament ${tournament.name}`}
        role='link'
        className='h-full flex flex-col'>
        <CardHeader>
          <CardTitle tabIndex={0}>{tournament.name}</CardTitle>
          <div
            className={cn('grid', {
              'grid-cols-3': tournament.series,
              'grid-cols-2': !tournament.series,
            })}>
            <CardDescription tabIndex={0}>
              {tournament.date!.toDateString()}
            </CardDescription>
            {/* <Separator orientation='vertical' /> */}
            {tournament.series && (
              <CardDescription tabIndex={0} className='text-center'>
                {tournament.series}
              </CardDescription>
            )}
            {/* <Separator orientation='vertical' /> */}
            <CardDescription tabIndex={0} className='text-end'>
              {tournament.maxPlayers
                ? `${
                    tournament.currentPlayers > tournament.maxPlayers
                      ? `(+${
                          tournament.currentPlayers - tournament.maxPlayers
                        }) ${tournament.maxPlayers}`
                      : tournament.currentPlayers
                  }/${tournament.maxPlayers}`
                : `${tournament.maxPlayers}/∞}`}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className='flex flex-grow items-end'>
          {tournament.location && (
            <p tabIndex={0}>Location: {tournament.location}</p>
          )}
          <p className='flex gap-2 items-center' tabIndex={0}>
            Buy-in: {tournament.buyIn ? `${tournament.buyIn}€` : 'FREE'}{' '}
            {tournament.knockout ? (
              <Crosshair
                aria-label='Knockout tournament'
                size={16}
                color='red'
              />
            ) : (
              <></>
            )}
          </p>
        </CardContent>
      </Card>
    </Link>
  );
}

export default async function TournamentsPage() {
  const tournaments = await fetchTournaments();

  if (!tournaments) {
    return (
      <section>
        <h1>
          There are no upcoming tournaments. Check back later for more updates!
        </h1>
      </section>
    );
  }

  return (
    <section className='flex flex-col items-stretch gap-8 my-4'>
      <div className='flex flex-col items-center'>
        <h1 className='text-xl'>Upcoming Tournaments</h1>
      </div>
      <div>
        <Link href='/tournament'>
          <Button>Create a new tournament</Button>
        </Link>
      </div>
      <div className='grid gap-2 grid-cols-1 md:grid-cols-2 md:gap-4  xl:grid-cols-3 lg:gap-8'>
        {tournaments.map((t) => (
          <TournamentCard key={t.id} tournament={t} />
        ))}
      </div>
    </section>
  );
}
