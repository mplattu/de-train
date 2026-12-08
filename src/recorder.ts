// Microphone recording of spoken answers (MediaRecorder API).

export const recordingSupported =
  typeof navigator !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia &&
  typeof MediaRecorder !== "undefined";

/** Low bitrate keeps recordings small enough for LocalStorage. */
const BITS_PER_SECOND = 24000;

export interface Recording {
  /** Stops recording and resolves with the audio as a data URL. */
  stop(): Promise<string>;
  /** Stops recording and throws the audio away. */
  cancel(): void;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Asks for microphone access and starts recording. Rejects if access is denied. */
export async function startRecording(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream, { audioBitsPerSecond: BITS_PER_SECOND });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve();
    };
  });
  recorder.start();

  return {
    async stop() {
      if (recorder.state !== "inactive") recorder.stop();
      await stopped;
      return blobToDataUrl(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
    },
    cancel() {
      if (recorder.state !== "inactive") recorder.stop();
    },
  };
}
