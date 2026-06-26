import { useEffect } from "react";
import toast from "react-hot-toast";
import { useSocket } from "../../hooks/useSocket";

interface HotLeadData {
  phone: string;
  score: number;
  summary: string;
}

export default function HotLeadToast() {
  useSocket<HotLeadData>("lead:hot", (data) => {
    toast.custom((t) => (
      <div className={`${t.visible ? "animate-enter" : "animate-leave"} max-w-sm w-full bg-white dark:bg-gray-900 shadow-lg rounded-2xl pointer-events-auto flex ring-1 ring-red-200 dark:ring-red-500/20`}>
        <div className="flex-1 w-0 p-4">
          <div className="flex items-start">
            <div className="flex-shrink-0 pt-0.5 text-2xl">🔥</div>
            <div className="ml-3 flex-1">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">Hot Lead Detected!</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {data.phone} — Score: {data.score}/100
              </p>
              <p className="mt-0.5 text-xs text-gray-400">{data.summary}</p>
            </div>
          </div>
        </div>
        <div className="flex border-l border-gray-100 dark:border-gray-800">
          <button
            onClick={() => { toast.dismiss(t.id); window.location.href = "/ai/inbox"; }}
            className="w-full border border-transparent rounded-none rounded-r-2xl p-4 flex items-center justify-center text-sm font-medium text-brand-600 hover:text-brand-500 focus:outline-none"
          >
            View
          </button>
        </div>
      </div>
    ), { duration: 8000 });
  });

  return null;
}
