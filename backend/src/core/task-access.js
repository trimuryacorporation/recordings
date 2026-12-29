export function taskRecordingMode(task) {
    return task.recordingMode ?? (task.scriptId ? "SCRIPTED" : "NON_SCRIPTED");
}

export function recorderSupportsTask(recorder, task) {
    const platformType = recorder.platformType ?? "SCRIPT_RECORDING";
    const platformMatches = task.recordingType === "DUAL"
        ? platformType === "DUAL_RECORDING"
        : ["SINGLE_RECORDING", "SCRIPT_RECORDING"].includes(platformType);
    return recorder.role === "RECORDER"
        && recorder.status === "ACTIVE"
        && (recorder.recordingMode ?? "SCRIPTED") === taskRecordingMode(task)
        && platformMatches;
}

export function recorderCanRecordSingleTask(recorder, task) {
    if (task.recordingType !== "SINGLE" || !recorderSupportsTask(recorder, task)) return false;
    return String(task.participantAId ?? "") === String(recorder.id)
        || Boolean(task.vendorId && recorder.vendorId && String(task.vendorId) === String(recorder.vendorId));
}
