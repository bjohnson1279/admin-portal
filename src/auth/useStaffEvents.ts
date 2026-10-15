import { useEffect } from 'react';
import { apiFetch } from './apiClient';
export function useStaffEvents() {
  useEffect(() => {
    const controller = new AbortController();
    async function connect() {
      const response = await apiFetch('/api/events', { signal: controller.signal });
      if (!response.ok || !response.body) return;
      const reader = response.body.getReader(), decoder = new TextDecoder();
      let pending = '';
      while (!controller.signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        pending += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let end: number;
        while ((end = pending.indexOf('\n\n')) >= 0) {
          const message = pending.slice(0, end); pending = pending.slice(end + 2);
          const event = message.match(/^event:\s*(.+)$/m)?.[1];
          const data = message.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
          try {
            const envelope = data ? JSON.parse(data) : {};
            const type = event || envelope.type;
            if (type === 'sms_received') window.alert('New SMS received!');
            if (type === 'tech_updated') window.dispatchEvent(new CustomEvent('tech_updated', { detail: envelope.payload || envelope }));
          } catch { /* Ignore malformed notifications. */ }
        }
      }
    }
    void connect().catch(() => { /* Notifications can reconnect when the workspace remounts. */ });
    return () => controller.abort();
  }, []);
}
