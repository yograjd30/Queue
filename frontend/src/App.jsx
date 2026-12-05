import React, { useCallback, useEffect, useState } from 'react';
import {
  WifiOff, Cpu, BarChart3, GitCompare, BookOpen,
  Sun, Moon, Box, Grid, PanelRightClose, PanelRightOpen, Play, X
} from 'lucide-react';
import { api } from './api';
import TrafficCanvas from './components/TrafficCanvas';
import Scene3D from './three/Scene';
import KPIStrip from './components/KPIStrip';
import EmergencyBanner from './components/EmergencyBanner';
import ControlPanel from './components/ControlPanel';
import DSAVisualizer from './components/DSAVisualizer';
import MetricsDashboard from './components/MetricsDashboard';
import CompareView from './components/CompareView';
import ComplexityTab from './components/ComplexityTab';
import EventLog from './components/EventLog';

const TABS = [
  { id: 'live', label: 'Live control', icon: Cpu },
  { id: 'metrics', label: 'Metrics', icon: BarChart3 },
  { id: 'compare', label: 'Fixed vs smart', icon: GitCompare },
  { id: 'complexity', label: 'Big-O analysis', icon: BookOpen },
];

export default function App() {
  const [state, setState] = useState(null);
  const [events, setEvents] = useState([]);
  const [offline, setOffline] = useState(false);
  const [selectedInter, setSelectedInter] = useState(0);
  const [tab, setTab] = useState('live');
  const [viewMode, setViewMode] = useState('3d');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [sirenMuted, setSirenMuted] = useState(true);
  const [cameraMode, setCameraMode] = useState('orbit');
  const [demoState, setDemoState] = useState({ active: false, step: 0, caption: '', pulseHeap: false });
  const [compareAutoKey, setCompareAutoKey] = useState(0);
  const demoTimersRef = React.useRef([]);
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem('signalsense-theme');
    return saved ? saved === 'dark' : true;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('signalsense-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  const fetchAll = useCallback(async () => {
    try {
      const [s, ev] = await Promise.all([api.getState(), api.getEvents()]);
      setState(s);
      setEvents(ev.events || []);
      setOffline(false);
      if (s.intersections && selectedInter >= s.intersections.length) {
        setSelectedInter(0);
      }
    } catch {
      setOffline(true);
    }
  }, [selectedInter]);

  useEffect(() => {
    fetchAll();
    const timer = setInterval(fetchAll, 200);
    return () => clearInterval(timer);
  }, [fetchAll]);

  const stopJudgeDemo = useCallback(() => {
    demoTimersRef.current.forEach((t) => clearTimeout(t));
    demoTimersRef.current = [];
    setDemoState({ active: false, step: 0, caption: '', pulseHeap: false });
  }, []);

  const runJudgeDemo = useCallback(async () => {
    stopJudgeDemo();
    setTab('live');
    setViewMode('3d');
    setInspectorOpen(true);
    setSelectedInter(0);
    setCameraMode('orbit');

    const schedule = (ms, fn) => {
      const id = setTimeout(fn, ms);
      demoTimersRef.current.push(id);
    };

    // Step 1 (0s): Reset + Start
    setDemoState({
      active: true,
      step: 1,
      caption: 'Step 1/6 · Resetting SignalSense C11 engine and starting Smart Priority mode across 2 junctions.',
      pulseHeap: false,
    });
    try {
      await api.resetSim();
      await api.updateConfig({ mode: 'smart', numIntersections: 2, speed: 1.0, arrivalRate: 2.0 });
      await api.startSim();
    } catch {}

    // Step 2 (8s): Rush Hour
    schedule(8000, async () => {
      setDemoState({
        active: true,
        step: 2,
        caption: 'Step 2/6 · Loading Rush Hour — linked-list FIFO queues fill up and adaptive green timing extends.',
        pulseHeap: false,
      });
      try {
        await api.applyScenario('rush_hour');
        await api.startSim();
      } catch {}
    });

    // Step 3 (24s): Spawn Police, Fire Truck, Ambulance on J1 West
    schedule(24000, async () => {
      setDemoState({
        active: true,
        step: 3,
        caption: 'Step 3/6 · Spawning Police (P2), Fire Truck (P1), then Ambulance (P0) on J1 West — watch Min-Heap sift-up.',
        pulseHeap: true,
      });
      try { await api.spawnEmergency(0, 'W', 'police'); } catch {}
    });
    schedule(25800, async () => {
      try { await api.spawnEmergency(0, 'W', 'fire_truck'); } catch {}
    });
    schedule(27600, async () => {
      try { await api.spawnEmergency(0, 'W', 'ambulance'); } catch {}
    });

    // Step 4 (42s): Follow Emergency Camera
    schedule(42000, () => {
      setCameraMode('follow');
      setDemoState({
        active: true,
        step: 4,
        caption: 'Step 4/6 · Camera switched to Follow Emergency — tracking Ambulance (P0) along the green corridor.',
        pulseHeap: false,
      });
    });

    // Step 5 (60s): Pulse Heap Panel & Explain
    schedule(60000, () => {
      setInspectorOpen(true);
      setDemoState({
        active: true,
        step: 5,
        caption: 'Step 5/6 · Live DSA Inspector: O(1) FIFO lane queues, O(1) Circular Queue ring, O(log n) Min-Heap.',
        pulseHeap: true,
      });
    });

    // Step 6 (75s): Switch to Fixed vs Smart Benchmark
    schedule(75000, () => {
      setTab('compare');
      setCompareAutoKey((k) => k + 1);
      setDemoState({
        active: true,
        step: 6,
        caption: 'Step 6/6 · Running deterministic Fixed-Timer vs Smart Priority benchmark with identical RNG seed.',
        pulseHeap: false,
      });
    });

    // End (90s)
    schedule(90000, () => {
      stopJudgeDemo();
    });
  }, [stopJudgeDemo]);

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape' && demoState.active) {
        stopJudgeDemo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (state?.running) api.pauseSim().then(fetchAll).catch(() => {});
        else api.startSim().then(fetchAll).catch(() => {});
      } else if (e.key === '1') {
        setCameraMode('orbit');
      } else if (e.key === '2') {
        setCameraMode('top');
      } else if (e.key === '3') {
        setCameraMode('follow');
      } else if (e.key === '4') {
        setCameraMode('tour');
      } else if (e.key === 'e' || e.key === 'E') {
        api.spawnEmergency(selectedInter, 'W', 'ambulance').then(fetchAll).catch(() => {});
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [demoState.active, stopJudgeDemo, state?.running, selectedInter, fetchAll]);

  useEffect(() => () => stopJudgeDemo(), [stopJudgeDemo]);

  const activePreemptions = (state?.intersections || []).filter((i) => i.preemptActive);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col">
      {/* Top Bar */}
      <header className="h-14 border-b border-[var(--border-hairline)] bg-[var(--bg-deep)] sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto h-full px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-md bg-[var(--bg-card)] border border-[var(--border-hairline)] flex flex-col items-center justify-center gap-[3px] py-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--negative)]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--warning)]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--positive)]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[16px] font-medium tracking-[-0.01em] text-[var(--text-primary)]">
                SignalSense
              </span>
              <span className="text-[12px] font-mono text-[var(--text-muted)] hidden sm:inline">
                C11 engine
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`h-8 px-3 rounded-lg text-[13px] font-medium flex items-center gap-2 whitespace-nowrap transition-colors duration-150 ${
                    active
                      ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 text-[12px] font-mono tabular-nums">
            <button
              onClick={demoState.active ? stopJudgeDemo : runJudgeDemo}
              className={`h-8 px-3 rounded-lg text-[12px] font-sans font-medium flex items-center gap-1.5 transition-colors duration-150 ${
                demoState.active
                  ? 'bg-red-500/20 text-red-400 border border-red-500/40 hover:bg-red-500/30'
                  : 'bg-sky-500 text-white hover:bg-sky-400'
              }`}
              title="Run 90-second scripted hackathon judge demo (ESC to stop)"
            >
              {demoState.active ? <X className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{demoState.active ? 'Stop Demo' : 'Run Judge Demo'}</span>
            </button>

            {state && (
              <span className="text-[var(--text-secondary)] hidden md:inline">
                tick {state.tick} · {(state.tick / 5).toFixed(1)}s
              </span>
            )}

            <button
              onClick={() => setIsDark((d) => !d)}
              className="w-8 h-8 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] hover:bg-[var(--bg-raised)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-150"
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun className="w-4 h-4" strokeWidth={1.5} /> : <Moon className="w-4 h-4" strokeWidth={1.5} />}
            </button>

            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  offline ? 'bg-[var(--negative)]' : 'bg-[var(--positive)]'
                }`}
              />
              <span className={offline ? 'text-[var(--negative)]' : 'text-[var(--text-secondary)]'}>
                {offline ? 'Offline' : 'Connected'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {offline && (
        <div className="max-w-[1440px] mx-auto w-full px-6 pt-4">
          <div className="bg-[var(--bg-card)] border border-[var(--negative)]/40 rounded-xl px-4 py-3 flex items-center gap-3 text-[13px]">
            <WifiOff className="w-4 h-4 text-[var(--negative)] shrink-0" strokeWidth={1.5} />
            <span className="text-[var(--text-secondary)]">
              Backend unreachable at <code className="font-mono text-[var(--text-primary)]">http://127.0.0.1:8080</code>. Start{' '}
              <code className="font-mono text-[var(--text-primary)]">backend/signalsense.exe</code> to resume live telemetry.
            </span>
          </div>
        </div>
      )}

      <main className="max-w-[1440px] mx-auto w-full px-6 py-4 flex-1 space-y-4">
        {tab === 'live' && (
          <>
            {/* Live KPI Strip */}
            <KPIStrip state={state} />

            {/* Priority-Sorted Emergency Alert Banner */}
            <EmergencyBanner
              state={state}
              muted={sirenMuted}
              onToggleMute={() => setSirenMuted((m) => !m)}
            />

            {/* Hero Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Control viewport · {state?.intersections?.length ?? 0} junctions
                </span>
                <span className="hidden xl:inline text-[11px] font-mono text-[var(--text-muted)]">
                  Space: play/pause · 1–4: camera · E: ambulance
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-[var(--bg-card)] p-1 rounded-lg border border-[var(--border-hairline)]">
                  <button
                    onClick={() => setViewMode('3d')}
                    className={`h-7 px-2.5 rounded-md text-[12px] font-medium flex items-center gap-1.5 transition-colors duration-150 ${
                      viewMode === '3d'
                        ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>3D WebGL</span>
                  </button>
                  <button
                    onClick={() => setViewMode('2d')}
                    className={`h-7 px-2.5 rounded-md text-[12px] font-medium flex items-center gap-1.5 transition-colors duration-150 ${
                      viewMode === '2d'
                        ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>2D Canvas</span>
                  </button>
                </div>

                <button
                  onClick={() => setInspectorOpen((v) => !v)}
                  className="h-9 px-3 rounded-lg text-[12px] font-medium bg-[var(--bg-card)] border border-[var(--border-hairline)] hover:bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 transition-colors duration-150"
                  title={inspectorOpen ? 'Collapse DSA inspector' : 'Expand DSA inspector'}
                >
                  {inspectorOpen ? (
                    <PanelRightClose className="w-4 h-4" strokeWidth={1.5} />
                  ) : (
                    <PanelRightOpen className="w-4 h-4" strokeWidth={1.5} />
                  )}
                  <span className="hidden sm:inline">DSA Inspector</span>
                </button>
              </div>
            </div>

            {/* Hero 3D/2D Viewport + Collapsible Docked Glass DSA Inspector */}
            <div className="relative flex flex-col lg:flex-row gap-4">
              <div className="flex-1 min-w-0">
                {viewMode === '3d' ? (
                  <Scene3D
                    state={state}
                    selectedInter={selectedInter}
                    onSelectInter={setSelectedInter}
                    isDark={isDark}
                    muted={sirenMuted}
                    onToggleMute={() => setSirenMuted((m) => !m)}
                    cameraMode={cameraMode}
                    onCameraModeChange={setCameraMode}
                    demoState={demoState}
                    onStopDemo={stopJudgeDemo}
                  />
                ) : (
                  <TrafficCanvas
                    state={state}
                    selectedInter={selectedInter}
                    onSelectInter={setSelectedInter}
                    isDark={isDark}
                  />
                )}
              </div>

              {inspectorOpen && (
                <aside className="w-full lg:w-[46%] xl:w-[48%] shrink-0 lg:h-[65vh] lg:min-h-[460px] overflow-y-auto rounded-2xl">
                  <DSAVisualizer
                    state={state}
                    selectedInter={selectedInter}
                    isDark={isDark}
                    pulseHeap={demoState.pulseHeap}
                  />
                </aside>
              )}
            </div>

            {/* Controls & Event Log Below */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7">
                <ControlPanel
                  state={state}
                  selectedInter={selectedInter}
                  onRefresh={fetchAll}
                />
              </div>
              <div className="lg:col-span-5">
                <EventLog events={events} activePreemptions={activePreemptions} />
              </div>
            </div>
          </>
        )}

        {tab === 'metrics' && <MetricsDashboard state={state} isDark={isDark} />}
        {tab === 'compare' && <CompareView isDark={isDark} autoRunKey={compareAutoKey} />}
        {tab === 'complexity' && <ComplexityTab />}
      </main>

      {/* Judge Demo Caption Bar (shown on non-3D tabs so it never covers ControlPanel) */}
      {demoState.active && (tab !== 'live' || viewMode !== '3d') && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-3xl bg-zinc-950/90 text-zinc-100 border border-sky-500/40 backdrop-blur-md rounded-xl px-4 py-3 shadow-xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[11px] shrink-0">
              DEMO {demoState.step}/6
            </span>
            <span className="text-[13px] truncate">{demoState.caption}</span>
          </div>
          <button
            onClick={stopJudgeDemo}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-mono shrink-0"
          >
            ESC · Skip
          </button>
        </div>
      )}
    </div>
  );
}
