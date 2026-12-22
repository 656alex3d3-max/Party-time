import { ConnectedDevice, InventoryItem, RentalOrder, RentalPackage } from '../types/rental';

export type RealtimeEvent =
  | {
      type: 'init';
      orders: RentalOrder[];
      inventory: InventoryItem[];
      packages: RentalPackage[];
      devices: ConnectedDevice[];
    }
  | {
      type: 'presence:update';
      devices: ConnectedDevice[];
    }
  | {
      type: 'order:created';
      order: RentalOrder;
      actor: string;
      actorRole?: string;
    }
  | {
      type: 'order:updated';
      order: RentalOrder;
      actor: string;
      notifySound?: boolean;
    }
  | {
      type: 'order:deleted';
      orderId: string;
    }
  | {
      type: 'inventory:updated';
      inventory: InventoryItem[];
    }
  | {
      type: 'packages:updated';
      packages: RentalPackage[];
    }
  | {
      type: 'alarm:broadcast';
      title: string;
      message: string;
      orderId?: string;
      fromUser: string;
      sentAt: string;
    };

export function connectRealtimeSocket(
  token: string,
  onEvent: (event: RealtimeEvent) => void,
  onConnectionChange: (connected: boolean) => void
): () => void {
  let disposed = false;
  let socket: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let retryAttempt = 0;

  const connect = () => {
    if (disposed) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
    socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      retryAttempt = 0;
      onConnectionChange(true);
    };

    socket.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(String(msg.data)) as RealtimeEvent;
        onEvent(parsed);
      } catch {
        // ignore malformed frames
      }
    };

    socket.onclose = () => {
      onConnectionChange(false);
      if (disposed) return;
      const delayMs = Math.min(10000, 1000 * Math.pow(1.5, retryAttempt));
      retryAttempt += 1;
      reconnectTimer = window.setTimeout(connect, delayMs);
    };

    socket.onerror = () => {
      socket?.close();
    };
  };

  connect();

  return () => {
    disposed = true;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
    }
    if (socket) {
      socket.close();
      socket = null;
    }
    onConnectionChange(false);
  };
}
