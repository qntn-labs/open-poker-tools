import { db } from '@/db';
import { eventsTable, InsertEvent } from '@/db/schema';
import { OPTEvent } from '@/lib/events/types';
import { notInArray } from 'drizzle-orm';

// Function to insert missing events into the events table
async function insertMissingEvents() {
  const eventCodes = Object.values(OPTEvent);
  const events: InsertEvent[] = eventCodes.map((eventCode) => ({
    code: eventCode,
    title: eventCode.replace(/_/g, ' ').toLowerCase(),
    description: `Description for ${eventCode}`,
  }));
  const inserted = await db
    .insert(eventsTable)
    .values(events)
    .onConflictDoNothing()
    .returning({ code: eventsTable.code });
  return inserted.map((event) => event.code);
}

async function deleteOldEvents() {
  const eventCodes = Object.values(OPTEvent);
  const deleted = await db
    .delete(eventsTable)
    .where(notInArray(eventsTable.code, eventCodes))
    .returning({ code: eventsTable.code });
  return deleted.map((event) => event.code);
}

// Run the function
insertMissingEvents()
  .then((insertedCodes) => {
    if (insertedCodes.length === 0) console.log('No events to insert');
    else
      console.log(`Events inserted successfully (${insertedCodes.join(', ')})`);
  })
  .catch((error) => {
    console.error('Error during events insertion:', error);
  });

deleteOldEvents()
  .then((deletedCodes) => {
    if (deletedCodes.length === 0) console.log('No events to delete');
    else
      console.log(
        `Old events deleted successfully (${deletedCodes.join(', ')})`
      );
  })
  .catch((error) => {
    console.error('Error during events deletion:', error);
  });
