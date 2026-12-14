import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { getAccessToken } from '../api/client';
import { chatApi, contractsApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, EmptyState, SkeletonList, statusVariant } from '../components/UI';
import type { ChatMessage, Contract } from '../types/api';

const WS_BASE = (
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8000'
).replace(/^http/, 'ws');

export function ChatPage() {
  const { user } = useAuth();
  const { notify } = useToast();

  const [contracts, setContracts] = useState<Contract[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [peerTyping, setPeerTyping] = useState(false);
  const [loading, setLoading] = useState(true);
  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    contractsApi
      .listMine(1, 50)
      .then((res) => {
        setContracts(res.items);
        if (res.items.length > 0) setSelectedId(res.items[0].id);
      })
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed to load chats', 'error'))
      .finally(() => setLoading(false));
  }, [notify]);

  useEffect(() => {
    if (!selectedId) return;
    setPeerTyping(false);

    chatApi
      .listMessages(selectedId)
      .then(setMessages)
      .catch((err) => notify(err instanceof Error ? err.message : 'Failed to load messages', 'error'));

    const token = getAccessToken();
    if (!token) return;

    const ws = new WebSocket(`${WS_BASE}/ws/chat/${selectedId}?token=${encodeURIComponent(token)}`);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.type === 'message' && parsed.data) {
          setMessages((prev) =>
            prev.some((m) => m.id === parsed.data.id) ? prev : [...prev, parsed.data]
          );
          setPeerTyping(false);
        } else if (parsed.type === 'typing' && parsed.sender_id !== user?.id) {
          setPeerTyping(Boolean(parsed.is_typing));
        }
      } catch {
        // ignore malformed frames
      }
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [selectedId, user?.id, notify]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendTyping = (isTyping: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'typing', is_typing: isTyping }));
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedId || !draft.trim()) return;
    const content = draft.trim();
    setDraft('');
    sendTyping(false);

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'message', content }));
    } else {
      try {
        const msg = await chatApi.sendMessage(selectedId, content);
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to send message', 'error');
      }
    }
  };

  if (loading) return <SkeletonList count={2} />;
  if (contracts.length === 0) {
    return (
      <EmptyState
        title="No contract conversations yet"
        description="Once a proposal is accepted and a contract is created, you can chat in real time here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Real-Time Messages</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Live WebSocket chat rooms scoped to your contracts.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[68vh]">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {contracts.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`w-full text-left p-4 transition ${
                selectedId === c.id
                  ? 'bg-[var(--accent-forest-soft)] dark:bg-[var(--accent-forest-soft)]'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Contract #{c.id.slice(0, 8)}</span>
                <Badge variant={statusVariant(c.status)}>{c.status}</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">${c.agreed_amount}</p>
            </button>
          ))}
        </div>

        <div className="md:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {messages.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-12">
                No messages yet. Say hello!
              </p>
            ) : (
              messages.map((m) => {
                const mine = m.sender_id === user?.id;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                        mine
                          ? 'bg-[var(--accent-forest)] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{m.content}</p>
                      <p
                        className={`text-[10px] mt-1 ${
                          mine ? 'text-emerald-200' : 'text-slate-400'
                        }`}
                      >
                        {new Date(m.created_at).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
            {peerTyping && (
              <p className="text-xs italic text-slate-400">Other participant is typing...</p>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-slate-100 dark:border-slate-800 flex gap-2"
          >
            <input
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                sendTyping(e.target.value.length > 0);
              }}
              placeholder="Write a message..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-forest)] text-white text-sm font-medium hover:bg-[var(--accent-forest-hover)]"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
