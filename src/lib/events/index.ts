import { and, eq } from 'drizzle-orm';

import { db } from '@/db';
import {
  eventsTable,
  notificationEndpointsTable,
  notificationsTable,
  notificationSubscriptionsTable,
} from '@/db/schema';
import EmailNotifier from '@/lib/events/notifiers/EmailNotifier';
import {
  EventArgs,
  Notifier,
  OPTEndpointMethod,
  OPTEvent,
} from '@/lib/events/types';
import DiscordNotifier from './notifiers/DiscordNotifier';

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
          description: notificationsTable.description,
          title: notificationsTable.title,
          message: notificationsTable.message,
          html: notificationsTable.html,
        })
        .from(eventsTable)
        .innerJoin(
          notificationsTable,
          eq(eventsTable.notifCode, notificationsTable.code)
        )
        .where(eq(eventsTable.code, event)),
      db
        .select({
          id: notificationEndpointsTable.id,
          userId: notificationEndpointsTable.userId,
          method: notificationEndpointsTable.method,
          endpoint: notificationEndpointsTable.endpoint,
          name: notificationEndpointsTable.name,
          createdAt: notificationEndpointsTable.createdAt,
          updatedAt: notificationEndpointsTable.updatedAt,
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
      // TODO: Logger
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
      try {
        const notifier = getNotifier(method);

        // Replace placeholders
        notification.title = replacePlaceholders(notification.title, args);
        notification.message = replacePlaceholders(notification.message, args);
        notification.html = replacePlaceholders(notification.html, args);

        // Send notifications
        await notifier.sendNotifications(notification, methodEndpoints);
      } catch (error) {
        // TODO: Logger
        console.error(
          `Error sending notifications for method ${method}`,
          error
        );
      }
    }
  }
}

function replacePlaceholders(message: string, args: EventArgs): string {
  return message.replace(/{{([^{}]*)}}/g, (_match, key) => args[key] || key);
}

function getNotifier(method: OPTEndpointMethod): typeof Notifier {
  switch (method) {
    case OPTEndpointMethod.EMAIL:
      return EmailNotifier;
    case OPTEndpointMethod.DISCORD_DM:
      return DiscordNotifier;
    default:
      throw new Error(`Unsupported notifier method: ${method}`);
  }
}
