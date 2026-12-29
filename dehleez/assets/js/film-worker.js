// Takes the mp4 apart once and hands every picture back, so scrolling can show any of them at once.
// Method from the scroll engine of MotionSites' Walk-In skill (MIT). mp4box.js reads the file.
importScripts('mp4box.all.min.js');
onmessage = async e => {
  try {
    const buf = await (await fetch(e.data.url)).arrayBuffer(); buf.fileStart = 0;
    const mp4 = MP4Box.createFile(); let track; const samples = [];
    mp4.onReady = i => { track = i.videoTracks[0]; mp4.setExtractionOptions(track.id, null, { nbSamples: 1e5 }); mp4.start(); };
    mp4.onSamples = (id, u, s) => samples.push(...s);
    mp4.appendBuffer(buf); mp4.flush();
    const box = mp4.getTrackById(track.id).mdia.minf.stbl.stsd.entries[0].avcC;
    const ds = new DataStream(undefined, 0, DataStream.BIG_ENDIAN); box.write(ds);
    const w = track.video.width, h = track.video.height, fps = track.nb_samples / (track.duration / track.timescale);
    postMessage({ n: samples.length });
    const oc = new OffscreenCanvas(w, h), x = oc.getContext('2d', { alpha: false }), jobs = [];
    const dec = new VideoDecoder({
      output: f => { const i = Math.round(f.timestamp / 1e6 * fps); x.drawImage(f, 0, 0, w, h); f.close();
        jobs.push(oc.convertToBlob({ type: 'image/jpeg', quality: .9 }).then(blob => postMessage({ i, blob }))); },
      error: err => postMessage({ err: String(err) }) });
    dec.configure({ codec: track.codec, codedWidth: w, codedHeight: h, description: new Uint8Array(ds.buffer, 8) });
    const t0 = samples[0].cts;
    for (const s of samples) {
      dec.decode(new EncodedVideoChunk({ type: s.is_sync ? 'key' : 'delta', timestamp: (s.cts - t0) * 1e6 / s.timescale, data: s.data }));
      if (dec.decodeQueueSize > 12) await new Promise(r => setTimeout(r, 4));
    }
    await dec.flush(); await Promise.all(jobs); dec.close(); postMessage({ done: true });
  } catch (err) { postMessage({ err: String(err) }); }
};
