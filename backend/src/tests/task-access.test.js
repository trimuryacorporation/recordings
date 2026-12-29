import { describe, expect, it } from "vitest";
import { recorderCanRecordSingleTask } from "../core/task-access.js";

const recorder = {
    id: "recorder-2",
    role: "RECORDER",
    status: "ACTIVE",
    platformType: "SINGLE_RECORDING",
    recordingMode: "NON_SCRIPTED",
    vendorId: "vendor-1"
};
const task = {
    recordingType: "SINGLE",
    recordingMode: "NON_SCRIPTED",
    vendorId: "vendor-1",
    participantAId: "recorder-1",
    status: "QA_PENDING"
};

describe("reusable single task access", () => {
    it("allows another active recorder from the task vendor after prior submissions", () => {
        expect(recorderCanRecordSingleTask(recorder, task)).toBe(true);
        expect(recorderCanRecordSingleTask(recorder, { ...task, status: "APPROVED" })).toBe(true);
    });

    it("keeps vendor, recording mode, platform, and active account checks", () => {
        expect(recorderCanRecordSingleTask({ ...recorder, vendorId: "vendor-2" }, task)).toBe(false);
        expect(recorderCanRecordSingleTask({ ...recorder, recordingMode: "SCRIPTED" }, task)).toBe(false);
        expect(recorderCanRecordSingleTask({ ...recorder, platformType: "DUAL_RECORDING" }, task)).toBe(false);
        expect(recorderCanRecordSingleTask({ ...recorder, status: "INACTIVE" }, task)).toBe(false);
    });

    it("preserves access for the specifically assigned recorder on a vendorless task", () => {
        expect(recorderCanRecordSingleTask({
            ...recorder,
            id: "recorder-1",
            vendorId: undefined
        }, { ...task, vendorId: undefined })).toBe(true);
    });
});
