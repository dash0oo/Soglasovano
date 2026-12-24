import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import {
  Check, ChevronUp, Hand, Maximize, Minimize, Mouse, Pause, RotateCcw,
  Sun, Video, Volume2, VolumeX,
} from 'lucide-react'
import { playAmbience } from './ambience'
import { views } from './studio/camera'
import type { View, ViewState } from './studio/camera'
import { defaults } from './studio/set'
import type { Lighting } from './studio/set'
import { mountStudio } from './studio/viewer'
import type { Control, StudioViewer } from './studio/viewer'

type Panel = 'lighting' | 'views' | null

function Waveform({ playing }: { playing: boolean }) {
  return (
    <svg className={playing ? 'wave playing' : 'wave'} aria-hidden="true" viewBox="0 0 35 32" fill="currentColor">
      {[7, 16, 27, 19, 31, 15, 7].map((h, i) => (
        <rect key={i} x={i * 5 + 0.7} y={(32 - h) / 2} width="3.6" height={h} rx="1.8"
          style={{ animationDelay: `${-i * 0.16}s` }} />
      ))}
    </svg>
  )
}

function OrbitIcon() {
  return (
    <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 7C4.3 7.75 2 9.4 2 11.9c0 3.14 4.45 5.55 10 5.55s10-2.41 10-5.55C22 9.7 20.1 8 17.4 7.3" />
      <path d="m5.5 5.1 2.8 1.8-2 2.85" />
      <path d="M11 8.15v6.1l4.8-3.05z" fill="currentColor" strokeWidth="1.1" />
    </svg>
  )
}

function IconButton({ label, onClick, active, children, header, expanded }: {
  label: string; onClick: () => void; active?: boolean; children: ReactNode; header?: boolean; expanded?: boolean
}) {
  return (
    <button type="button" className={`icon-control ${header ? 'glass top-control' : ''}`}
      aria-label={label} aria-pressed={active} aria-expanded={expanded} data-tip={label} onClick={onClick}>
      {children}
    </button>
  )
}

const sliders = [['studio', 'Studio lights'], ['daylight', 'Window glow'], ['lamps', 'Lamps']] as const

