import { useState, useRef } from "react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Alert from "../../components/ui/alert/Alert";
import api from "../../lib/api";

interface ImportResult {
  total: number;
  inserted: number;
  skipped: number;
  errors: { row: number | null; reason: string }[];
}

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setFile(f);
    setResult(null);
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error("Please select an Excel file first");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    setLoading(true);
    try {
      const res = await api.post<ImportResult>("/students/import", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(res.data);
      toast.success(`Import complete: ${res.data.inserted} students added`);
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          "Import failed"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <>
      <PageMeta title="Import Students | WhatsApp Messaging" description="Bulk import students from Excel" />
      <PageBreadCrumb pageTitle="Import Students" />

      <div className="max-w-2xl space-y-6">
        {/* Instructions */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
          <h3 className="mb-3 text-base font-semibold text-gray-800 dark:text-white/90">
            Excel File Format
          </h3>
          <p className="mb-3 text-sm text-gray-500 dark:text-gray-400">
            Your Excel file must contain the following columns (header row required):
          </p>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700">
                  <th className="py-2 pr-4 text-left font-medium text-gray-700 dark:text-gray-300">Column</th>
                  <th className="py-2 pr-4 text-left font-medium text-gray-700 dark:text-gray-300">Required</th>
                  <th className="py-2 text-left font-medium text-gray-700 dark:text-gray-300">Example</th>
                </tr>
              </thead>
              <tbody className="text-gray-600 dark:text-gray-400">
                <tr><td className="py-1.5 pr-4 font-mono">name</td><td className="pr-4">Yes</td><td>Rahul Sharma</td></tr>
                <tr><td className="py-1.5 pr-4 font-mono">phone</td><td className="pr-4">Yes</td><td>919876543210</td></tr>
                <tr><td className="py-1.5 pr-4 font-mono">batch_id</td><td className="pr-4">No</td><td>1</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Upload */}
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03]">
          <h3 className="mb-4 text-base font-semibold text-gray-800 dark:text-white/90">
            Upload File
          </h3>
          <div className="space-y-4">
            <div
              className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-300 p-8 cursor-pointer hover:border-brand-400 dark:border-gray-700 dark:hover:border-brand-600 transition-colors"
              onClick={() => fileRef.current?.click()}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFileChange}
              />
              <svg className="mb-3 size-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {file ? (
                <p className="text-sm font-medium text-brand-500">{file.name}</p>
              ) : (
                <>
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Click to select Excel file</p>
                  <p className="mt-1 text-xs text-gray-400">.xlsx or .xls — max 10 MB</p>
                </>
              )}
            </div>

            <div className="flex gap-3">
              <Button size="sm" onClick={handleUpload} disabled={!file || loading} className="flex-1">
                {loading ? "Importing..." : "Import Students"}
              </Button>
              {(file || result) && (
                <Button size="sm" variant="outline" onClick={handleReset}>
                  Reset
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Result */}
        {result && (
          <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03] space-y-4">
            <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">Import Result</h3>

            <Alert
              variant={result.inserted > 0 ? "success" : "warning"}
              title={result.inserted > 0 ? "Import Successful" : "No Records Inserted"}
              message={`Parsed ${result.total} rows — ${result.inserted} inserted, ${result.skipped} skipped`}
            />

            {result.errors.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                  Skipped rows ({result.errors.length}):
                </p>
                <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700">
                  {result.errors.map((e, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 px-3 py-2 border-b border-gray-100 dark:border-gray-800 last:border-0 text-sm"
                    >
                      {e.row && (
                        <span className="shrink-0 font-mono text-xs text-gray-400">Row {e.row}</span>
                      )}
                      <span className="text-error-600 dark:text-error-400">{e.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
