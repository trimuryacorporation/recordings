import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Input } from "./ui/primitives";
import { api } from "../services/api";

export function TaskCodeEntry({ compact = false }) {
  const [taskCode, setTaskCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const task = await api("/api/tasks/claim-by-code", {
        method: "POST",
        body: JSON.stringify({ taskCode })
      });
      navigate(task.recordingType === "DUAL" ? `/dual-record/${task.id}` : `/record-task/${task.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open this task.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <form onSubmit={submit} className={compact ? "flex gap-2" : "grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"}>
        <Input
          value={taskCode}
          onChange={(event) => setTaskCode(event.target.value.toUpperCase())}
          placeholder="Enter task code, e.g. TASK-0FFEC19E"
          aria-label="Task code"
          autoCapitalize="characters"
          required
        />
        <Button type="submit" disabled={busy || !taskCode.trim()}>
          {busy ? "Checking..." : "Open Task"}
        </Button>
      </form>
      {error && <p className="text-sm font-medium text-danger" role="alert">{error}</p>}
    </div>
  );
}
