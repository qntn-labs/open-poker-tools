import { Resend } from 'resend';

import { NotificationData, Notifier } from '@/lib/events/types';
import { sanitizeInput } from '@/lib/utils';

const resend = new Resend(process.env.RESEND_APIKEY);

export default class EmailNotifier extends Notifier {
  public static async sendNotifications(
    notification: NotificationData,
    recipents: string[]
  ): Promise<void> {
    const emails = recipents.map((recipent) => ({
      from: 'Open Poker Tools <opt@vthr.fr>',
      to: recipent,
      subject: notification.subject,
      html: sanitizeInput(notification.html),
    }));
    const { error } = await resend.batch.send(emails);
    if (error) {
      // TODO: Logger
      console.error('Error sending email', error);
    }
  }
}
