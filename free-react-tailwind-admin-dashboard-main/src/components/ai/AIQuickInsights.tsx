import { useEffect, useState } from "react";
import { Link } from "react-router";
import api from "../../lib/api";

interface Insights {
  insights: string[];
  recommendations: string[];
  bestWindow: string;
}

export default function AIQuickInsights() {
  const [insights, setInsights] = useState<Insights | null>(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(false);

  useEffect(() => {
    api.get<{ data: Insights }>("/ai/analytics/insights")
      .then((res) => setInsights(res.data.data))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="rounded-2xl border border-brand-200 dark:border-brand-500/20 bg-gradient-to-br from-brand-50 to-white dark:from-brand-500/10 dark:to-white/[0.02] p-5 h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-xl">✨</span>
          <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">AI Campaign Insights</h3>
        </div>
        <Link to="/ai/insights" className="text-xs font-medium text-brand-500 hover:text-brand-600">View all →</Link>
      </div>

      {loading && (
        <div className="space-y-2">
          {[1,2,3].map((i) => <div key={i} className="h-4 rounded bg-gray-100 dark:bg-gray-800 animate-pulse" />)}
        </div>
      )}

      {error && (
        <p className="text-sm text-gray-400">
          Set your <code className="text-xs bg-gray-100 dark:bg-gray-800 px-1 rounded">OPENAI_API_KEY</code> to enable AI insights.
        </p>
      )}

      {insights && !loading && (
        <div className="space-y-3">
          {insights.bestWindow && (
            <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-brand-100 dark:border-brand-500/10 px-3 py-2">
              <p className="text-xs font-medium text-brand-600 dark:text-brand-400 uppercase tracking-wide">Best Send Window</p>
              <p className="text-sm text-gray-800 dark:text-white/90 mt-0.5 font-medium">{insights.bestWindow}</p>
            </div>
          )}
          <ul className="space-y-2">
            {insights.insights.slice(0, 3).map((insight, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400">
                <span className="mt-0.5 text-brand-400">•</span>
                <span>{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
