import { useEffect, useState, useRef, useCallback } from "react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Badge from "../../components/ui/badge/Badge";
import api from "../../lib/api";
import { useSocket } from "../../hooks/useSocket";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Conversation {
  id: number;
  phone: string;
  student_name: string | null;
  status: ConvStatus;
  last_message: string | null;
  unread_count: number;
  last_message_at: string;
}

interface Message {
  id: number;
  conversation_id: number;
  direction: "inbound" | "outbound";
  content: string;
  sent_by: "student" | "bot" | "human";
  created_at: string;
}

interface IncomingEvent {
  phone: string;
  message: string;
  timestamp: string;
}

type ConvStatus =
  | "open"
  | "resolved"
  | "bot_handling"
  | "needs_review"
  | "needs_human";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const statusColor: Record<
  ConvStatus,
  "success" | "warning" | "error" | "info" | "primary"
> = {
  open: "success",
  resolved: "primary",
  bot_handling: "info",
  needs_review: "warning",
  needs_human: "error",
};

const statusLabel: Record<ConvStatus, string> = {
  open: "Open",
  resolved: "Resolved",
  bot_handling: "Bot",
  needs_review: "Review",
  needs_human: "Needs Human",
};

function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h ago`;
  return d.toLocaleDateString();
}

function formatMessageTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ConvStatus | "">("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConvId) ?? null;

  // ── Data fetching ──────────────────────────────────────────────────────────

  const fetchConversations = useCallback(async () => {
    setLoadingConvs(true);
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const res = await api.get<{ data: Conversation[] }>("/conversations", {
        params,
      });
      setConversations(res.data.data);
    } catch {
      toast.error("Failed to load conversations");
    } finally {
      setLoadingConvs(false);
    }
  }, [statusFilter]);

  const fetchMessages = useCallback(async (convId: number) => {
    setLoadingMsgs(true);
    try {
      const res = await api.get<{ data: Message[] }>(
        `/conversations/${convId}/messages`
      );
      setMessages(res.data.data);
    } catch {
      toast.error("Failed to load messages");
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (activeConvId !== null) {
      fetchMessages(activeConvId);
    } else {
      setMessages([]);
    }
  }, [activeConvId, fetchMessages]);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Real-time: incoming message ────────────────────────────────────────────

  const handleIncoming = useCallback(
    (data: IncomingEvent) => {
      // Refresh the conversation list so unread counts and last_message update
      fetchConversations();

      // If the open conversation matches, add the new message immediately
      if (activeConv?.phone === data.phone) {
        const newMsg: Message = {
          id: Date.now(), // temporary id until next fetch
          conversation_id: activeConvId!,
          direction: "inbound",
          content: data.message,
          sent_by: "student",
          created_at: data.timestamp,
        };
        setMessages((prev) => [...prev, newMsg]);
      } else {
        // Toast for messages in other conversations
        toast(`New message from ${data.phone}`, { icon: "💬" });
      }
    },
    [activeConv, activeConvId, fetchConversations]
  );

  useSocket<IncomingEvent>("whatsapp:incoming", handleIncoming);

  // ── Open conversation ──────────────────────────────────────────────────────

  const openConversation = (conv: Conversation) => {
    setActiveConvId(conv.id);
    setReplyText("");
    // Clear unread count optimistically
    setConversations((prev) =>
      prev.map((c) => (c.id === conv.id ? { ...c, unread_count: 0 } : c))
    );
  };

  // ── Send reply ─────────────────────────────────────────────────────────────

  const sendReply = async () => {
    if (!activeConvId || !replyText.trim()) return;
    setSending(true);
    try {
      const res = await api.post<{ data: Message }>(
        `/conversations/${activeConvId}/reply`,
        { message: replyText.trim() }
      );
      setMessages((prev) => [...prev, res.data.data]);
      setReplyText("");
      // Update last_message in sidebar
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConvId
            ? {
                ...c,
                last_message: replyText.trim(),
                last_message_at: new Date().toISOString(),
              }
            : c
        )
      );
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ?? "Failed to send message";
      toast.error(msg);
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendReply();
    }
  };

  // ── Update conversation status ─────────────────────────────────────────────

  const updateStatus = async (status: ConvStatus) => {
    if (!activeConvId) return;
    try {
      await api.patch(`/conversations/${activeConvId}/status`, { status });
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConvId ? { ...c, status } : c))
      );
      toast.success(`Marked as ${statusLabel[status]}`);
    } catch {
      toast.error("Failed to update status");
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <>
      <PageMeta
        title="Conversations | WhatsApp Messaging"
        description="View and reply to incoming WhatsApp conversations"
      />
      <PageBreadCrumb pageTitle="Conversations" />

      <div className="flex h-[calc(100vh-140px)] rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden bg-white dark:bg-gray-900">
        {/* ── LEFT PANEL: conversation list ────────────────────────────────── */}
        <div className="w-80 flex-shrink-0 flex flex-col border-r border-gray-200 dark:border-gray-700">
          {/* Header + filter */}
          <div className="p-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-800 dark:text-white">
                Inbox
              </h2>
              <button
                onClick={fetchConversations}
                className="text-xs text-brand-500 hover:underline"
              >
                Refresh
              </button>
            </div>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as ConvStatus | "")
              }
              className="w-full text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-transparent px-2 py-1.5 text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="">All conversations</option>
              <option value="open">Open</option>
              <option value="needs_human">Needs Human</option>
              <option value="needs_review">Needs Review</option>
              <option value="bot_handling">Bot handling</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto">
            {loadingConvs ? (
              <div className="p-4 space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="h-14 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse"
                  />
                ))}
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-400">
                No conversations yet.
                <br />
                Messages from WhatsApp contacts will appear here.
              </div>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  onClick={() => openConversation(conv)}
                  className={`w-full text-left px-4 py-3 border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${
                    activeConvId === conv.id
                      ? "bg-brand-50 dark:bg-brand-900/20 border-l-2 border-l-brand-500"
                      : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-800 dark:text-white truncate">
                          {conv.student_name ?? conv.phone}
                        </span>
                        {conv.unread_count > 0 && (
                          <span className="flex-shrink-0 inline-flex items-center justify-center w-5 h-5 rounded-full bg-brand-500 text-white text-[10px] font-bold">
                            {conv.unread_count > 9 ? "9+" : conv.unread_count}
                          </span>
                        )}
                      </div>
                      {conv.student_name && (
                        <p className="text-xs text-gray-400 truncate">
                          {conv.phone}
                        </p>
                      )}
                      {conv.last_message && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                          {conv.last_message}
                        </p>
                      )}
                    </div>
                    <div className="flex-shrink-0 flex flex-col items-end gap-1">
                      <span className="text-[10px] text-gray-400">
                        {formatTime(conv.last_message_at)}
                      </span>
                      <Badge color={statusColor[conv.status]} size="sm">
                        {statusLabel[conv.status]}
                      </Badge>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* ── RIGHT PANEL: message thread ──────────────────────────────────── */}
        {activeConv ? (
          <div className="flex-1 flex flex-col min-w-0">
            {/* Chat header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-gray-700">
              <div>
                <p className="text-sm font-semibold text-gray-800 dark:text-white">
                  {activeConv.student_name ?? activeConv.phone}
                </p>
                {activeConv.student_name && (
                  <p className="text-xs text-gray-400">{activeConv.phone}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Badge color={statusColor[activeConv.status]}>
                  {statusLabel[activeConv.status]}
                </Badge>
                {/* Status actions */}
                <select
                  onChange={(e) =>
                    updateStatus(e.target.value as ConvStatus)
                  }
                  value=""
                  className="text-xs rounded-lg border border-gray-200 dark:border-gray-700 bg-transparent px-2 py-1 text-gray-600 dark:text-gray-300 cursor-pointer focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="" disabled>
                    Change status…
                  </option>
                  <option value="open">Open</option>
                  <option value="needs_human">Needs Human</option>
                  <option value="needs_review">Needs Review</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              {loadingMsgs ? (
                <div className="space-y-3">
                  {[...Array(4)].map((_, i) => (
                    <div
                      key={i}
                      className={`h-10 rounded-xl bg-gray-100 dark:bg-gray-800 animate-pulse ${
                        i % 2 === 0 ? "w-2/3" : "w-1/2 ml-auto"
                      }`}
                    />
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center text-sm text-gray-400 pt-8">
                  No messages yet in this conversation.
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${
                      msg.direction === "outbound"
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[70%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                        msg.direction === "outbound"
                          ? "bg-brand-500 text-white rounded-br-sm"
                          : "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100 rounded-bl-sm"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                      <div
                        className={`flex items-center gap-1.5 mt-1 ${
                          msg.direction === "outbound"
                            ? "justify-end"
                            : "justify-start"
                        }`}
                      >
                        <span
                          className={`text-[10px] ${
                            msg.direction === "outbound"
                              ? "text-white/70"
                              : "text-gray-400"
                          }`}
                        >
                          {formatMessageTime(msg.created_at)}
                        </span>
                        {msg.direction === "outbound" && (
                          <span className="text-[10px] text-white/70 capitalize">
                            · {msg.sent_by}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply input */}
            <div className="px-5 py-3 border-t border-gray-200 dark:border-gray-700">
              <div className="flex gap-3 items-end">
                <textarea
                  ref={textareaRef}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type a reply… (Enter to send, Shift+Enter for new line)"
                  rows={2}
                  className="flex-1 resize-none rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-4 py-2.5 text-sm text-gray-800 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition"
                />
                <button
                  onClick={sendReply}
                  disabled={sending || !replyText.trim()}
                  className="flex-shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-500 text-white text-sm font-medium hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {sending ? (
                    <svg
                      className="animate-spin h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8H4z"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                      />
                    </svg>
                  )}
                  Send
                </button>
              </div>
              <p className="text-[10px] text-gray-400 mt-1.5 ml-1">
                Messages are sent directly via WhatsApp. Make sure WhatsApp is
                connected.
              </p>
            </div>
          </div>
        ) : (
          // Empty state
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="w-16 h-16 rounded-2xl bg-green-100 dark:bg-green-900/20 flex items-center justify-center mb-4">
              <svg
                className="w-8 h-8 text-green-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Select a conversation
            </h3>
            <p className="text-sm text-gray-400 max-w-xs">
              Choose a conversation from the left panel to view messages and
              send replies.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
