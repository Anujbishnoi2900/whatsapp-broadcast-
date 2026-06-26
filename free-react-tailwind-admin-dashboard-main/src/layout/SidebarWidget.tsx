import { useState, useEffect } from "react";
import api from "../lib/api";
import { useSocket } from "../hooks/useSocket";

export default function SidebarWidget() {
  const [waStatus, setWaStatus] = useState("initializing");
  const [messagesToday, setMessagesToday] = useState(0);
  const [queueActive, setQueueActive] = useState(false);

  // Fetch messages today on mount
  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get<{ data: { sentToday: number } }>("/dashboard/stats");
        setMessagesToday(res.data.data.sentToday);
      } catch {
        // Non-critical
      }
    };
    fetchStats();
  }, []);

  // Listen to WhatsApp status updates
  useSocket("whatsapp:status", (data) => setWaStatus(data.status));
  useSocket("whatsapp:ready", () => setWaStatus("ready"));
  useSocket("whatsapp:disconnected", () => setWaStatus("disconnected"));
  useSocket("whatsapp:failed", () => setWaStatus("failed"));

  // Listen to broadcast progress for queue status
  useSocket("broadcast:progress", () => setQueueActive(true));
  useSocket("broadcast:completed", () => {
    setQueueActive(false);
    // Refresh stats when broadcast completes
    api.get<{ data: { sentToday: number } }>("/dashboard/stats").then((res) => {
      setMessagesToday(res.data.data.sentToday);
    }).catch(() => {});
  });

  const isConnected = waStatus === "ready";

  return (
    <div
      className="mx-auto mb-10 w-full max-w-60 rounded-2xl bg-gray-50 px-4 py-5 dark:bg-white/[0.03]"
    >
      <h3 className="mb-3 font-semibold text-gray-900 dark:text-white">
        WhatsApp Status
      </h3>
      <div className="space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-gray-500 dark:text-gray-400">Connected:</span>
          <span className={`font-medium ${isConnected ? "text-success-500" : "text-error-500"}`}>
            {isConnected ? "Yes" : "No"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-gray-500 dark:text-gray-400">Messages Today:</span>
          <span className="font-medium text-gray-900 dark:text-white">{messagesToday}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-gray-500 dark:text-gray-400">Queue Active:</span>
          <span className={`font-medium ${queueActive ? "text-brand-500" : "text-gray-500"}`}>
            {queueActive ? "Running" : "Idle"}
          </span>
        </div>
      </div>
    </div>
  );
}
