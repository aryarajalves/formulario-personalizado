import React from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import GoogleCalendarBookingsList from './GoogleCalendarBookingsList';
import { ToastProvider } from '../../../context/ToastContext';

class MockWebSocket {
  static OPEN = 1;
  static instances = [];

  constructor(url) {
    this.url = url;
    this.readyState = MockWebSocket.OPEN;
    this.sent = [];
    MockWebSocket.instances.push(this);
  }

  send(msg) {
    this.sent.push(msg);
  }

  close() {
    this.readyState = 3;
  }
}

describe('GoogleCalendarBookingsList WebSocket realtime updates', () => {
  const originalWebSocket = global.WebSocket;

  beforeEach(() => {
    MockWebSocket.instances = [];
    global.WebSocket = MockWebSocket;
    localStorage.setItem('auth_token', 'jwt_ws_test');
  });

  afterEach(() => {
    global.WebSocket = originalWebSocket;
    vi.restoreAllMocks();
  });

  it('connects to form WebSocket and reloads bookings immediately upon bookings_updated event', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ bookings: [], total: 0, page: 1, total_pages: 1 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          bookings: [
            {
              response_id: 55,
              contact_name: 'Maria Tempo Real',
              contact_email: 'maria@exemplo.com',
              contact_phone: '+55 11 99999-8888',
              formatted_datetime: '18/12/26 15:00',
            },
          ],
          total: 1,
          page: 1,
          total_pages: 1,
        }),
      });

    render(
      <ToastProvider>
        <GoogleCalendarBookingsList formId={7} googleCalConnected={true} googleCalEmail="expert@gmail.com" />
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('bookings-empty')).toBeInTheDocument();
    });

    expect(MockWebSocket.instances.length).toBe(1);
    const ws = MockWebSocket.instances[0];
    expect(ws.url).toContain('/api/v1/forms/7/ws?token=jwt_ws_test');

    act(() => {
      ws.onopen?.();
    });

    expect(screen.getByTestId('bookings-ws-status')).toHaveTextContent('Ao vivo');

    act(() => {
      ws.onmessage?.({ data: JSON.stringify({ type: 'bookings_updated', form_id: 7 }) });
    });

    await waitFor(() => {
      expect(screen.getByText('Maria Tempo Real')).toBeInTheDocument();
      expect(screen.getByText('+551199999-8888')).toBeInTheDocument();
      expect(screen.getByTestId('bookings-count-badge')).toHaveTextContent('1 agendamento');
    });

    // Testa troca no dropdown de ordenação para "Mais próximos"
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ bookings: [], total: 0, page: 1, total_pages: 1 }),
    });
    fireEvent.change(screen.getByTestId('bookings-sort-select'), { target: { value: 'upcoming' } });

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('sort=upcoming'),
        expect.any(Object)
      );
    });
  });
});
