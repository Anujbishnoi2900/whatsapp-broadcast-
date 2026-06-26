import { useState, useCallback, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Badge from "../../components/ui/badge/Badge";
import Alert from "../../components/ui/alert/Alert";
import api from "../../lib/api";
import { useSocket } from "../../hooks/useSocket";

type WAStatus = "initializing" | "qr" | "ready" | "disconnected" | "failed";

interface StatusEvent { status: WAStatus }
interface QREvent     { qr: string }

const statusConfig: Record<WAStatus, { label: string; color: "success" | "error" | "warning" | "info"; alertVariant: "success" | "error" | "warning" | "info"; alertTitle: string; alertMsg: string }> = {
  ready:        { label: "Connected",    color: "success", alertVariant: "success", alertTitle: "WhatsApp Connected",    alertMsg: "Your WhatsApp account is connected and ready to send messages." },
  qr:           { label: "Scan QR",      color: "warning", alertVariant: "warning", alertTitle: "Scan QR Code",          alertMsg: "Open WhatsApp on your phone → Linked Devices → Link a Device → Scan the QR code below." },
  initializing: { label: "Initializing", color: "info",    alertVariant: "info",    alertTitle: "Initializing",          alertMsg: "WhatsApp engine is starting up. Please wait a moment." },
  disconnected: { label: "Disconnected", color: "error",   alertVariant: "error",   alertTitle: "Disconnected",          alertMsg: "WhatsApp session was disconnected. The system will attempt to reconnect automatically." },
  failed:       { label: "Failed",       color: "error",   alertVariant: "error",   alertTitle: "Connection Failed",     alertMsg: "Could not connect to WhatsApp after multiple attempts. Please logout and try again." },
};

export default function QRPage() {
  const [status, setStatus] = useState<WAStatus>("initializing");
  const [qr, setQr]         = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Socket.IO events
  useSocket<StatusEvent>("whatsapp:status",       (d) => setStatus(d.status));
  useSocket<QREvent>    ("qr",                    (d) => { setQr(d.qr); setStatus("qr"); });
  useSocket             ("whatsapp:ready",         ()  => { setStatus("ready"); setQr(null); toast.success("WhatsApp connected!"); });
  useSocket             ("whatsapp:disconnected",  ()  => setStatus("disconnected"));
  useSocket             ("whatsapp:failed",        ()  => setStatus("failed"));
  useSocket             ("whatsapp:logged_out",    ()  => { setStatus("initializing"); setQr(null); });

  // Fetch current status on mount
  const fetchStatus = useCallback(async () => {
    try {
      const res = await api.get<{ data: { status: WAStatus; qr: string | null } }>("/whatsapp/status");
      setStatus(res.data.data.status);
      if (res.data.data.qr) setQr(res.data.data.qr);
    } catch {
      // non-critical
    }
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  const handleLogout = async () => {
    if (!confirm("Disconnect WhatsApp session?")) return;
    setLoggingOut(true);
    try {
      await api.post("/whatsapp/logout");
      toast.success("WhatsApp logged out");
    } catch {
      toast.error("Logout failed");
    } finally {
      setLoggingOut(false);
    }
  };

  const cfg = statusConfig[status] || statusConfig.initializing;

  return (
    <>
      <PageMeta title="WhatsApp Connect | Messaging" description="Connect your WhatsApp account" />
      <PageBreadCrumb pageTitle="WhatsApp Connect" />

      <div className="max-w-lg space-y-6">
        {/* Status card */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Connection Status</h3>
            <Badge color={cfg.color}>{cfg.label}</Badge>
          </div>
          <Alert variant={cfg.alertVariant} title={cfg.alertTitle} message={cfg.alertMsg} />
        </div>

        {/* QR Code */}
        {status === "qr" && qr && (
          <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03] flex flex-col items-center gap-4">
            <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Scan with WhatsApp</h3>
            <div className="p-4 bg-white rounded-xl border border-gray-200">
              <QRCodeSVG value={qr} size={220} level="M" />
            </div>
            <p className="text-xs text-center text-gray-400 max-w-xs">
              QR code expires in ~60 seconds. A new one will appear automatically if it expires.
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <Button variant="outline" size="sm" onClick={fetchStatus}>
            Refresh Status
          </Button>
          {(status === "ready" || status === "disconnected" || status === "failed") && (
            <Button size="sm" variant="outline" onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? "Logging out..." : "Logout WhatsApp"}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
