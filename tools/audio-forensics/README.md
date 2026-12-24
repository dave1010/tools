---
title: Audio Forensics Studio
description: Inspect recordings and isolate hidden sounds
category: Measurement & Sensors
---

# Audio Forensics Studio

Drop a browser-compatible audio file or open it as track A. Add a second recording with **Add B** to compare by switching tracks. The same time selection is retained when it fits. Decoding and analysis stay in your browser. Use short excerpts for best performance. Files must be under 200 MB and at most ten minutes long. Decoding large compressed recordings may consume significant memory.

## Try the demo

1. Listen to the original mix. Switch to **Side** to hear the rising tone underneath the melody. Side computes (left − right) / 2, cancelling material shared by both channels. It is not a dedicated vocal separator.
2. Switch back to the mix. Drag over the first 0.9 seconds in the waveform and press **Learn noise** to capture the background hum. Press **Select all** and listen with Reduce on and off. Learning a new profile replaces the previous one. Changing track or channel clears the profile.
3. Draw a rectangle on the spectrogram. The box selects a time region and frequency band. Play to hear just that band, or choose Remove to suppress it. Full band restores the entire spectrum. Enter precise bounds in the inspector or click a prominent frequency to isolate a narrow band around it.

## Read the display

- The upper waveform shows local extrema. The spectrogram uses a Hann window, selectable FFT size, and a −90 to 0 dB scale. Larger windows trade time detail for frequency resolution. Zoom to the selection and use Fit to return to the full duration.
- Measurements and plots describe the **unfiltered** selected channel. Peak and RMS are relative to digital full scale. The near-full-scale counter includes samples within 0.01% of full scale. The pulse estimate uses onset autocorrelation between 60 and 200 BPM and may favor half or double time. Note labels indicate the nearest equal-tempered pitch to each spectral peak, including harmonics.
- Drag across the waveform for time only. Click either plot to select from a time to the right edge. Undo and redo restore bounds and effects for the current track. Space toggles region playback when the workspace has focus.
- **Play original** bypasses effects for the selected channel. **Play region**, WAV and MIDI include the frequency mask, optional learned spectral noise reduction and gain. The fixed 2048-sample filtering window limits the precision of narrow bands. Noise subtraction can leave artifacts. Positive gain may clip. Keep playback volume low during comparisons.

## Exports

WAV is mono 16-bit PCM at the browser's decoding rate. MIDI estimates one dominant pitch every 80 ms, best on simple isolated melodies. Spectrum CSV averages power over up to 96 windows of the selected source. PNG captures both plots at the visible zoom level.

This is an exploratory audio editor. Retain the original recording and verify findings independently.

## Record and review

Choose **Record** over HTTPS or localhost and grant microphone access. Check the live input meter, stop, then preview the take before replacing A or B. Cancel discards it. Recording stops automatically at about 599 seconds. The studio requests unprocessed input, but the device and browser can still apply processing or lossy compression. Export a WAV before closing the page to keep the selected audio.

## Navigate and compare

- Pinch with two fingers or scroll over the plots to zoom around a point. Use **+** and **−** to zoom around the center. **To selection** frames the selected interval.
- Choose **Pan** for one-finger dragging, drag the miniature waveform, or use horizontal scrolling or Shift + wheel. Focus the miniature waveform and use the left and right arrows for quarter-window steps. **Select** restores time and frequency selection.
- **Bookmark** stores time, frequency bounds and filter mode for the current track. Pick a saved region to recall and zoom to it. Bookmarks last until the track is replaced or the page closes.
- Speed and reverse affect listening only. Changing speed changes pitch. Frequency presets set approximate bands for speech, rumble or mains hum. Check the result against **Play original**.
