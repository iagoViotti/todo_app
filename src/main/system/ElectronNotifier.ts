import { Notification } from 'electron'
import { INotifier, NotificationPayload } from '@core/contracts/INotifier'

export class ElectronNotifier implements INotifier {
  constructor(private readonly onNotificationClick?: (payload: NotificationPayload) => void) { }

  notify(payload: NotificationPayload): void {
    if (!Notification.isSupported()) {
      return
    }

    const notification = new Notification({
      title: payload.title,
      body: payload.body,
      silent: false
    })

    if (this.onNotificationClick) {
      notification.on('click', () => {
        this.onNotificationClick?.(payload)
      })
    }

    notification.show()
  }
}