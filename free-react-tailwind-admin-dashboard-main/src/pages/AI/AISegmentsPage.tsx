import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Badge from "../../components/ui/badge/Badge";
import { Table, TableHeader, TableBody, TableRow, TableCell } from "../../components/ui/table";
import api from "../../lib/api";

interface SegmentedContact {
  id: number;
  name: string;
  phone: string;
  batch_name: string | null;
  segment: string | null;
  engagement_score: number | null;
  delivery_rate: number | null;
  reply_rate: number | null;
  risk_score: number | null;
  last_calculated: string | null;
}

const SEG_CONFIG: Record<string, { label: string; color: "success" | "info" | "warning" | "error" | "primary" }> = {
  highly_engaged:   { label: "🔥 Highly Engaged",   color: "success" },
  moderately_engaged:{ label: "✅ Moderate",         color: "info" },
  at_risk:          { label: "⚠️ At Risk",            color: "warning" },
  dormant:          { label: "💤 Dormant",            color: "error" },
  new:              { label: "🆕 New",                color: "primary" },
};

export default function AISegmentsPage() {
  const [contacts, setContacts] = useState<SegmentedContact[]>([]);
  const [loading, setLoading]   = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [filterSeg, setFilterSeg] = useState("all");

  const fetchSegments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ data: SegmentedContact[] }>("/ai/segments");
      setContacts(res.data.data);
    } catch { toast.error("Failed to load segments"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchSegments(); }, [fetchSegments]);

  const handleTrigger = async () => {
    setTriggering(true);
    try {
      await api.post("/ai/segments/trigger");
      toast.success("Segmentation job queued! Results will update in a few minutes.");
    } catch { toast.error("Failed to trigger segmentation"); }
    finally { setTriggering(false); }
  };

  const filtered = filterSeg === "all" ? contacts : contacts.filter((c) => c.segment === filterSeg);

  // Segment counts
  const counts = contacts.reduce<Record<string, number>>((acc, c) => {
    const s = c.segment || "new";
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {});

  return (
    <>
      <PageMeta title="AI Segments | WhatsApp Messaging" description="Contact engagement segments" />
      <PageBreadCrumb pageTitle="Contact Intelligence" />

      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {Object.entries(SEG_CONFIG).map(([key, cfg]) => (
            <button key={key} onClick={() => setFilterSeg(filterSeg === key ? "all" : key)}
              className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                filterSeg === key
                  ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
                  : "border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] hover:bg-gray-50 dark:hover:bg-white/[0.02]"
              }`}>
              <p className="text-2xl font-bold text-gray-800 dark:text-white/90">{counts[key] || 0}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{cfg.label}</p>
            </button>
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Showing {filtered.length} contact{filtered.length !== 1 ? "s" : ""}
            {filterSeg !== "all" ? ` — ${SEG_CONFIG[filterSeg]?.label}` : ""}
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={fetchSegments} disabled={loading}>
              Refresh
            </Button>
            <Button size="sm" onClick={handleTrigger} disabled={triggering}>
              {triggering ? "Queuing..." : "Re-run Segmentation"}
            </Button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03]">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-200 dark:border-gray-800">
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase">Name</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase">Batch</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase">Segment</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase">Engagement</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase">Delivery %</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase">Reply %</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase">Ban Risk</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell className="px-5 py-8 text-center text-gray-400">Loading...</TableCell></TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow><TableCell className="px-5 py-8 text-center text-gray-400">
                    No contacts. Run segmentation first.
                  </TableCell></TableRow>
                ) : (
                  filtered.map((c) => {
                    const segCfg = SEG_CONFIG[c.segment || "new"] || SEG_CONFIG.new;
                    const risk = c.risk_score || 0;
                    return (
                      <TableRow key={c.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                        <TableCell className="px-5 py-3">
                          <p className="text-sm font-medium text-gray-800 dark:text-white/90">{c.name}</p>
                          <p className="text-xs text-gray-400">{c.phone}</p>
                        </TableCell>
                        <TableCell className="px-5 py-3 text-sm text-gray-500">
                          {c.batch_name || <span className="text-gray-300">—</span>}
                        </TableCell>
                        <TableCell className="px-5 py-3">
                          {c.segment ? (
                            <Badge color={segCfg.color} size="sm" variant="light">{segCfg.label}</Badge>
                          ) : (
                            <span className="text-xs text-gray-400">Not scored yet</span>
                          )}
                        </TableCell>
                        <TableCell className="px-5 py-3">
                          {c.engagement_score != null ? (
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                                <div className="h-full rounded-full bg-brand-500" style={{ width: `${c.engagement_score}%` }} />
                              </div>
                              <span className="text-xs text-gray-500">{c.engagement_score}</span>
                            </div>
                          ) : <span className="text-xs text-gray-400">—</span>}
                        </TableCell>
                        <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-400">
                          {c.delivery_rate != null ? `${c.delivery_rate}%` : "—"}
                        </TableCell>
                        <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-400">
                          {c.reply_rate != null ? `${c.reply_rate}%` : "—"}
                        </TableCell>
                        <TableCell className="px-5 py-3">
                          {c.risk_score != null ? (
                            <Badge
                              color={risk > 0.7 ? "error" : risk > 0.4 ? "warning" : "success"}
                              size="sm" variant="light">
                              {risk > 0.7 ? "🔴 High" : risk > 0.4 ? "🟡 Medium" : "🟢 Low"}
                            </Badge>
                          ) : <span className="text-xs text-gray-400">—</span>}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </div>
    </>
  );
}
