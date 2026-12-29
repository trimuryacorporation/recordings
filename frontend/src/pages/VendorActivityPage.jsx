import { ArrowLeft, Download, Headphones, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Badge, Button, Card, ErrorState, PageHeader } from "../components/ui/primitives";
import { useApiResource } from "../hooks/useApiResource";
import { fetchBinary } from "../services/api";
import { saveBlob } from "../utils/audioDownload";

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
  const playback = usePlayback(track.playbackUrl);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const [playbackError, setPlaybackError] = useState("");
  const mimeType = track.mediaFileId?.mimeType ?? "audio/webm";
  const isVideo = mimeType.startsWith("video/");

  useEffect(() => setPlaybackError(""), [track.playbackUrl]);

  async function download() {
    if (!track.playbackUrl) return;
    setDownloading(true);
    setError("");
    try {
      const downloadUrl = track.downloadUrl ?? track.playbackUrl;
      if (/^https?:\/\//i.test(downloadUrl)) {
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.rel = "noopener";
        document.body.appendChild(link);
        link.click();
        link.remove();
        return;
      }
      const blob = await fetchBinary(downloadUrl);
      const extension = mimeType.split("/")[1]?.split(";")[0] ?? "webm";
      const participant = track.participantLabel ? `-participant-${track.participantLabel}` : "";
      saveBlob(blob, `${recording.recordingCode}${participant}.${extension}`);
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
        <Button type="button" variant="secondary" className="h-8 !px-3" disabled={!track.playbackUrl || downloading} onClick={download}>
          <Download size={14} /> {downloading ? "Downloading..." : "Download"}
        </Button>
      </div>
      {playback.loading && <p className="text-sm text-muted">Loading recording...</p>}
      {playback.error && <p className="text-sm text-danger" role="alert">{playback.error}</p>}
      {playback.source && (isVideo
        ? <video className="max-h-80 w-full rounded-md bg-black" controls preload="metadata" src={playback.source} onError={() => setPlaybackError("Unable to play this recording. Refresh the page and retry.")} />
        : <audio className="h-11 w-full" controls preload="metadata" src={playback.source} onError={() => setPlaybackError("Unable to play this recording. Refresh the page and retry.")} />)}
      {!track.playbackUrl && <p className="text-sm text-muted">Recording file is unavailable.</p>}
      {playbackError && <p className="text-sm text-danger" role="alert">{playbackError}</p>}
      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
    </div>
  );
}

function RecorderRecordings({ vendorId, user }) {
  const [page, setPage] = useState(1);
  const resource = useApiResource(`/api/vendors/${vendorId}/recorders/${user.id}/recordings?page=${page}&pageSize=20`, {
    user: null,
    recordings: [],
    page: 1,
    total: 0,
    totalPages: 1
  });

  return (
    <Card title={`${user.name}'s recordings (${resource.data.total})`}>
      {resource.error && <ErrorState message={resource.error} onRetry={resource.reload} />}
      {resource.loading ? <p className="text-sm text-muted">Loading recordings...</p> : resource.data.recordings.length ? (
        <div className="space-y-4">
          {resource.data.recordings.map((recording) => (
            <section key={recording.id} className="space-y-3 rounded-lg border border-line p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{recording.recordingCode}</p>
                  <p className="text-xs text-muted">{recording.project?.name ?? "Project"} · {recording.task?.taskCode ?? "Manual recording"}</p>
                </div>
                <Badge tone={recording.qaStatus === "APPROVED" ? "success" : recording.qaStatus === "REJECTED" ? "danger" : "warning"}>{recording.qaStatus}</Badge>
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
