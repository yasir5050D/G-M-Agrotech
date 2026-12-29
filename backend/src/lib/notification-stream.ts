import type { Response } from 'express';

const clients = new Map<string, Set<Response>>();

export function subscribeToNotifications(userId: string, response: Response): () => void {
  const connections = clients.get(userId) ?? new Set<Response>();
  connections.add(response);
  clients.set(userId, connections);
  response.write('event: ready\ndata: {}\n\n');

  return () => {
    connections.delete(response);
    if (connections.size === 0) clients.delete(userId);
  };
}

export function publishNotification(userIds: Array<string | null | undefined>, notification: unknown): void {
  const event = `event: notification\ndata: ${JSON.stringify(notification)}\n\n`;
  for (const userId of new Set(userIds.filter((id): id is string => Boolean(id)))) {
    for (const response of clients.get(userId) ?? []) response.write(event);
  }
}
