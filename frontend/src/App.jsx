import React, { useCallback, useEffect, useState } from 'react';
import { WifiOff, Cpu, BarChart3, GitCompare, BookOpen, Sun, Moon, Box, Grid } from 'lucide-react';
import { api } from './api';
import TrafficCanvas from './components/TrafficCanvas';
import Scene3D from './three/Scene';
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

  const activePreemptions = (state?.intersections || []).filter((i) => i.preemptActive);

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex flex-col">
      {/* 56px Top Bar */}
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

      <main className="max-w-[1440px] mx-auto w-full px-6 py-5 flex-1">
        {tab === 'live' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-4">
              {/* 2D / 3D Viewport Switcher */}
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Junction viewport ({state?.intersections?.length ?? 0} active)
                </span>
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
              </div>

              {viewMode === '3d' ? (
                <Scene3D
                  state={state}
                  selectedInter={selectedInter}
                  onSelectInter={setSelectedInter}
                  isDark={isDark}
                />
              ) : (
                <TrafficCanvas
                  state={state}
                  selectedInter={selectedInter}
                  onSelectInter={setSelectedInter}
                  isDark={isDark}
                />
              )}

              <ControlPanel
                state={state}
                selectedInter={selectedInter}
                onRefresh={fetchAll}
              />
            </div>

            <div className="lg:col-span-5 space-y-4">
              <DSAVisualizer state={state} selectedInter={selectedInter} isDark={isDark} />
              <EventLog events={events} activePreemptions={activePreemptions} />
            </div>
          </div>
        )}

        {tab === 'metrics' && <MetricsDashboard state={state} isDark={isDark} />}
        {tab === 'compare' && <CompareView isDark={isDark} />}
        {tab === 'complexity' && <ComplexityTab />}
      </main>
    </div>
  );
}
