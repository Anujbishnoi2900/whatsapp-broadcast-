import { useEffect, useState, useCallback } from "react";
import Chart from "react-apexcharts";
import type { ApexOptions } from "apexcharts";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import Badge from "../../components/ui/badge/Badge";
import { GroupIcon, PaperPlaneIcon, CheckCircleIcon, AlertIcon } from "../../icons";
import api from "../../lib/api";
import { useSocket } from "../../hooks/useSocket";

interface DashboardStats {
  totalStudents: number;
  totalBroadcasts: number;
  sentToday: number;
  successRate: number;
}

interface ChartDay {
  date: string;
  sent: number;
  failed: number;
}

interface WhatsAppStatus {
  status: "initializing" | "qr" | "ready" | "disconnected" | "failed";
}

const statusConfig: Record<
  string,
  { label: string; color: "success" | "error" | "warning" | "info" | "primary" }
> = {
  ready:        { label: "Connected",    color: "success" },
  qr:           { label: "Awaiting QR",  color: "warning" },
  initializing: { label: "Initializing", color: "info" },
  disconnected: { label: "Disconnected", color: "error" },
  failed:       { label: "Failed",       color: "error" },
};

export default function Home() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [chartData, setChartData] = useState<ChartDay[]>([]);
  const [waStatus, setWaStatus] = useState<string>("initializing");
  const [loadingStats, setLoadingStats] = useState(true);

  const fetchStats = useCallback(async () => {
    try {
      const [statsRes, chartRes] = await Promise.all([
        api.get<{ data: DashboardStats }>("/dashboard/stats"),
        api.get<{ data: ChartDay[] }>("/dashboard/chart"),
      ]);
      setStats(statsRes.data.data);
      setChartData(chartRes.data.data);
    } catch {
      toast.error("Failed to load dashboard data");
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Real-time WhatsApp status
  useSocket<WhatsAppStatus>("whatsapp:status", (data) => setWaStatus(data.status));
  useSocket<WhatsAppStatus>("whatsapp:ready", () => setWaStatus("ready"));
  useSocket<WhatsAppStatus>("whatsapp:disconnected", () => setWaStatus("disconnected"));
  useSocket<WhatsAppStatus>("whatsapp:failed", () => setWaStatus("failed"));

  // Refresh stats when a broadcast completes
  useSocket("broadcast:completed", () => fetchStats());

  const chartOptions: ApexOptions = {
    colors: ["#465fff", "#ef4444"],
    chart: {
      fontFamily: "Outfit, sans-serif",
      type: "bar",
      height: 200,
      toolbar: { show: false },
    },
    plotOptions: {
      bar: { horizontal: false, columnWidth: "45%", borderRadius: 4, borderRadiusApplication: "end" },
    },
    dataLabels: { enabled: false },
    stroke: { show: true, width: 3, colors: ["transparent"] },
    xaxis: {
      categories: chartData.map((d) => d.date.slice(5)),
      axisBorder: { show: false },
      axisTicks: { show: false },
    },
    legend: { show: true, position: "top", horizontalAlign: "left", fontFamily: "Outfit" },
    grid: { yaxis: { lines: { show: true } } },
    fill: { opacity: 1 },
    tooltip: { x: { show: false }, y: { formatter: (val) => `${val}` } },
  };

  const chartSeries = [
    { name: "Sent",   data: chartData.map((d) => d.sent) },
    { name: "Failed", data: chartData.map((d) => d.failed) },
  ];

  const statusInfo = statusConfig[waStatus] || statusConfig.initializing;

  return (
    <>
      <PageMeta
        title="Dashboard | WhatsApp Bulk Messaging"
        description="Institute WhatsApp Bulk Messaging Dashboard"
      />

      <div className="grid grid-cols-12 gap-4 md:gap-6">
        {/* ── Stat Cards ── */}
        <div className="col-span-12 xl:col-span-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6">
            {/* Total Students */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6">
              <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
                <GroupIcon className="text-gray-800 size-6 dark:text-white/90" />
              </div>
              <div className="flex items-end justify-between mt-5">
                <div>
                  <span className="text-sm text-gray-500 dark:text-gray-400">Total Students</span>
                  <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
                    {loadingStats ? "—" : (stats?.totalStudents ?? 0).toLocaleString()}
                  </h4>
                </div>
              </div>
            </div>

            {/* Total Broadcasts */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6">
              <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
                <PaperPlaneIcon className="text-gray-800 size-6 dark:text-white/90" />
              </div>
              <div className="flex items-end justify-between mt-5">
                <div>
                  <span className="text-sm text-gray-500 dark:text-gray-400">Total Broadcasts</span>
                  <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
                    {loadingStats ? "—" : (stats?.totalBroadcasts ?? 0).toLocaleString()}
                  </h4>
                </div>
              </div>
            </div>

            {/* Sent Today */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6">
              <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
                <CheckCircleIcon className="text-gray-800 size-6 dark:text-white/90" />
              </div>
              <div className="flex items-end justify-between mt-5">
                <div>
                  <span className="text-sm text-gray-500 dark:text-gray-400">Messages Sent Today</span>
                  <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
                    {loadingStats ? "—" : (stats?.sentToday ?? 0).toLocaleString()}
                  </h4>
                </div>
              </div>
            </div>

            {/* Success Rate */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6">
              <div className="flex items-center justify-center w-12 h-12 bg-gray-100 rounded-xl dark:bg-gray-800">
                <AlertIcon className="text-gray-800 size-6 dark:text-white/90" />
              </div>
              <div className="flex items-end justify-between mt-5">
                <div>
                  <span className="text-sm text-gray-500 dark:text-gray-400">Success Rate</span>
                  <h4 className="mt-2 font-bold text-gray-800 text-title-sm dark:text-white/90">
                    {loadingStats ? "—" : `${stats?.successRate ?? 0}%`}
                  </h4>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── WhatsApp Status Card ── */}
        <div className="col-span-12 xl:col-span-4">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6 h-full flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90 mb-4">
                WhatsApp Status
              </h3>
              <div className="flex items-center gap-3">
                <Badge color={statusInfo.color} variant="light">
                  {statusInfo.label}
                </Badge>
              </div>
              <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                {waStatus === "ready"
                  ? "WhatsApp is connected and ready to send messages."
                  : waStatus === "qr"
                  ? "Scan the QR code on the WhatsApp Connect page."
                  : waStatus === "failed"
                  ? "Connection failed. Go to WhatsApp Connect to retry."
                  : "WhatsApp is initializing. Please wait."}
              </p>
            </div>
            <a
              href="/whatsapp"
              className="mt-4 inline-flex items-center text-sm font-medium text-brand-500 hover:text-brand-600"
            >
              Manage Connection →
            </a>
          </div>
        </div>

        {/* ── 7-Day Chart ── */}
        <div className="col-span-12">
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white px-5 pt-5 dark:border-gray-800 dark:bg-white/[0.03] sm:px-6 sm:pt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
                Messages — Last 7 Days
              </h3>
            </div>
            {chartData.length > 0 ? (
              <div className="max-w-full overflow-x-auto">
                <div className="-ml-5 min-w-[500px] xl:min-w-full pl-2">
                  <Chart options={chartOptions} series={chartSeries} type="bar" height={200} />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-40 text-sm text-gray-400">
                {loadingStats ? "Loading chart..." : "No message data yet"}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
