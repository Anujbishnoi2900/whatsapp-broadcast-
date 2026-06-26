import { useEffect, useState, useCallback, useRef } from "react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Badge from "../../components/ui/badge/Badge";
import api from "../../lib/api";
import { useSocket } from "../../hooks/useSocket";

interface Conversation {
  id: number;
  phone: string;
  student_name: string | null;
  status: "open" | "resolved" | "bot_handling" | "needs_review" | "needs_human";
  last_message: string | null;
  last_message_at: string;
  unread_count: number;
  ai_confidence: number | null;
}

interface Message {
  id: number;
  direction: "inbound" | "outbound";
  content: string;
  sent_by: "student" | "bot" | "human";
  ai_confidence: number | null;
  lead_score: number | null;
  lead_intent: string | null;
  created_at: string;
}

const STATUS_COLORS: Record<string, "success" | "warning" | "error" | "info" | "primary"> = {
  open: "info", bot_handling: "primary", needs_review: "warning",
  needs_human: "error", resolved: "success",
};

const STATUS_LABELS: Record<string, string> = {
  open: "Open", bot_handling: "AI Handling", needs_review: "Needs Review",
  needs_human: "Needs Human", resolved: "Resolved",
};

const INTENT_COLORS: Record<string, "success" | "warning" | "error" | "info" | "primary"> = {
  hot: "error", warm: "warning", cold: "info", support: "primary", spam: "error", opt_out: "error",
};

