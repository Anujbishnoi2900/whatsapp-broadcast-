import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Badge from "../../components/ui/badge/Badge";
import Select from "../../components/form/Select";
import Label from "../../components/form/Label";
import Input from "../../components/form/input/InputField";
import { Table, TableHeader, TableBody, TableRow, TableCell } from "../../components/ui/table";
import api from "../../lib/api";

interface Broadcast { id: number; name: string }
interface MessageLog {
  id: number;
  broadcast_id: number;
  student_id: number;
  student_name: string | null;
  phone: string;
  message_text: string;
  status: "queued" | "sent" | "failed";
  error: string | null;
  sent_at: string | null;
  created_at: string;
}

const statusColor: Record<string, "success" | "error" | "warning" | "info"> = {
  sent:   "success",
  failed: "error",
  queued: "warning",
};

export default function MessageHistoryPage() {
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [logs, setLogs]             = useState<MessageLog[]>([]);
  const [loading, setLoading]       = useState(false);

  const [broadcastId, setBroadcastId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom]       = useState("");
  const [dateTo, setDateTo]           = useState("");

  const fetchBroadcasts = useCallback(async () => {
    try {
      const res = await api.get<{ data: Broadcast[] }>("/broadcasts");
      setBroadcasts(res.data.data);
    } catch {
      // non-critical
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    if (!broadcastId) return;
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter) params.status   = statusFilter;
      if (dateFrom)     params.dateFrom = dateFrom;
      if (dateTo)       params.dateTo   = dateTo;
      const res = await api.get<{ data: MessageLog[] }>(
        `/broadcasts/${broadcastId}/logs`,
        { params }
      );
      setLogs(res.data.data);
    } catch {
      toast.error("Failed to load message logs");
    } finally {
      setLoading(false);
    }
  }, [broadcastId, statusFilter, dateFrom, dateTo]);

  useEffect(() => { fetchBroadcasts(); }, [fetchBroadcasts]);
  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const broadcastOptions = [
    { value: "", label: "Select a broadcast" },
    ...broadcasts.map((b) => ({ value: String(b.id), label: b.name })),
  ];

  const statusOptions = [
    { value: "",       label: "All Statuses" },
    { value: "sent",   label: "Sent" },
    { value: "failed", label: "Failed" },
    { value: "queued", label: "Queued" },
  ];

  return (
    <>
      <PageMeta title="Message History | WhatsApp Messaging" description="View message delivery logs" />
      <PageBreadCrumb pageTitle="Message History" />

      <div className="space-y-4">
        {/* Filters */}
        <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label>Broadcast *</Label>
              <Select options={broadcastOptions} placeholder="Select broadcast" onChange={setBroadcastId} />
            </div>
            <div>
              <Label>Status</Label>
              <Select options={statusOptions} placeholder="All Statuses" onChange={setStatusFilter} defaultValue="" />
            </div>
            <div>
              <Label>From Date</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div>
              <Label>To Date</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Button size="sm" onClick={fetchLogs} disabled={!broadcastId || loading}>
              {loading ? "Loading..." : "Load Logs"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => { setStatusFilter(""); setDateFrom(""); setDateTo(""); }}>
              Clear Filters
            </Button>
          </div>
        </div>

        {/* Table */}
        {broadcastId && (
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
            <div className="px-5 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <span className="text-sm text-gray-500">{logs.length} message{logs.length !== 1 ? "s" : ""}</span>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-200 dark:border-gray-800">
                    <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Student</TableCell>
                    <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Phone</TableCell>
                    <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Status</TableCell>
                    <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Sent At</TableCell>
                    <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Message</TableCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell className="px-5 py-8 text-center text-sm text-gray-400">Loading...</TableCell></TableRow>
                  ) : logs.length === 0 ? (
                    <TableRow><TableCell className="px-5 py-8 text-center text-sm text-gray-400">No logs found</TableCell></TableRow>
                  ) : (
                    logs.map((log) => (
                      <TableRow key={log.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                        <TableCell className="px-5 py-3 text-sm font-medium text-gray-800 dark:text-white/90">
                          {log.student_name || `#${log.student_id}`}
                        </TableCell>
                        <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-400">{log.phone}</TableCell>
                        <TableCell className="px-5 py-3">
                          <Badge color={statusColor[log.status] || "info"} size="sm">
                            {log.status.charAt(0).toUpperCase() + log.status.slice(1)}
                          </Badge>
                          {log.error && (
                            <p className="mt-1 text-xs text-error-500 max-w-xs truncate" title={log.error}>{log.error}</p>
                          )}
                        </TableCell>
                        <TableCell className="px-5 py-3 text-sm text-gray-500 dark:text-gray-400">
                          {log.sent_at ? new Date(log.sent_at).toLocaleString() : "—"}
                        </TableCell>
                        <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-400 max-w-xs truncate" title={log.message_text}>
                          {log.message_text}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
