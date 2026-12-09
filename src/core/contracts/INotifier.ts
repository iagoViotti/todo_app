export interface NotificationPayload {
  title: string
  body: string
  metadata?: Record<string, string>
}

export interface INotifier {
  notify(payload: NotificationPayload): void
}