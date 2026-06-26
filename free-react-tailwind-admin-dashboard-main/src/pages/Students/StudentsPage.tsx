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
import Select from "../../components/form/Select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
} from "../../components/ui/table";
import { PencilIcon, TrashBinIcon, PlusIcon } from "../../icons";
import api from "../../lib/api";

interface Batch {
  id: number;
  name: string;
}

interface Student {
  id: number;
  name: string;
  phone: string;
  batch_id: number | null;
  batch_name: string | null;
  created_at: string;
}

interface StudentsResponse {
  data: Student[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [filterBatch, setFilterBatch] = useState("");
  const [loading, setLoading] = useState(true);

  // Create modal
  const createModal = useModal();
  const [createName, setCreateName] = useState("");
  const [createPhone, setCreatePhone] = useState("");
  const [createBatchId, setCreateBatchId] = useState("");
  const [creating, setCreating] = useState(false);

  // Edit modal
  const editModal = useModal();
  const [editStudent, setEditStudent] = useState<Student | null>(null);
  const [editName, setEditName] = useState("");
  const [editBatchId, setEditBatchId] = useState("");
  const [editing, setEditing] = useState(false);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: 20 };
      if (filterBatch) params.batchId = filterBatch;
      const res = await api.get<StudentsResponse>("/students", { params });
      setStudents(res.data.data);
      setTotal(res.data.total);
      setPages(res.data.pages);
    } catch {
      toast.error("Failed to load students");
    } finally {
      setLoading(false);
    }
  }, [page, filterBatch]);

  const fetchBatches = useCallback(async () => {
    try {
      const res = await api.get<{ data: Batch[] }>("/batches");
      setBatches(res.data.data);
    } catch {
      // non-critical
    }
  }, []);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    fetchBatches();
  }, [fetchBatches]);

  const handleCreate = async () => {
    if (!createName || !createPhone) {
      toast.error("Name and phone are required");
      return;
    }
    setCreating(true);
    try {
      await api.post("/students", {
        name: createName,
        phone: createPhone,
        batch_id: createBatchId ? Number(createBatchId) : null,
      });
      toast.success("Student created");
      createModal.closeModal();
      setCreateName("");
      setCreatePhone("");
      setCreateBatchId("");
      fetchStudents();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          "Failed to create student"
      );
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (s: Student) => {
    setEditStudent(s);
    setEditName(s.name);
    setEditBatchId(s.batch_id ? String(s.batch_id) : "");
    editModal.openModal();
  };

  const handleEdit = async () => {
    if (!editStudent) return;
    setEditing(true);
    try {
      await api.put(`/students/${editStudent.id}`, {
        name: editName,
        batch_id: editBatchId ? Number(editBatchId) : null,
      });
      toast.success("Student updated");
      editModal.closeModal();
      fetchStudents();
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
          "Failed to update student"
      );
    } finally {
      setEditing(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this student?")) return;
    try {
      await api.delete(`/students/${id}`);
      toast.success("Student deleted");
      fetchStudents();
    } catch {
      toast.error("Failed to delete student");
    }
  };

  const batchOptions = [
    { value: "", label: "All Batches" },
    ...batches.map((b) => ({ value: String(b.id), label: b.name })),
  ];

  const batchSelectOptions = batches.map((b) => ({
    value: String(b.id),
    label: b.name,
  }));

  return (
    <>
      <PageMeta title="Students | WhatsApp Messaging" description="Manage students" />
      <PageBreadCrumb pageTitle="Students" />

      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-48">
              <Select
                options={batchOptions}
                placeholder="Filter by batch"
                onChange={(v) => { setFilterBatch(v); setPage(1); }}
                defaultValue=""
              />
            </div>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {total} student{total !== 1 ? "s" : ""}
            </span>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => (window.location.href = "/students/import")}
            >
              Import Excel
            </Button>
            <Button size="sm" startIcon={<PlusIcon />} onClick={createModal.openModal}>
              Add Student
            </Button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-gray-200 dark:border-gray-800">
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Name</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Phone</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Batch</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Added</TableCell>
                  <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Actions</TableCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell className="px-5 py-8 text-center text-sm text-gray-400" colSpan={5 as unknown as undefined}>
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : students.length === 0 ? (
                  <TableRow>
                    <TableCell className="px-5 py-8 text-center text-sm text-gray-400" colSpan={5 as unknown as undefined}>
                      No students found
                    </TableCell>
                  </TableRow>
                ) : (
                  students.map((s) => (
                    <TableRow
                      key={s.id}
                      className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/[0.02]"
                    >
                      <TableCell className="px-5 py-3 text-sm font-medium text-gray-800 dark:text-white/90">{s.name}</TableCell>
                      <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-400">{s.phone}</TableCell>
                      <TableCell className="px-5 py-3">
                        {s.batch_name ? (
                          <Badge color="info" size="sm">{s.batch_name}</Badge>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </TableCell>
                      <TableCell className="px-5 py-3 text-sm text-gray-500 dark:text-gray-400">
                        {new Date(s.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEdit(s)}
                            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/10"
                          >
                            <PencilIcon className="size-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(s.id)}
                            className="p-1.5 rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-600 dark:hover:bg-error-500/10"
                          >
                            <TrashBinIcon className="size-4" />
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 dark:border-gray-800">
              <span className="text-sm text-gray-500">Page {page} of {pages}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Modal */}
      <Modal isOpen={createModal.isOpen} onClose={createModal.closeModal} className="max-w-md p-6 m-4">
        <h4 className="mb-5 text-lg font-semibold text-gray-800 dark:text-white/90">Add Student</h4>
        <div className="space-y-4">
          <div>
            <Label>Name *</Label>
            <Input placeholder="Student name" value={createName} onChange={(e) => setCreateName(e.target.value)} />
          </div>
          <div>
            <Label>Phone *</Label>
            <Input placeholder="919876543210" value={createPhone} onChange={(e) => setCreatePhone(e.target.value)} />
          </div>
          <div>
            <Label>Batch</Label>
            <Select options={batchSelectOptions} placeholder="Select batch" onChange={setCreateBatchId} />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" size="sm" onClick={createModal.closeModal}>Cancel</Button>
            <Button size="sm" onClick={handleCreate} disabled={creating}>
              {creating ? "Saving..." : "Add Student"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={editModal.isOpen} onClose={editModal.closeModal} className="max-w-md p-6 m-4">
        <h4 className="mb-5 text-lg font-semibold text-gray-800 dark:text-white/90">Edit Student</h4>
        <div className="space-y-4">
          <div>
            <Label>Name *</Label>
            <Input placeholder="Student name" value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <div>
            <Label>Batch</Label>
            <Select options={batchSelectOptions} placeholder="Select batch" onChange={setEditBatchId} defaultValue={editBatchId} />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" size="sm" onClick={editModal.closeModal}>Cancel</Button>
            <Button size="sm" onClick={handleEdit} disabled={editing}>
              {editing ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
