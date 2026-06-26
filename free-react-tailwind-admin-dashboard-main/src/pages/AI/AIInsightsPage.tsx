import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import api from "../../lib/api";

interface Insights {
  insights: string[];
  recommendations: string[];
  bestWindow: string;
  bestTemplate: string;
}

export default function AIInsightsPage() {
  const [insights, setInsights] = useState<Insights | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastFetched, setLastFetched] = useState<string | null>(null);

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ data: Insights }>("/ai/analytics/insights");
      setInsights(res.data.data);
      setLastFetched(new Date().toLocaleTimeString());
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || "Failed to load AI insights");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchInsights(); }, [fetchInsights]);

  return (
    <>
      <PageMeta title="AI Insights | WhatsApp Messaging" description="AI-powered campaign insights" />
      <PageBreadCrumb pageTitle="AI Campaign Insights" />

      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">
              ✨ AI Campaign Analyst
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Based on your last 30 days of broadcasts. Cached for 24h.
              {lastFetched && <span className="ml-2 text-xs">Last updated: {lastFetched}</span>}
            </p>
          </div>
          <Button size="sm" onClick={fetchInsights} disabled={loading}>
            {loading ? "Analysing..." : "Refresh"}
          </Button>
        </div>

        {loading && !insights && (
          <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-8 text-center text-gray-400">
            <div className="text-3xl mb-3">🤖</div>
            <p>AI is analysing your campaigns...</p>
          </div>
        )}

        {insights && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Best send window */}
            <div className="rounded-2xl border border-brand-200 dark:border-brand-500/20 bg-brand-50 dark:bg-brand-500/10 p-5">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xl">⏰</span>
                <h3 className="font-semibold text-brand-700 dark:text-brand-400">Best Send Window</h3>
              </div>
              <p className="text-brand-800 dark:text-brand-300 font-medium">{insights.bestWindow}</p>
              <p className="text-xs text-brand-600 dark:text-brand-500 mt-1">
                Schedule your next broadcast during this window for maximum delivery.
              </p>
            </div>

            {/* Best template */}
            <div className="rounded-2xl border border-success-200 dark:border-success-500/20 bg-success-50 dark:bg-success-500/10 p-5">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xl">🏆</span>
                <h3 className="font-semibold text-success-700 dark:text-success-400">Best Template</h3>
              </div>
              <p className="text-success-800 dark:text-success-300 font-medium">{insights.bestTemplate}</p>
              <p className="text-xs text-success-600 dark:text-success-500 mt-1">
                This template has the highest delivery rate in your campaigns.
              </p>
            </div>

            {/* Insights */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-5">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xl">📊</span>
                <h3 className="font-semibold text-gray-800 dark:text-white/90">Data Insights</h3>
              </div>
              <ul className="space-y-3">
                {insights.insights.map((insight, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="mt-0.5 flex-shrink-0 w-5 h-5 rounded-full bg-brand-100 dark:bg-brand-500/20 flex items-center justify-center text-xs font-bold text-brand-600 dark:text-brand-400">
                      {i + 1}
                    </span>
                    <span className="text-sm text-gray-700 dark:text-gray-300">{insight}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Recommendations */}
            <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-5">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xl">💡</span>
                <h3 className="font-semibold text-gray-800 dark:text-white/90">Recommendations</h3>
              </div>
              <ul className="space-y-3">
                {insights.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="mt-0.5 flex-shrink-0 text-warning-500">→</span>
                    <span className="text-sm text-gray-700 dark:text-gray-300">{rec}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
