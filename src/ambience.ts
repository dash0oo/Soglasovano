// Quiet electric piano, bass and brushes. Schedule ahead on the audio clock, independent
// of the frame rate, and only open a speaker connection after an explicit user gesture.
export function playAmbience() {
  const audio = new AudioContext()
  const master = audio.createGain()
  master.gain.setValueAtTime(0, audio.currentTime)
  master.gain.linearRampToValueAtTime(0.42, audio.currentTime + 1.3)
  master.connect(audio.destination)
  const echo = audio.createDelay(1)
  const feedback = audio.createGain()
  const tone = audio.createBiquadFilter()
  tone.frequency.value = 2300
  echo.delayTime.value = 0.317
  feedback.gain.value = 0.21
  tone.connect(master)
  tone.connect(echo).connect(feedback).connect(tone)
  const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
  const buffer = noise.getChannelData(0)
  for (let i = 0; i < buffer.length; ++i) buffer[i] = Math.random() * 2 - 1

  function note(midi: number, t: number, duration: number, volume: number) {
    const hz = 440 * Math.pow(2, (midi - 69) / 12)
    const partials = midi < 48 ? [1, 0.36, 0.12] : [1, 0.26, 0.062, 0.078]
    partials.forEach((part, i) => {
      const osc = audio.createOscillator(), gain = audio.createGain()
      const len = duration / (1 + i * 0.6)
      osc.frequency.value = hz * (i + 1 + i * 0.0007)
      gain.gain.setValueAtTime(0, t)
      gain.gain.linearRampToValueAtTime(volume * part, t + 0.018)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
      osc.connect(gain).connect(tone)
      osc.start(t); osc.stop(t + len + 0.02)
    })
  }

  function brush(t: number, v: number) {
    const src = audio.createBufferSource(), gain = audio.createGain(), filter = audio.createBiquadFilter()
    src.buffer = noise
    filter.type = 'highpass'; filter.frequency.value = 4200
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(v, t + 0.023)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
    src.connect(filter).connect(gain).connect(master)
    src.start(t, Math.random() * 0.6, 0.24)
  }

  const chords = [
    [38, 53, 57, 60, 64], [31, 53, 57, 59, 64], [36, 52, 55, 59, 62], [33, 52, 55, 60, 64],
    [38, 53, 57, 60, 64], [31, 53, 56, 59, 62], [36, 52, 55, 57, 62], [33, 49, 55, 59, 64],
  ]
  const melody = [[69, 72], [], [67], [64, 69], [], [71, 68], [67, 64], [61]]
  let bar = 0, next = audio.currentTime + 0.06
  const beat = 60 / 71
  function schedule() {
    if (next > audio.currentTime + 0.65) return
    const t = Math.max(next, audio.currentTime + 0.03)
    const [root, ...chord] = chords[bar % 8]
    note(root, t, 3.14, 0.275)
    note(root + 7, t + beat * 2.59, 1.51, 0.128)
    chord.forEach((pitch, i) => note(pitch, t + i * 0.021, 4.45, 0.084))
    if (bar % 2 === 0) chord.slice(1).forEach((pitch, i) => note(pitch, t + beat * 1.64 + i * 0.023, 2.23, 0.036))
    melody[bar % 8].forEach((pitch, i) => note(pitch, t + beat * (2 + i * 0.65), 2.68, 0.06))
    for (let i = 0; i < 4; i++) {
      brush(t + i * beat, i % 2 ? 0.015 : 0.006)
      if (i % 2) brush(t + (i + 0.64) * beat, 0.004)
    }
    next = t + beat * 4
    bar++
  }
  schedule()
  const interval = window.setInterval(schedule, 320)
  void audio.resume()
  return () => {
    window.clearInterval(interval)
    master.gain.cancelScheduledValues(audio.currentTime)
    master.gain.setTargetAtTime(0, audio.currentTime, 0.05)
    window.setTimeout(() => { void audio.close() }, 350)
  }
}