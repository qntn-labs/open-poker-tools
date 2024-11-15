import { SelectNotification, SelectNotificationEndpoint } from '@/db/schema';
import { Notifier } from '@/lib/events/types';
import DiscordClient from '../clients/discord-client';

export default class DiscordNotifier extends Notifier {
  public static async sendNotifications(
    notification: SelectNotification,
    endpoints: SelectNotificationEndpoint[]
  ): Promise<void> {
    const client = new DiscordClient();
    const userIds = endpoints.map((e) => e.endpoint);
    for (const userId of userIds) {
      client
        .sendEmbed(userId, {
          title: notification.title,
          description: notification.message,
        })
        .catch((error) => {
          // TODO: Logger
          console.error('Error sending Discord DM', error);
        });
    }
  }
}
