import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocketService } from '@/lib/websocket';

const { mockIo } = vi.hoisted(() => ({ mockIo: vi.fn() }));

vi.mock('socket.io-client', () => ({ io: mockIo }));

describe('WebSocketService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('recreates an exhausted socket for the same authenticated user', () => {
    const disconnectedSocket = {
      active: false,
      connected: false,
      on: vi.fn(),
      disconnect: vi.fn(),
    };
    const replacementSocket = {
      active: true,
      connected: false,
      on: vi.fn(),
      disconnect: vi.fn(),
    };
    mockIo.mockReturnValueOnce(disconnectedSocket).mockReturnValueOnce(replacementSocket);
    const service = new WebSocketService();

    service.connect('user-1', 'token-1');
    service.connect('user-1', 'token-1');

    expect(disconnectedSocket.disconnect).toHaveBeenCalledOnce();
    expect(mockIo).toHaveBeenCalledTimes(2);

    service.disconnect();
  });

  it('reuses an active socket for the same user and token', () => {
    const socket = {
      active: true,
      connected: false,
      on: vi.fn(),
      disconnect: vi.fn(),
    };
    mockIo.mockReturnValue(socket);
    const service = new WebSocketService();

    service.connect('user-1', 'token-1');
    service.connect('user-1', 'token-1');

    expect(mockIo).toHaveBeenCalledOnce();
    expect(socket.disconnect).not.toHaveBeenCalled();

    service.disconnect();
  });
});