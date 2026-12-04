import { describe, expect, it } from "vitest";
import { encodeWav16kMono } from "./wav";

describe("src/features/voice/wav", () => {
  it("writes a valid 16kHz mono PCM16 WAV header and clips out-of-range samples", () => {
    const samples = new Float32Array([0, 0.5, -0.5, 2.0, -2.0]);
    const wav = encodeWav16kMono(samples, 16000);
    const view = new DataView(wav.buffer);

    expect(wav.byteLength).toBe(44 + samples.length * 2);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe("WAVE");
    expect(String.fromCharCode(...wav.slice(36, 40))).toBe("data");
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16000); // sample rate
    expect(view.getUint16(34, true)).toBe(16); // bits per sample

    // Sample clipping check
    expect(view.getInt16(44 + 3 * 2, true)).toBe(32767);
    expect(view.getInt16(44 + 4 * 2, true)).toBe(-32768);
  });
});
