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
import TextArea from "../../components/form/input/TextArea";
import { Table, TableHeader, TableBody, TableRow, TableCell } from "../../components/ui/table";
import { PlusIcon, PencilIcon, TrashBinIcon } from "../../icons";
import api from "../../lib/api";

interface Template {
  id: number;
  name: string;
  body: string;
  variables: string[];
  created_at: string;
  updated_at: string;
}

function extractVariables(body: string): string[] {
  const matches = body.match(/\{\{(\w+)\}\}/g) || [];
  return [...new Set(matches.map((m) => m.replace(/\{\{|\}\}/g, "")))];
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);

  const createModal = useModal();
  const [cName, setCName] = useState("");
  const [cBody, setCBody] = useState("");
  const [creating, setCreating] = useState(false);

  const editModal = useModal();
  const [editTpl, setEditTpl] = useState<Template | null>(null);
  const [eName, setEName] = useState("");
  const [eBody, setEBody] = useState("");
  const [editing, setEditing] = useState(false);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ data: Template[] }>("/templates");
      setTemplates(res.data.data);
    } catch {
      toast.error("Failed to load templates");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTemplates(); }, [fetchTemplates]);

  const handleCreate = async () => {
    if (!cName || !cBody) { toast.error("Name and body are required"); return; }
    setCreating(true);
    try {
      await api.post("/templates", { name: cName, body: cBody });
      toast.success("Template created");
      createModal.closeModal();
      setCName(""); setCBody("");
      fetchTemplates();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || "Failed");
    } finally { setCreating(false); }
  };

  const openEdit = (t: Template) => {
    setEditTpl(t); setEName(t.name); setEBody(t.body);
    editModal.openModal();
  };

  const handleEdit = async () => {
    if (!editTpl) return;
    setEditing(true);
    try {
      await api.put(`/templates/${editTpl.id}`, { name: eName, body: eBody });
      toast.success("Template updated");
      editModal.closeModal();
      fetchTemplates();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || "Failed");
    } finally { setEditing(false); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this template?")) return;
    try {
      await api.delete(`/templates/${id}`);
      toast.success("Template deleted");
      fetchTemplates();
    } catch (err: unknown) {
      toast.error((err as { response?: { data?: { error?: string } } })?.response?.data?.error || "Failed to delete");
    }
  };

  const previewVars = extractVariables(cBody);
  const editPreviewVars = extractVariables(eBody);

  return (
    <>
      <PageMeta title="Templates | WhatsApp Messaging" description="Manage message templates" />
      <PageBreadCrumb pageTitle="Templates" />

      <div className="space-y-4">
        <div className="flex justify-end">
          <Button size="sm" startIcon={<PlusIcon />} onClick={createModal.openModal}>
            New Template
          </Button>
        </div>

        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-gray-200 dark:border-gray-800">
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Name</TableCell>
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Preview</TableCell>
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Variables</TableCell>
                <TableCell isHeader className="px-5 py-3 text-xs font-medium text-gray-500 uppercase dark:text-gray-400">Actions</TableCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell className="px-5 py-8 text-center text-sm text-gray-400">Loading...</TableCell></TableRow>
              ) : templates.length === 0 ? (
                <TableRow><TableCell className="px-5 py-8 text-center text-sm text-gray-400">No templates yet</TableCell></TableRow>
              ) : (
                templates.map((t) => (
                  <TableRow key={t.id} className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-white/[0.02]">
                    <TableCell className="px-5 py-3 text-sm font-medium text-gray-800 dark:text-white/90">{t.name}</TableCell>
                    <TableCell className="px-5 py-3 text-sm text-gray-600 dark:text-gray-400 max-w-xs truncate">{t.body}</TableCell>
                    <TableCell className="px-5 py-3">
                      <div className="flex flex-wrap gap-1">
                        {t.variables.length > 0 ? (
                          t.variables.map((v) => (
                            <Badge key={v} color="primary" size="sm" variant="light">{`{{${v}}}`}</Badge>
                          ))
                        ) : (
                          <span className="text-xs text-gray-400">None</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/10">
                          <PencilIcon className="size-4" />
                        </button>
                        <button onClick={() => handleDelete(t.id)} className="p-1.5 rounded-lg text-gray-500 hover:bg-error-50 hover:text-error-600 dark:hover:bg-error-500/10">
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
      </div>

      {/* Create Modal */}
      <Modal isOpen={createModal.isOpen} onClose={createModal.closeModal} className="max-w-lg p-6 m-4">
        <h4 className="mb-5 text-lg font-semibold text-gray-800 dark:text-white/90">New Template</h4>
        <div className="space-y-4">
          <div>
            <Label>Template Name *</Label>
            <Input placeholder="e.g. Fee Reminder" value={cName} onChange={(e) => setCName(e.target.value)} />
          </div>
          <div>
            <Label>Message Body *</Label>
            <TextArea
              placeholder={"Hello {{name}}, your fee is due. Please pay ₹{{amount}} by {{date}}."}
              value={cBody}
              onChange={(v) => setCBody(v)}
              rows={4}
            />
            <p className="mt-1 text-xs text-gray-400">Use {"{{variable}}"} for dynamic values</p>
          </div>
          {previewVars.length > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">Detected variables:</p>
              <div className="flex flex-wrap gap-1">
                {previewVars.map((v) => <Badge key={v} color="primary" size="sm">{`{{${v}}}`}</Badge>)}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" size="sm" onClick={createModal.closeModal}>Cancel</Button>
            <Button size="sm" onClick={handleCreate} disabled={creating}>
              {creating ? "Saving..." : "Create Template"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal isOpen={editModal.isOpen} onClose={editModal.closeModal} className="max-w-lg p-6 m-4">
        <h4 className="mb-5 text-lg font-semibold text-gray-800 dark:text-white/90">Edit Template</h4>
        <div className="space-y-4">
          <div>
            <Label>Template Name *</Label>
            <Input placeholder="Template name" value={eName} onChange={(e) => setEName(e.target.value)} />
          </div>
          <div>
            <Label>Message Body *</Label>
            <TextArea placeholder="Message body" value={eBody} onChange={(v) => setEBody(v)} rows={4} />
          </div>
          {editPreviewVars.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {editPreviewVars.map((v) => <Badge key={v} color="primary" size="sm">{`{{${v}}}`}</Badge>)}
            </div>
          )}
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
