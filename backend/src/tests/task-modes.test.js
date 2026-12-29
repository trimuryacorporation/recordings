import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { RecordingTask, RecordingTrack } from "../core/models.js";

describe("recording task modes", () => {
    it("allows non-scripted tasks without a script", () => {
        const task = new RecordingTask({
            taskCode: "TASK-NONSCRIPT",
            projectId: new mongoose.Types.ObjectId(),
            recordingType: "SINGLE",
            recordingMode: "NON_SCRIPTED"
        });

        expect(task.validateSync()).toBeUndefined();
    });

    it("preserves scripted defaults and permits recording tracks without a session", () => {
        const task = new RecordingTask({
            taskCode: "TASK-SCRIPTED",
            projectId: new mongoose.Types.ObjectId(),
            scriptId: new mongoose.Types.ObjectId(),
            recordingType: "SINGLE"
        });
        const track = new RecordingTrack({
            recordingId: new mongoose.Types.ObjectId(),
            mediaFileId: new mongoose.Types.ObjectId(),
            kind: "audio"
        });

        expect(task.recordingMode).toBe("SCRIPTED");
        expect(task.validateSync()).toBeUndefined();
        expect(track.validateSync()).toBeUndefined();
    });
});
