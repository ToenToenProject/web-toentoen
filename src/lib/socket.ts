import { io, Socket } from 'socket.io-client';

let opsSocket: Socket | null = null;

export interface LiveChatMessagePayload {
  id: string;
  ticket_id: string;
  sender_type: 'CUSTOMER' | 'MERCHANT' | 'AGENT' | 'SYSTEM' | string;
  sender_name?: string;
  message: string;
  attachments?: string[];
  timestamp?: string;
  created_at?: string;
  is_read?: boolean;
  component_type?: 'TEXT' | 'SYSTEM_ALERT' | string;
}

export interface TicketStatusChangedPayload {
  ticket_id: string;
  status: string;
}

function resolveSocketUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_OPS_SOCKET_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
  }

  const stage = (process.env.NEXT_PUBLIC_APP_STAGE || '').toLowerCase().trim();
  if (stage === 'prod' || stage === 'production') return 'https://api-ops.toentoen.com';
  if (stage === 'staging') return 'https://staging-api-ops.toentoen.com';
  if (stage === 'local') return 'http://localhost:8000';
  if (stage === 'dev' || stage === 'development') return 'https://dev-api-ops.toentoen.com';

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'www.toentoen.com' || host === 'toentoen.com') {
      return 'https://api-ops.toentoen.com';
    }
  }

  return 'https://dev-api-ops.toentoen.com';
}

export function getOpsSocket(): Socket {
  if (!opsSocket) {
    opsSocket = io(resolveSocketUrl(), {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      autoConnect: false,
    });
  }
  return opsSocket;
}
