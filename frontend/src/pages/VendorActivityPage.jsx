import { ArrowLeft, Download, Headphones, Trash2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ConfirmDeleteModal } from "../components/ConfirmDeleteModal";
import { Badge, Button, Card, ErrorState, PageHeader } from "../components/ui/primitives";
import { useApiResource } from "../hooks/useApiResource";
import { api, currentUser, fetchBinary } from "../services/api";
import { downloadTrack } from "../utils/audioDownload";

function usePlayback(url) {
  const [state, setState] = useState({ source: "", loading: Boolean(url), error: "" });

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    if (!url) {
      setState({ source: "", loading: false, error: "" });
      return undefined;
    }
    if (/^https?:\/\//i.test(url)) {
      setState({ source: url, loading: false, error: "" });
      return undefined;
    }

    setState({ source: "", loading: true, error: "" });
    fetchBinary(url)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ source: objectUrl, loading: false, error: "" });
      })
      .catch((error) => {
        if (active) setState({ source: "", loading: false, error: error instanceof Error ? error.message : "Unable to load recording." });
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  return state;
}

function RecordingTrack({ recording, track }) {
  const sourceUrl = track.mediaFileId?.id
    ? `/api/uploads/${track.mediaFileId.id}/source`
    : track.playbackUrl;
  const playback = usePlayback(sourceUrl);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [playbackError, setPlaybackError] = useState("");
  const mimeType = track.mediaFileId?.mimeType ?? "audio/webm";
  const isVideo = mimeType.startsWith("video/");

  useEffect(() => setPlaybackError(""), [track.playbackUrl]);

  async function download() {
    if (!sourceUrl) return;
    setDownloading(true);
    setError("");
    try {
      const participant = track.participantLabel ? `-participant-${track.participantLabel}` : "";
      await downloadTrack(sourceUrl, `${recording.recordingCode}${participant}.wav`);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "Unable to download recording.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-2 rounded-md border border-line bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">
          {track.participantLabel ? `Participant ${track.participantLabel}` : "Recording"} · {track.kind ?? "audio"}
        </p>
        <Button type="button" variant="secondary" className="h-8 !px-3" disabled={!sourceUrl || downloading} onClick={download}>
          <Download size={14} /> {downloading ? "Downloading..." : "Download"}
        </Button>
      </div>
      {playback.loading && <p className="text-sm text-muted">Loading recording...</p>}
      {playback.error && <p className="text-sm text-danger" role="alert">{playback.error}</p>}
      {playback.source && (isVideo
        ? <video className="max-h-80 w-full rounded-md bg-black" controls preload="metadata" src={playback.source} onError={() => setPlaybackError("Unable to play this recording. Refresh the page and retry.")} />
        : <audio className="h-11 w-full" controls preload="metadata" src={playback.source} onError={() => setPlaybackError("Unable to play this recording. Refresh the page and retry.")} />)}
      {!sourceUrl && <p className="text-sm text-muted">Recording file is unavailable.</p>}
      {playbackError && <p className="text-sm text-danger" role="alert">{playbackError}</p>}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
    </div>
  );
}

function RecorderRecordings({ vendorId, user }) {
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const resource = useApiResource(`/api/vendors/${vendorId}/recorders/${user.id}/recordings?page=${page}&pageSize=20`, {
    user: null,
    recordings: [],
    page: 1,
    total: 0,
    totalPages: 1
  });
  const canDelete = ["SUPER_ADMIN", "ADMIN"].includes(currentUser()?.role);
  const visibleIds = resource.data.recordings.map((recording) => recording.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await api(`/api/vendors/${vendorId}/recorders/${user.id}/recordings`, {
        method: "DELETE",
        body: JSON.stringify(pendingDelete.all ? { all: true } : { ids: pendingDelete.ids })
      });
      setSelectedIds([]);
      setPendingDelete(null);
      if (pendingDelete.all) setPage(1);
      await resource.reload();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Unable to delete recordings.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Card
      title={`${user.name}'s recordings (${resource.data.total})`}
      action={canDelete && (
        <Button type="button" variant="danger" className="h-9 !px-3" disabled={deleting || resource.data.total === 0} onClick={() => setPendingDelete({ all: true })}>
          <Trash2 size={14} /> Delete all
        </Button>
      )}
    >
      {resource.error && <ErrorState message={resource.error} onRetry={resource.reload} />}
      {deleteError && <ErrorState message={deleteError} />}
      {resource.loading ? <p className="text-sm text-muted">Loading recordings...</p> : resource.data.recordings.length ? (
        <div className="space-y-4">
          {canDelete && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-slate-50 p-3">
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
              {selectedIds.length > 0 && (
                <Button type="button" variant="danger" className="h-9 !px-3" disabled={deleting} onClick={() => setPendingDelete({ ids: selectedIds })}>
                  <Trash2 size={14} /> Delete selected ({selectedIds.length})
                </Button>
              )}
            </div>
          )}
          {resource.data.recordings.map((recording) => (
            <section key={recording.id} className="space-y-3 rounded-lg border border-line p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2">
                  {canDelete && (
                    <input
                      className="mt-1 h-4 w-4 accent-teal-700"
                      type="checkbox"
                      aria-label={`Select recording ${recording.recordingCode}`}
                      checked={selectedIds.includes(recording.id)}
                      onChange={(event) => setSelectedIds((current) => event.target.checked
                        ? [...new Set([...current, recording.id])]
                        : current.filter((id) => id !== recording.id))}
                    />
                  )}
                  <div>
                  <p className="font-semibold text-ink">{recording.recordingCode}</p>
                  <p className="text-xs text-muted">{recording.project?.name ?? "Project"} · {recording.task?.taskCode ?? "Manual recording"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={recording.qaStatus === "APPROVED" ? "success" : recording.qaStatus === "REJECTED" ? "danger" : "warning"}>{recording.qaStatus}</Badge>
                  {canDelete && (
                    <Button type="button" variant="danger" className="h-8 !px-2.5" title="Delete recording" aria-label={`Delete ${recording.recordingCode}`} disabled={deleting} onClick={() => setPendingDelete({ ids: [recording.id] })}>
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>
              </div>
              {recording.tracks.length ? (
                <div className="space-y-2">
                  {recording.tracks.map((track) => <RecordingTrack key={track.id} recording={recording} track={track} />)}
                </div>
              ) : <p className="text-sm text-muted">No playable recording tracks are available.</p>}
            </section>
          ))}
          {resource.data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line pt-3">
              <p className="text-sm text-muted">Page {page} of {resource.data.totalPages}</p>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" className="h-8 !px-3" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
                <Button type="button" variant="secondary" className="h-8 !px-3" disabled={page >= resource.data.totalPages} onClick={() => setPage((value) => value + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      ) : <p className="text-sm text-muted">This recorder has not submitted any recordings yet.</p>}
      {pendingDelete && (
        <ConfirmDeleteModal
          title={pendingDelete.all ? "Delete all recorder recordings" : "Delete recording"}
          message={pendingDelete.all
            ? `All ${user.name}'s recordings, Cloudflare audio files, and associated MongoDB recording data will be permanently deleted.`
            : `${pendingDelete.ids.length === 1 ? "This recording" : `${pendingDelete.ids.length} selected recordings`}, Cloudflare audio files, and associated MongoDB recording data will be permanently deleted.`}
          confirmLabel={pendingDelete.all ? "Delete all" : "Yes, Delete"}
          busy={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={confirmDelete}
        />
      )}
    </Card>
  );
}

export function VendorActivityPage() {
  const { vendorId } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [selectedUserId, setSelectedUserId] = useState("");
  const resource = useApiResource(`/api/vendors/${vendorId}/recorders?page=${page}&pageSize=100`, {
    vendor: null,
    users: [],
    totalUsers: 0,
    page: 1,
    totalPages: 1
  });
  const selectedUser = resource.data.users.find((user) => user.id === selectedUserId);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vendor recordings"
        title={resource.data.vendor?.companyName ?? "Vendor activity"}
        action={<Button type="button" variant="secondary" onClick={() => navigate(-1)}><ArrowLeft size={16} />Back</Button>}
      />
      {resource.error && <ErrorState message={resource.error} onRetry={resource.reload} />}
      <div className="grid gap-6 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
        <Card title={<span className="flex items-center gap-2"><Users size={17} />Registered recorders ({resource.data.totalUsers})</span>}>
          {resource.loading ? <p className="text-sm text-muted">Loading vendor users...</p> : resource.data.users.length ? (
            <div className="space-y-2">
              {resource.data.users.map((user) => (
                <button
                  key={user.id}
                  type="button"
                  aria-pressed={selectedUserId === user.id}
                  className={`flex w-full items-center justify-between gap-3 rounded-md border p-3 text-left transition ${selectedUserId === user.id ? "border-brand bg-teal-50" : "border-line hover:bg-slate-50"}`}
                  onClick={() => setSelectedUserId(user.id)}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
                    <span className="block truncate text-xs text-muted">{user.email}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-bold text-brand">{user._count.recordings}</span>
                    <span className="text-xs text-muted">recordings</span>
                  </span>
                </button>
              ))}
              {resource.data.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-line pt-3">
                  <p className="text-xs text-muted">Page {page} of {resource.data.totalPages}</p>
                  <div className="flex gap-2">
                    <Button type="button" variant="secondary" className="h-8 !px-3" disabled={page <= 1} onClick={() => { setSelectedUserId(""); setPage((value) => value - 1); }}>Previous</Button>
                    <Button type="button" variant="secondary" className="h-8 !px-3" disabled={page >= resource.data.totalPages} onClick={() => { setSelectedUserId(""); setPage((value) => value + 1); }}>Next</Button>
                  </div>
                </div>
              )}
            </div>
          ) : <p className="text-sm text-muted">No recorders are registered under this vendor.</p>}
        </Card>
        {selectedUser ? <RecorderRecordings key={selectedUser.id} vendorId={vendorId} user={selectedUser} /> : (
          <Card title="Recorder history"><p className="flex items-center gap-2 text-sm text-muted"><Headphones size={16} />Select a recorder to view, play, or download their recordings.</p></Card>
        )}
      </div>
    </div>
  );
}
