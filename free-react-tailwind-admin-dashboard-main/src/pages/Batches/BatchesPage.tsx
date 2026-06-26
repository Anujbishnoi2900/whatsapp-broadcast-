import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import PageMeta from "../../components/common/PageMeta";
import PageBreadCrumb from "../../components/common/PageBreadCrumb";
import Button from "../../components/ui/button/Button";
import Badge from "../../components/ui/badge/Badge";
import { Modal } from "../../components/ui/modal";
import { useModal } from "../../hooks/useModal";
import Label from "../../components/form/Label";
import Input from "../../components/form/input/InputField";
import { Table, TableHeader, TableBody, TableRow, TableCell } from "../../components/ui/table";
import { PlusIcon } from "../../icons";
import api from "../../lib/api";

interface Batch {
  id: number;
  name: string;
  student_count: number;
  created_at: string;
}

export default function BatchesPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const modal = useModal();
  const [batchName, setBatchName] = useState("");
  const [creating, setCreating] = useState(false);

  const fetchBatches = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ data: Batch[] }>("/batches");
      setBatches(res.data.data);
    } catch {
      toast.error("Failed to load batches");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchBatches(); }, [fetchBatches]);

  const handleCreate = async () => {
    if (!batchName.trim()) { toast.error("Batch name is required"); return; }
    setCreating(true);
    try {
      await api.post("/batches", { name: batchName.trim() });
      toast.success("Batch created");
      modal.closeModal();
      setBatchName("");
      fetchBatches();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error || "Failed to create batch"
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <PageMeta title="Batches | WhatsApp Messaging" description="Manage student batches" />
      <PageBreadCrumb pageTitle="Batches" />

      <div className="space-y-4">
        <div className="flex justify-end">
          <Button size="sm" startIcon={<PlusIcon />} onClick={modal.openModal}>
            New Batch
          </Button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-gray-200 dark:border-gray-800">
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Batch Name</TableCell>
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Students</TableCell>
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Created</TableCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell className="px-5 py-8 text-center text-sm text-gray-400">Loading...</TableCell></TableRow>
              ) : batches.length === 0 ? (
                <TableRow><TableCell className="px-5 py-8 text-center text-sm text-gray-400">No batches yet</TableCell></TableRow>
              ) : (
                batches.map((b) => (
                  <TableRow key={b.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                    <TableCell className="px-5 py-3 text-sm font-medium text-gray-800 dark:text-white/90">{b.name}</TableCell>
                    <TableCell className="px-5 py-3">
                      <Badge color="info" size="sm">{b.student_count} students</Badge>
                    </TableCell>
                    <TableCell className="px-5 py-3 text-sm text-gray-500 dark:text-gray-400">
                      {new Date(b.created_at).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Modal isOpen={modal.isOpen} onClose={modal.closeModal} className="max-w-sm p-6 m-4">
        <h4 className="mb-5 text-lg font-semibold text-gray-800 dark:text-white/90">New Batch</h4>
        <div className="space-y-4">
          <div>
            <Label>Batch Name *</Label>
            <Input placeholder="e.g. Morning Batch 2024" value={batchName} onChange={(e) => setBatchName(e.target.value)} />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" size="sm" onClick={modal.closeModal}>Cancel</Button>
            <Button size="sm" onClick={handleCreate} disabled={creating}>
              {creating ? "Creating..." : "Create Batch"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
