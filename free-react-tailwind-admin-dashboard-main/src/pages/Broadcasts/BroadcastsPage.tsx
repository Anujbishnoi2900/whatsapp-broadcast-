import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Badge from "../../components/ui/badge/Badge";
import { Table, TableHeader, TableBody, TableRow, TableCell } from "../../components/ui/table";
import { PlusIcon } from "../../icons";
import api from "../../lib/api";
import { useSocket } from "../../hooks/useSocket";

interface Broadcast {
  id: number;
  name: string;
  template_name: string;
  status: "pending" | "running" | "completed" | "failed";
  total: number;
  sent: number;
  failed: number;
  created_at: string;
}

interface ProgressEvent {
  broadcastId: number;
  sent: number;
  failed: number;
  total: number;
}

const statusColor: Record<string, "success" | "warning" | "error" | "info" | "primary"> = {
  completed: "success",
  running:   "warning",
  failed:    "error",
  pending:   "info",
};

export default function BroadcastsPage() {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBroadcasts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ data: Broadcast[] }>("/broadcasts");
      setBroadcasts(res.data.data);
    } catch {
      toast.error("Failed to load broadcasts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchBroadcasts(); }, [fetchBroadcasts]);

  // Real-time progress updates
  useSocket<ProgressEvent>("broadcast:progress", (data) => {
    setBroadcasts((prev) =>
      prev.map((b) =>
        b.id === data.broadcastId
          ? { ...b, sent: data.sent, failed: data.failed, status: "running" }
          : b
      )
    );
  });

  useSocket<ProgressEvent>("broadcast:completed", (data) => {
    setBroadcasts((prev) =>
      prev.map((b) =>
        b.id === data.broadcastId
          ? { ...b, sent: data.sent, failed: data.failed, status: "completed" }
          : b
      )
    );
  });

  return (
    <>
      <PageMeta title="Broadcasts | WhatsApp Messaging" description="Manage broadcast campaigns" />
      <PageBreadCrumb pageTitle="Broadcasts" />

      <div className="space-y-4">
        <div className="flex justify-end">
          <Link to="/broadcasts/create">
            <Button size="sm" startIcon={<PlusIcon />}>New Broadcast</Button>
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-gray-200 dark:border-gray-800">
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Name</TableCell>
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Template</TableCell>
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Status</TableCell>
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Progress</TableCell>
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Date</TableCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell className="px-5 py-8 text-center text-sm text-gray-400">Loading...</TableCell></TableRow>
              ) : broadcasts.length === 0 ? (
                <TableRow><TableCell className="px-5 py-8 text-center text-sm text-gray-400">No broadcasts yet</TableCell></TableRow>
              ) : (
                broadcasts.map((b) => {
                  const pct = b.total > 0 ? Math.round(((b.sent + b.failed) / b.total) * 100) : 0;
                  return (
                    <TableRow key={b.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                      <TableCell className="px-5 py-3 text-sm font-medium text-gray-800 dark:text-white/90">{b.name}</TableCell>
                      <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-400">{b.template_name}</TableCell>
                      <TableCell className="px-5 py-3">
                        <Badge color={statusColor[b.status] || "info"} size="sm">
                          {b.status.charAt(0).toUpperCase() + b.status.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-gray-100 rounded-full dark:bg-gray-800 min-w-[80px]">
                            <div
                              className="h-2 rounded-full bg-brand-500 transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-500 whitespace-nowrap">
                            {b.sent}/{b.total}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="px-5 py-3 text-sm text-gray-500 dark:text-gray-400">
                        {new Date(b.created_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </>
  );
}
