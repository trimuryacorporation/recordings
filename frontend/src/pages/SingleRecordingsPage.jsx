import { ChevronLeft, ChevronRight, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton } from "../components/ui/primitives";
import { useApiResource } from "../hooks/useApiResource";
import { api } from "../services/api";

export function SingleRecordingsPage() {
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const recordings = useApiResource(`/api/recordings-single?page=${page}&pageSize=100`, {
    items: [],
    total: 0,
    page: 1,
    totalPages: 1
  });

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setError("");
    try {
      if (pendingDelete.all) {
        await api("/api/recordings", { method: "DELETE", body: JSON.stringify({ all: true }) });
      } else if (pendingDelete.ids.length === 1) {
        await api(`/api/recordings/${pendingDelete.ids[0]}`, { method: "DELETE" });
      } else {
        await api("/api/recordings", { method: "DELETE", body: JSON.stringify({ ids: pendingDelete.ids }) });
      }
      setSelectedIds([]);
      setPendingDelete(null);
      await recordings.reload();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Unable to delete recordings.");
    } finally {
      setDeleting(false);
    }
  }

  const rows = recordings.data.items ?? [];
  const visibleIds = rows.map((recording) => recording.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin Review"
        title="Single Recordings"
        action={(
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="danger" disabled={deleting} onClick={() => setPendingDelete({ all: true })}>
              <Trash2 size={15} /> Delete all (Single + Dual)
            </Button>
            <Button type="button" variant="secondary" onClick={recordings.reload} disabled={recordings.loading}>
              <RefreshCw className={recordings.loading ? "animate-spin" : ""} size={16} /> Refresh
            </Button>
          </div>
        )}
      />
      {recordings.error && <ErrorState message={recordings.error} onRetry={recordings.reload} />}
      {error && <ErrorState message={error} />}
      {recordings.loading ? (
        <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>
      ) : rows.length ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-4">
            <label className="flex items-center gap-2 text-sm text-muted">
              <input
                className="h-4 w-4 accent-teal-700"
                type="checkbox"
                checked={allVisibleSelected}
                onChange={(event) => setSelectedIds((current) => event.target.checked
                  ? [...new Set([...current, ...visibleIds])]
                  : current.filter((id) => !visibleIds.includes(id)))}
              />
              Select page
            </label>
            <div className="flex items-center gap-3">
              {selectedIds.length > 0 && (
                <Button type="button" variant="danger" disabled={deleting} onClick={() => setPendingDelete({ ids: selectedIds })}>
                  <Trash2 size={15} /> Delete selected ({selectedIds.length})
                </Button>
              )}
              <p className="text-sm text-muted">{recordings.data.total} recordings</p>
            </div>
          </div>
          <div className="space-y-3">
            {rows.map((recording) => (
              <Card key={recording.id} bodyClassName="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <input
                    className="mt-1 h-4 w-4 accent-teal-700"
                    type="checkbox"
                    aria-label={`Select recording ${recording.recordingCode}`}
                    checked={selectedIds.includes(recording.id)}
                    onChange={(event) => setSelectedIds((current) => event.target.checked
                      ? [...new Set([...current, recording.id])]
                      : current.filter((id) => id !== recording.id))}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{recording.task?.taskCode ?? recording.recordingCode}</p>
                    <p className="mt-1 truncate text-sm text-muted">{recording.project?.name ?? recording.recordingCode}</p>
                    <p className="mt-1 text-xs text-muted">{new Date(recording.createdAt).toLocaleString()}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <Badge tone={recording.qaStatus === "APPROVED" ? "success" : "accent"}>{recording.qaStatus ?? "RECORDED"}</Badge>
                  <Button
                    type="button"
                    variant="danger"
                    className="h-9 !px-3"
                    aria-label={`Delete ${recording.recordingCode}`}
                    title="Delete recording"
                    disabled={deleting}
                    onClick={() => setPendingDelete({ ids: [recording.id] })}
                  >
                    <Trash2 size={15} /> Delete
                  </Button>
                </div>
              </Card>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-line pt-4">
            <p className="text-sm text-muted">Page {recordings.data.page} of {recordings.data.totalPages}</p>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={16} />Previous</Button>
              <Button type="button" variant="secondary" disabled={page >= recordings.data.totalPages} onClick={() => setPage((current) => current + 1)}>Next<ChevronRight size={16} /></Button>
            </div>
          </div>
        </>
      ) : !recordings.error ? (
        <Card><EmptyState title="No single recordings yet" body="Uploaded single recordings will appear here." /></Card>
      ) : null}
      {pendingDelete && (
        <ConfirmDeleteModal
          title={pendingDelete.all ? "Delete all recordings" : "Delete recording"}
          message={pendingDelete.all
            ? "All single and dual recordings, their Cloudflare audio files, and associated MongoDB recording data will be permanently deleted."
            : `${pendingDelete.ids.length === 1 ? "This recording" : `${pendingDelete.ids.length} selected recordings`}, audio files, and associated MongoDB recording data will be permanently deleted.`}
          confirmLabel={pendingDelete.all ? "Delete all" : "Yes, Delete"}
          busy={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