function LightPanel({ values, change }: { values: Lighting; change: (values: Lighting) => void }) {
  return (
    <section className="glass popover light-panel" aria-label="Lighting settings">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold tracking-[-0.025em]">Lighting</h2>
        <button className="text-[13px] font-medium text-[var(--orange)] hover:underline" onClick={() => change(defaults)}>
          Reset
        </button>
      </div>
      {sliders.map(([name, label]) => {
        const percent = Math.round(values[name] * 100)
        return (
          <label key={name} className="mb-3 block text-[13px]">
            <span className="flex items-center justify-between">
              {label}<span className="text-white/65 tabular-nums">{percent}%</span>
            </span>
            <input type="range" min="0" max="130" step="1" value={percent} aria-label={label}
              aria-valuetext={`${percent}%`} style={{ '--fill': `${percent / 1.3}%` } as CSSProperties}
              onChange={e => change({ ...values, [name]: Number(e.target.value) / 100 })} />
          </label>
        )
      })}
      <div className="flex items-center justify-between border-t border-white/12 pt-4 text-[13px]">
        <span>On air sign</span>
        <button type="button" role="switch" aria-checked={!!values.onAir} aria-label="On air sign"
          className="light-switch" onClick={() => change({ ...values, onAir: 1 - values.onAir })}>
          <span />
        </button>
      </div>
    </section>
  )
}

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const viewer = useRef<StudioViewer | null>(null)
  const audio = useRef<ReturnType<typeof playAmbience> | null>(null)
  const dock = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'preview'>('loading')
  const [sound, setSound] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [focus, setFocus] = useState(false)
  const [view, setView] = useState<ViewState>('front')
  const [auto, setAuto] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [lighting, setLighting] = useState<Lighting>(defaults)

  const toggleSound = useCallback(() => {
    if (audio.current) {
      audio.current()
      audio.current = null
    } else audio.current = playAmbience()
    setSound(Boolean(audio.current))
  }, [])

  const press = useCallback((key: Control) => {
    if (key === 'audio') { toggleSound(); return }
    setLighting(l => ({ ...l, [key]: l[key] ? 0 : 1 }))
  }, [toggleSound])

  useEffect(() => {
    const start = requestAnimationFrame(() => {
      if (!canvas.current || !overlay.current) return
      try {
        viewer.current = mountStudio(canvas.current, overlay.current, {
          ready: ok => setStatus(ok ? 'ready' : 'preview'),
          view: setView, orbit: setAuto, press,
        })
      } catch {
        setStatus('preview')
      }
    })
    return () => {
      cancelAnimationFrame(start)
      viewer.current?.dispose()
      audio.current?.()
    }
  }, [press])

  useEffect(() => { viewer.current?.setLighting(lighting) }, [lighting])

  useEffect(() => {
    if (!panel) return
    const trigger = document.activeElement
    if (!(trigger instanceof HTMLElement) || !trigger.matches(':focus-visible')) return
    opener.current = trigger
    dock.current?.querySelector<HTMLElement>('.popover [aria-current], .popover input, .popover button')?.focus()
  }, [panel])

  const choose = useCallback((id: View) => {
    viewer.current?.setView(id)
    setPanel(null)
  }, [])

  const expand = useCallback(async () => {
    setPanel(null)
    if (document.fullscreenElement) { await document.exitFullscreen(); return }
    if (focus) { setFocus(false); return }
    try {
      await document.documentElement.requestFullscreen()
    } catch {
      // iOS and some embedded browsers only allow a distraction-free in-page view.
      setFocus(true)
    }
  }, [focus])

  useEffect(() => {
    const fullscreenChanged = () => setFullscreen(Boolean(document.fullscreenElement))
    const outside = (event: PointerEvent) => {
      if (!dock.current?.contains(event.target as Node)) {
        setPanel(null)
        opener.current = null
      }
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (panel) opener.current?.focus()
        setPanel(null)
        setFocus(false)
        return
      }
      if (e.ctrlKey || e.altKey || e.metaKey || e.target instanceof HTMLInputElement) return
      if (e.key.toLowerCase() === 'f' && !e.repeat) void expand()
      if (e.key.toLowerCase() === 'r') choose('front')
      if (e.key.toLowerCase() === 'm' && !e.repeat) toggleSound()
      if (panel) return
      if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        if (!e.repeat) viewer.current?.orbit()
      }
      if (viewer.current?.nudge(e.key)) e.preventDefault()
    }
    document.addEventListener('fullscreenchange', fullscreenChanged)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('fullscreenchange', fullscreenChanged)
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [expand, panel, choose, toggleSound])

  const expanded = fullscreen || focus
  return (
    <main className={`studio relative isolate select-none overflow-hidden ${focus ? 'focused' : ''}`}>
      <div className="first-frame absolute inset-0" aria-hidden="true" />
      <canvas ref={canvas} className={`studio-canvas absolute inset-0 size-full ${status === 'ready' ? 'ready' : ''}`}
        tabIndex={0} aria-label="Mid-century podcast studio. Drag to orbit, scroll to zoom, right-drag to pan. Arrow keys rotate the camera. Press R to reset. Select the speaker, lamps or On Air sign to switch them on or off." />
      <div ref={overlay} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" />
      <div className="vignette pointer-events-none absolute inset-0" aria-hidden="true" />
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between">
        <h1 className="wordmark flex items-center">
          <Waveform playing={sound} />Studio 01
        </h1>
        <div className="pointer-events-auto flex gap-2.5">
          <IconButton label={sound ? 'Mute music' : 'Play music'} onClick={toggleSound} active={sound} header>
            {sound ? <Volume2 /> : <VolumeX />}
          </IconButton>
          <IconButton label={expanded ? 'Exit fullscreen' : 'Fullscreen'} onClick={expand} header>
            {expanded ? <Minimize /> : <Maximize />}
          </IconButton>
        </div>
      </header>
      {status === 'preview' ? (
        <div className="preview-note absolute inset-x-0 bottom-6 text-center text-sm" role="status">
          Studio preview. Enable WebGL 2 to explore in 3D.
        </div>
      ) : (
        <div ref={dock} className="dock absolute left-1/2 flex -translate-x-1/2 flex-col items-center">
          {panel === 'views' && (
            <section className="glass popover view-panel flex flex-col" aria-label="Camera views">
              {(Object.keys(views) as View[]).map(id => (
                <button onClick={() => choose(id)} key={id} aria-current={id === view ? 'true' : undefined}
                  className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-white/10">
                  {views[id]} {view === id && <Check size={16} />}
                </button>
              ))}
            </section>
          )}
          {panel === 'lighting' && <LightPanel values={lighting} change={setLighting} />}
          <nav aria-label="Studio controls" className="toolbar glass flex items-center">
            <button className="camera-button flex items-center" aria-expanded={panel === 'views'}
              aria-label={`Camera views: ${view === 'free' ? 'Free orbit' : views[view]}`}
              onClick={() => setPanel(panel === 'views' ? null : 'views')}>
              <Video size={21} strokeWidth={1.85} className="text-[var(--orange)]" />
              <span>{view === 'free' ? 'Free orbit' : views[view]}</span>
              <ChevronUp className="chevron ml-auto" size={15} />
            </button>
            <span className="separator" />
            <IconButton label="Lighting" expanded={panel === 'lighting'}
              onClick={() => setPanel(panel === 'lighting' ? null : 'lighting')}>
              <Sun size={21} />
            </IconButton>
            <IconButton label={auto ? 'Pause orbit' : 'Auto orbit'} active={auto}
              onClick={() => { setPanel(null); viewer.current?.orbit() }}>
              {auto ? <Pause size={20} /> : <OrbitIcon />}
            </IconButton>
            <IconButton label="Reset view" onClick={() => choose('front')}><RotateCcw size={19} /></IconButton>
          </nav>
          <p className="hint flex items-center whitespace-nowrap" aria-hidden="true">
            <Mouse className="mouse" size={15} /><Hand className="touch" size={14} />
            Drag to orbit <span className="dot" /> <span className="mouse">Scroll to zoom</span>
            <span className="touch">Pinch to zoom</span>
          </p>
        </div>
      )}
    </main>
  )
}