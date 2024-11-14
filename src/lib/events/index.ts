import { db } from '@/db';
import {
  eventsTable,
  notificationEndpointsTable,
  notificationsTable,
  notificationSubscriptionsTable,
  usersTable,
} from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import Notifier, {
  EventArgs,
  OPTEndpointMethod,
  OPTEvent,
} from '@/lib/events/types';

export default class EventManager {
  private static instance: EventManager;

  private constructor() {
    // Private to prevent direct instantiation
  }

  // Private method to provide a single global instance
  private static getInstance(): EventManager {
    if (!EventManager.instance) {
      EventManager.instance = new EventManager();
    }
    return EventManager.instance;
  }

  // Static method named trigger taking 3 arguments
  public static trigger(event: OPTEvent, data: EventArgs): void {
    const instance = EventManager.getInstance();
    instance.triggerInstance(event, data);
  }

  // Instance method to handle the trigger logic
  private async triggerInstance(
    event: OPTEvent,
    args: EventArgs
  ): Promise<void> {
    console.log(`Event type: ${event}`);
    console.log(`Data:`, args);

    const [[notification], endpoints] = await Promise.all([
      db
        .select({
          code: notificationsTable.code,
          message: notificationsTable.message,
        })
        .from(eventsTable)
        .innerJoin(
          notificationsTable,
          eq(eventsTable.notifCode, notificationsTable.code)
        )
        .where(eq(eventsTable.code, event)),
      db
        .select({
          userId: notificationEndpointsTable.userId,
          method: notificationEndpointsTable.method,
          endpoint: notificationEndpointsTable.endpoint,
        })
        .from(notificationSubscriptionsTable)
        .innerJoin(
          eventsTable,
          eq(notificationSubscriptionsTable.eventCode, eventsTable.code)
        )
        .innerJoin(
          notificationEndpointsTable,
          eq(
            notificationSubscriptionsTable.endpointId,
            notificationEndpointsTable.id
          )
        )
        .where(
          and(
            eq(eventsTable.code, event),
            eq(notificationSubscriptionsTable.objectId, args.objectId)
          )
        ),
    ]);

    if (!notification) {
      console.error('No notification found for event', event);
      return;
    }

    if (!endpoints.length) return;

    const endpointsByMethod = Object.groupBy(
      endpoints,
      (endpoint) => endpoint.method
    );

    const endpointsMethods = Object.keys(
      endpointsByMethod
    ) as OPTEndpointMethod[];
    for (const method of endpointsMethods) {
      const methodEndpoints = endpointsByMethod[method]!;
      const notifier = getNotifier(method);
      notifier.sendNotifications(notification, methodEndpoints, args);
    }
  }
}

function getNotifier(method: OPTEndpointMethod): Notifier {
  switch (method) {
    default:
      throw new Error(`Unsupported notifier method: ${method}`);
  }
}