export default function AIInboxPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConv, setSelectedConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [filterStatus, setFilterStatus] = useState("needs_human,needs_review");
  const [humanReply, setHumanReply] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchConversations = useCallback(async () => {
    try {
      const params: Record<string, string> = {};
      if (filterStatus && filterStatus !== "all") params.status = filterStatus.split(",")[0];
      const res = await api.get<{ data: Conversation[]; counts: { status: string; count: number }[] }>(
        "/ai/conversations", { params }
      );
      setConversations(res.data.data);
      const countMap: Record<string, number> = {};
      (res.data.counts || []).forEach((c) => { countMap[c.status] = c.count; });
      setCounts(countMap);
    } catch { toast.error("Failed to load conversations"); }
    finally { setLoading(false); }
  }, [filterStatus]);

  const fetchMessages = useCallback(async (convId: number) => {
    try {
      const res = await api.get<{ data: Message[] }>(`/ai/conversations/${convId}/messages`);
      setMessages(res.data.data);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch { toast.error("Failed to load messages"); }
  }, []);

  useEffect(() => { fetchConversations(); }, [fetchConversations]);
  useEffect(() => { if (selectedConv) fetchMessages(selectedConv.id); }, [selectedConv, fetchMessages]);

  // Real-time updates
  useSocket("conversation:updated", () => { fetchConversations(); if (selectedConv) fetchMessages(selectedConv.id); });
  useSocket<{ score: number; summary: string; phone: string }>("lead:hot", (data) => {
    toast.success(`🔥 Hot lead from ${data.phone}!\nScore: ${data.score} — ${data.summary}`, { duration: 6000 });
    fetchConversations();
  });
  useSocket<{ phone: string; message: string }>("whatsapp:incoming", (data) => {
    fetchConversations();
    if (selectedConv?.phone === data.phone) fetchMessages(selectedConv.id);
  });

  const handleSendHumanReply = async () => {
    if (!selectedConv || !humanReply.trim()) return;
    setSending(true);
    try {
      await api.post(`/ai/conversations/${selectedConv.id}/human-reply`, { message: humanReply.trim() });
      toast.success("Reply sent");
      setHumanReply("");
      fetchMessages(selectedConv.id);
      fetchConversations();
    } catch { toast.error("Failed to send reply"); }
    finally { setSending(false); }
  };

  const handleResolve = async (convId: number) => {
    try {
      await api.post(`/ai/conversations/${convId}/resolve`);
      toast.success("Conversation resolved");
      if (selectedConv?.id === convId) setSelectedConv(null);
      fetchConversations();
    } catch { toast.error("Failed to resolve"); }
  };

  const needsHumanCount = (counts.needs_human || 0) + (counts.needs_review || 0);

  return (
    <>
      <PageMeta title="AI Inbox | WhatsApp Messaging" description="Smart reply inbox" />
      <PageBreadCrumb pageTitle="AI Inbox" />

      <div className="flex h-[calc(100vh-180px)] gap-4 overflow-hidden">
        {/* Conversation List */}
        <div className="w-80 flex-shrink-0 flex flex-col rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] overflow-hidden">
          <div className="p-4 border-b border-gray-100 dark:border-gray-800">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-800 dark:text-white/90 text-sm">
                Inbox
                {needsHumanCount > 0 && (
                  <span className="ml-2 bg-error-500 text-white text-xs rounded-full px-1.5 py-0.5">{needsHumanCount}</span>
                )}
              </h3>
            </div>
            <div className="flex gap-1 flex-wrap">
              {["needs_human,needs_review", "all", "bot_handling", "resolved"].map((s) => (
                <button key={s} onClick={() => setFilterStatus(s)}
                  className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                    filterStatus === s
                      ? "bg-brand-500 text-white border-brand-500"
                      : "border-gray-200 dark:border-gray-700 text-gray-500 hover:bg-gray-50 dark:hover:bg-white/5"
                  }`}>
                  {s === "needs_human,needs_review" ? "Needs Attention" : s === "all" ? "All" :
                   s === "bot_handling" ? "AI Handling" : "Resolved"}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-6 text-center text-sm text-gray-400">Loading...</div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-sm text-gray-400">No conversations found</div>
            ) : (
              conversations.map((conv) => (
                <div key={conv.id}
                  onClick={() => setSelectedConv(conv)}
                  className={`p-3 cursor-pointer border-b border-gray-50 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors ${
                    selectedConv?.id === conv.id ? "bg-brand-50 dark:bg-brand-500/10" : ""
                  }`}>
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div>
                      <p className="text-sm font-medium text-gray-800 dark:text-white/90 truncate">
                        {conv.student_name || conv.phone}
                      </p>
                      <p className="text-xs text-gray-400">{conv.phone}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge color={STATUS_COLORS[conv.status] || "info"} size="sm" variant="light">
                        {STATUS_LABELS[conv.status] || conv.status}
                      </Badge>
                      {conv.unread_count > 0 && (
                        <span className="bg-brand-500 text-white text-xs rounded-full px-1.5">{conv.unread_count}</span>
                      )}
                    </div>
                  </div>
                  {conv.last_message && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{conv.last_message}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Message Thread */}
        <div className="flex-1 flex flex-col rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] overflow-hidden">
          {!selectedConv ? (
            <div className="flex-1 flex items-center justify-center text-gray-400">
              <div className="text-center">
                <div className="text-4xl mb-3">💬</div>
                <p>Select a conversation to view messages</p>
              </div>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-800 dark:text-white/90">
                    {selectedConv.student_name || selectedConv.phone}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-gray-400">{selectedConv.phone}</span>
                    <Badge color={STATUS_COLORS[selectedConv.status] || "info"} size="sm" variant="light">
                      {STATUS_LABELS[selectedConv.status]}
                    </Badge>
                    {selectedConv.ai_confidence != null && (
                      <span className="text-xs text-gray-400">
                        AI confidence: {Math.round(selectedConv.ai_confidence * 100)}%
                      </span>
                    )}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => handleResolve(selectedConv.id)}>
                  Mark Resolved
                </Button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.direction === "outbound" ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-xs lg:max-w-md xl:max-w-lg rounded-2xl px-4 py-2.5 ${
                      msg.direction === "inbound"
                        ? "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-tl-none"
                        : msg.sent_by === "bot"
                        ? "bg-brand-100 dark:bg-brand-500/20 text-brand-800 dark:text-brand-200 rounded-tr-none"
                        : "bg-success-100 dark:bg-success-500/20 text-success-800 dark:text-success-200 rounded-tr-none"
                    }`}>
                      <p className="text-sm">{msg.content}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs opacity-60">{new Date(msg.created_at).toLocaleTimeString()}</span>
                        {msg.sent_by === "bot" && (
                          <span className="text-xs opacity-60">
                            🤖 AI {msg.ai_confidence != null ? `(${Math.round(msg.ai_confidence * 100)}%)` : ""}
                          </span>
                        )}
                        {msg.sent_by === "human" && <span className="text-xs opacity-60">👤 Human</span>}
                        {msg.lead_intent && msg.direction === "inbound" && (
                          <Badge color={INTENT_COLORS[msg.lead_intent] || "info"} size="sm" variant="light">
                            {msg.lead_intent} {msg.lead_score != null ? `(${msg.lead_score})` : ""}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Human Reply Box */}
              <div className="p-4 border-t border-gray-100 dark:border-gray-800">
                <div className="flex gap-2">
                  <textarea
                    value={humanReply}
                    onChange={(e) => setHumanReply(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendHumanReply(); }}}
                    placeholder="Type a reply and press Enter (Shift+Enter for new line)..."
                    rows={2}
                    className="flex-1 resize-none rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 px-3 py-2 text-sm text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                  <Button size="sm" onClick={handleSendHumanReply} disabled={sending || !humanReply.trim()}>
                    {sending ? "Sending..." : "Send"}
                  </Button>
                </div>
                <p className="text-xs text-gray-400 mt-1">Sending as human agent. This will mark the conversation as resolved.</p>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
