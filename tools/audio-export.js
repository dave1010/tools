import { $, download } from "./workbench.js";
export const rate = 44100;
export function audioOutput(name) {
  let url, blob;
  const player = $("player");
  $("save").onclick = () => download(blob, name + ".wav");
  return (samples) => {
    // Mono 16-bit PCM with a standard 44-byte RIFF header.
    const data = new DataView(new ArrayBuffer(44 + 2 * samples.length));
    function tag(offset, s) {
      for (let i = 0; i < s.length; i++)
        data.setUint8(offset + i, s.charCodeAt(i));
    }
    tag(0, "RIFF");
    data.setUint32(4, data.byteLength - 8, true);
    tag(8, "WAVE");
    tag(12, "fmt ");
    data.setUint32(16, 16, true);
    data.setUint16(20, 1, true);
    data.setUint16(22, 1, true);
    data.setUint32(24, rate, true);
    data.setUint32(28, 2 * rate, true);
    data.setUint16(32, 2, true);
    data.setUint16(34, 16, true);
    tag(36, "data");
    data.setUint32(40, data.byteLength - 44, true);
    samples.forEach((s, i) =>
      data.setInt16(
        44 + 2 * i,
        Math.round(32767 * Math.max(-1, Math.min(1, s))),
        true,
      ),
    );
    blob = new Blob([data], { type: "audio/wav" });
    if (url) URL.revokeObjectURL(url);
    player.src = url = URL.createObjectURL(blob);
  };
}
