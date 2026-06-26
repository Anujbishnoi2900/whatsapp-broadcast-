import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Label from "../../components/form/Label";
import Input from "../../components/form/input/InputField";
import Select from "../../components/form/Select";
import MultiSelect from "../../components/form/MultiSelect";
import api from "../../lib/api";

interface Template { id: number; name: string; body: string; variables: string[] }
interface Batch    { id: number; name: string; student_count: number }
interface Student  { id: number; name: string; phone: string; batch_name: string | null }

export default function CreateBroadcastPage() {
  const navigate = useNavigate();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [batches, setBatches]     = useState<Batch[]>([]);
  const [students, setStudents]   = useState<Student[]>([]);

  const [broadcastName, setBroadcastName] = useState("");
  const [templateId, setTemplateId]       = useState("");
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [filterBatch, setFilterBatch]     = useState("");
  const [submitting, setSubmitting]       = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [tRes, bRes] = await Promise.all([
        api.get<{ data: Template[] }>("/templates"),
        api.get<{ data: Batch[] }>("/batches"),
      ]);
      setTemplates(tRes.data.data);
      setBatches(bRes.data.data);
    } catch {
      toast.error("Failed to load data");
    }
  }, []);

  const fetchStudents = useCallback(async () => {
    try {
      const params: Record<string, string | number> = { limit: 500 };
      if (filterBatch) params.batchId = filterBatch;
      const res = await api.get<{ data: Student[] }>("/students", { params });
      setStudents(res.data.data);
    } catch {
      toast.error("Failed to load students");
    }
  }, [filterBatch]);

  useEffect(() => { fetchData(); }, [fetchData]);
  useEffect(() => { fetchStudents(); }, [fetchStudents]);

  const selectedTemplate = templates.find((t) => String(t.id) === templateId);

  const handleSubmit = async () => {
    if (!broadcastName.trim()) { toast.error("Broadcast name is required"); return; }
    if (!templateId)           { toast.error("Please select a template"); return; }
    if (selectedStudents.length === 0) { toast.error("Select at least one student"); return; }

    setSubmitting(true);
    try {
      await api.post("/broadcasts", {
        name:       broadcastName.trim(),
        template_id: Number(templateId),
        studentIds:  selectedStudents.map(Number),
      });
      toast.success("Broadcast created and queued!");
      navigate("/broadcasts");
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          "Failed to create broadcast"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const templateOptions = templates.map((t) => ({ value: String(t.id), label: t.name }));
  const batchOptions    = [
    { value: "", label: "All Batches" },
    ...batches.map((b) => ({ value: String(b.id), label: `${b.name} (${b.student_count})` })),
  ];
  const studentOptions  = students.map((s) => ({
    value: String(s.id),
    text:  `${s.name} — ${s.phone}${s.batch_name ? ` (${s.batch_name})` : ""}`,
  }));

  return (
    <>
      <PageMeta title="Create Broadcast | WhatsApp Messaging" description="Create a new broadcast campaign" />
      <PageBreadCrumb pageTitle="Create Broadcast" />

      <div className="max-w-2xl space-y-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/[0.03] space-y-5">
          {/* Broadcast Name */}
          <div>
            <Label>Broadcast Name *</Label>
            <Input
              placeholder="e.g. Fee Reminder — June 2024"
              value={broadcastName}
              onChange={(e) => setBroadcastName(e.target.value)}
            />
          </div>

          {/* Template */}
          <div>
            <Label>Message Template *</Label>
            <Select
              options={templateOptions}
              placeholder="Select a template"
              onChange={setTemplateId}
            />
            {selectedTemplate && (
              <div className="mt-2 rounded-lg bg-gray-50 dark:bg-gray-800 p-3 text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                {selectedTemplate.body}
              </div>
            )}
          </div>

          {/* Batch filter */}
          <div>
            <Label>Filter Students by Batch</Label>
            <Select
              options={batchOptions}
              placeholder="All Batches"
              onChange={(v) => { setFilterBatch(v); setSelectedStudents([]); }}
              defaultValue=""
            />
          </div>

          {/* Student multi-select */}
          <div>
            <MultiSelect
              label={`Select Students * (${students.length} available)`}
              options={studentOptions}
              value={selectedStudents}
              onChange={setSelectedStudents}
              placeholder="Search and select students..."
            />
            {selectedStudents.length > 0 && (
              <p className="mt-1 text-xs text-gray-500">
                {selectedStudents.length} student{selectedStudents.length !== 1 ? "s" : ""} selected
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/broadcasts")}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Creating..." : `Send to ${selectedStudents.length} Student${selectedStudents.length !== 1 ? "s" : ""}`}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
