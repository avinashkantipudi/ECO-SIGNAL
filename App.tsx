import React, { useState, useEffect, useRef } from 'react';
import { SimulationSection } from './components/SimulationSection';
import { EmissionOverviewSection } from './components/EmissionOverviewSection';
import { CarbonPressurePanel } from './components/CarbonPressurePanel';
import { WaveformSection } from './components/WaveformSection';
import { LaneRecordsSection } from './components/LaneRecordsSection';
import { Vehicle, IntersectionState, SimulationStats, ControlMode, LightState, Direction, DecisionLog } from './types';
import { createVehicle, updateTraffic } from './services/simulationEngine';
import { SIMULATION_TICK_MS } from './constants';
import { Wind, Zap } from 'lucide-react';

const INITIAL_STATS: SimulationStats = {
  totalCO2: 0,
  laneCumulativeCO2: {
    [Direction.NORTH]: 0,
    [Direction.SOUTH]: 0,
    [Direction.EAST]: 0,
    [Direction.WEST]: 0
  },
  laneSavedCO2: {
    [Direction.NORTH]: 0,
    [Direction.SOUTH]: 0,
    [Direction.EAST]: 0,
    [Direction.WEST]: 0
  },
  totalSavedCO2: 0,
  throughput: 0,
  avgWaitTime: 0,
  stoppedVehicles: 0,
  currentStep: 0,
  highEmissionStops: 0,
  currentReward: 0,
  emissionDensity: 0,
  trafficDensity: 0.15,
  phaseSwitches: 0,
  pucExpiredCount: 0,
};

const INITIAL_INTERSECTION: IntersectionState = {
  lights: {
      [Direction.NORTH]: LightState.GREEN,
      [Direction.SOUTH]: LightState.RED,
      [Direction.EAST]: LightState.RED,
      [Direction.WEST]: LightState.RED
  },
  activeDirection: Direction.NORTH,
  timer: 50,
  greenWaveActive: false,
  greenWaveReason: null,
  lastExtensionTime: 0,
  laneScores: {
      [Direction.NORTH]: 0,
      [Direction.SOUTH]: 0,
      [Direction.EAST]: 0,
      [Direction.WEST]: 0
  },
  sensors: {
      [Direction.NORTH]: false,
      [Direction.SOUTH]: false,
      [Direction.EAST]: false,
      [Direction.WEST]: false
  }
};

function getDecisionReason(reason: string): string {
  const map: Record<string, string> = {
    'HEAVY_VEHICLE':   'Bus/truck detected by 300m upstream sensor',
    'PLATOON_FLOW':    'Vehicle platoon approaching — maintaining flow',
    'HIGH_QUEUE':      'Lane queue exceeded pressure threshold',
    'QUEUE_BUILDUP':   'Rapid queue accumulation detected',
    'EV_PRIORITY':     'EV detected — zero emission priority',
    'SAFETY_CLEARANCE':'Safety clearance for junction',
    'CP-SWITCH':       'Carbon Pressure threshold exceeded — switching to high-CP lane',
  };
  return map[reason] ?? 'Standard signal decision';
}

export default function App() {
  // State
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [intersection, setIntersection] = useState<IntersectionState>(INITIAL_INTERSECTION);
  const [stats, setStats] = useState<SimulationStats>(INITIAL_STATS);
  const [mode, setMode] = useState<ControlMode>('FIXED');
  const [isRunning, setIsRunning] = useState(false);
  
  // Update history to include lane breakdown
  const [history, setHistory] = useState<{ 
      step: number; 
      co2: number; 
      co2_N: number;
      co2_S: number;
      co2_E: number;
      co2_W: number;
      stopped: number 
  }[]>([]);

  const [waveformHistory, setWaveformHistory] = useState<
    Array<{ time: number; ns: number; ew: number; fixed: number }>
  >([]);


  const [lastDecision, setLastDecision] = useState<DecisionLog | null>(null);
  const fixedTimerAccumulator = useRef(0); // baseline CO2 estimate for fixed timer
  const prevCumulativeRef = useRef({ nsTotal: 0, ewTotal: 0 }); // track previous cumulative NS/EW for delta calculation

  const prevActiveDirection = useRef<Direction>(Direction.NORTH);
  
  // Handlers
  const handleReset = () => {
    setIsRunning(false);
    setVehicles([]);
    setIntersection(INITIAL_INTERSECTION);
    setStats(INITIAL_STATS);
    setHistory([]);
    setWaveformHistory([]);
    setLastDecision(null);
    fixedTimerAccumulator.current = 0;
    prevCumulativeRef.current = { nsTotal: 0, ewTotal: 0 };
  };

  // Simulation Loop
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    if (isRunning) {
       timeoutId = setTimeout(() => {
          // 1. Spawn Check (Use Dynamic Rate from previous stats)
          let currentVehicles = [...vehicles];
          // Use the trafficDensity calculated by the engine in the previous step
          if (Math.random() < stats.trafficDensity) {
            const newCar = createVehicle(Date.now());
            
            // Safe spawn check: Is the start of this lane occupied?
            const isEntryBlocked = currentVehicles.some(v => 
                v.direction === newCar.direction && v.position < 8
            );

            if (!isEntryBlocked) {
                currentVehicles.push(newCar);
            }
          }

          // 2. Run Engine
          const result = updateTraffic(currentVehicles, intersection, stats, mode);

          setVehicles(result.newVehicles);
          setIntersection(result.newIntersection);
          
          // compute current lane CO2 (unscaled)
          // Calculate NS and EW as cumulative totals from engine
          const ns = (result.newStats.laneCumulativeCO2[Direction.NORTH] ?? 0)
                   + (result.newStats.laneCumulativeCO2[Direction.SOUTH] ?? 0);
          const ew = (result.newStats.laneCumulativeCO2[Direction.EAST] ?? 0)
                   + (result.newStats.laneCumulativeCO2[Direction.WEST] ?? 0);
          
          // Calculate deltas from previous cumulative values
          const deltaNS = Math.max(0, ns - prevCumulativeRef.current.nsTotal);
          const deltaEW = Math.max(0, ew - prevCumulativeRef.current.ewTotal);
          
          // Update refs for next iteration
          prevCumulativeRef.current = { nsTotal: ns, ewTotal: ew };

          // fixed timer baseline + saved calculation
          fixedTimerAccumulator.current += (deltaNS + deltaEW) * 1.023;
          const saved = fixedTimerAccumulator.current - result.newStats.totalCO2;
          const updatedStats = { ...result.newStats, totalSavedCO2: saved };
          setStats(updatedStats);

          // waveform history update: scale deltas and store
          setWaveformHistory(prev => {
            const scaledNS = deltaNS * 100;
            const scaledEW = deltaEW * 100;
            const scaledFixed = (deltaNS + deltaEW) * 100 * 1.023;
            return [...prev.slice(-60), {
              time: result.newStats.currentStep,
              ns: scaledNS,
              ew: scaledEW,
              fixed: scaledFixed
            }];
          });

          // Update last decision from greenWaveReason
          if (result.newIntersection.greenWaveReason) {
            const nsScore = (result.newStats.laneCumulativeCO2[Direction.NORTH] ?? 0)
                          + (result.newStats.laneCumulativeCO2[Direction.SOUTH] ?? 0);
            const ewScore = (result.newStats.laneCumulativeCO2[Direction.EAST] ?? 0)
                          + (result.newStats.laneCumulativeCO2[Direction.WEST] ?? 0);

            setLastDecision({
              timestamp: result.newStats.currentStep * 0.1,
              action: result.newIntersection.greenWaveReason,
              reason: getDecisionReason(result.newIntersection.greenWaveReason),
              cpNS: nsScore / 1000,
              cpEW: ewScore / 1000,
              pucExpiredDetected: result.newIntersection.sensors[Direction.NORTH]
                               || result.newIntersection.sensors[Direction.EAST],
              winningLane: [Direction.NORTH, Direction.SOUTH]
                .includes(result.newIntersection.activeDirection) ? 'NS' : 'EW'
            });
          }

          // Fire decision on ANY direction change (not just greenWaveReason)
          if (result.newIntersection.activeDirection !== prevActiveDirection.current) {
            prevActiveDirection.current = result.newIntersection.activeDirection;
            
            const nsScore = (result.newStats.laneCumulativeCO2[Direction.NORTH] ?? 0)
                          + (result.newStats.laneCumulativeCO2[Direction.SOUTH] ?? 0);
            const ewScore = (result.newStats.laneCumulativeCO2[Direction.EAST] ?? 0)
                          + (result.newStats.laneCumulativeCO2[Direction.WEST] ?? 0);

            setLastDecision({
              timestamp: result.newStats.currentStep * 0.1,
              action: result.newIntersection.greenWaveReason ?? 'CP-SWITCH',
              reason: getDecisionReason(result.newIntersection.greenWaveReason ?? 'CP-SWITCH'),
              cpNS: nsScore / 1000,
              cpEW: ewScore / 1000,
              pucExpiredDetected: result.newIntersection.sensors[Direction.NORTH]
                               || result.newIntersection.sensors[Direction.EAST],
              winningLane: [Direction.NORTH, Direction.SOUTH]
                .includes(result.newIntersection.activeDirection) ? 'NS' : 'EW'
            });
          }
          
          // 3. Update History (throttle to every 5 ticks)
          if (result.newStats.currentStep % 5 === 0) {
            setHistory(prev => [...prev.slice(-99), { 
                step: result.newStats.currentStep, 
                co2: result.newStats.totalCO2,
                co2_N: result.newStats.laneCumulativeCO2[Direction.NORTH],
                co2_S: result.newStats.laneCumulativeCO2[Direction.SOUTH],
                co2_E: result.newStats.laneCumulativeCO2[Direction.EAST],
                co2_W: result.newStats.laneCumulativeCO2[Direction.WEST],
                stopped: result.newStats.stoppedVehicles
            }]);
          }

       }, SIMULATION_TICK_MS);
    }

    return () => clearTimeout(timeoutId);
  }, [isRunning, vehicles, intersection, stats, mode]);


  return (
    <div style={{ background: '#0a0f1e', minHeight: '100vh', color: '#e2e8f0', fontFamily: 'sans-serif' }}>
      {/* Header */}
      <header style={{ background: '#0f172a', borderBottom: '1px solid #1e293b', padding: '16px', position: 'sticky', top: 0, zIndex: 50 }}>
        <div style={{ maxWidth: '100%', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ padding: '8px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
              <Wind style={{ color: '#10b981' }} size={24} />
            </div>
            <div>
              <h1 style={{ fontSize: '20px', fontWeight: 700, background: 'linear-gradient(to right, #10b981, #14b8a6)', backgroundClip: 'text', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', margin: 0 }}>
                EcoSignal
              </h1>
              <p style={{ fontSize: '11px', color: '#64748b', fontWeight: 500, letterSpacing: '0.05em', margin: '4px 0 0 0' }}>MARL TRAFFIC OPTIMIZATION</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '14px' }}>
            <div style={{ padding: '6px 12px', borderRadius: '9999px', background: '#1e293b', border: '1px solid #334155', color: '#cbd5e1' }}>
              Step: <span style={{ fontFamily: 'monospace', color: '#10b981' }}>{stats.currentStep}</span>
            </div>
            <div style={{ padding: '6px 12px', borderRadius: '9999px', border: '1px solid #334155', background: mode === 'MARL' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(59, 130, 246, 0.2)', color: mode === 'MARL' ? '#10b981' : '#3b82f6' }}>
              Mode: <span style={{ fontWeight: 700 }}>{mode}</span>
            </div>
            <div style={{ padding: '6px 12px', borderRadius: '9999px', background: 'rgba(168, 85, 247, 0.2)', border: '1px solid rgba(168, 85, 247, 0.5)', color: '#d8b4fe', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Zap size={14} style={{ fill: 'currentColor' }} />
              <span style={{ fontWeight: 700, fontSize: '12px', letterSpacing: '0.05em' }}>GPU ENABLED</span>
            </div>
          </div>
        </div>
      </header>

      {/* Page Content - Single column, scrollable */}
      <main style={{ maxWidth: '100%', margin: '0 auto', padding: '24px', background: '#0a0f1e' }}>
        {/* SECTION 1: SIMULATION */}
        <SimulationSection
          vehicles={vehicles}
          intersection={intersection}
          isRunning={isRunning}
          onTogglePlay={() => setIsRunning(!isRunning)}
          onReset={handleReset}
          mode={mode}
          setMode={setMode}
        />

        {/* SECTION 2: EMISSION OVERVIEW */}
        <EmissionOverviewSection stats={stats} />

        {/* SECTION 3: CARBON PRESSURE MONITOR */}
        <CarbonPressurePanel
          intersectionState={intersection}
          stats={stats}
          waveformHistory={waveformHistory}
          lastDecision={lastDecision}
        />

        {/* SECTION 4: LIVE EMISSION WAVEFORM */}
        <WaveformSection waveformHistory={waveformHistory} />

        {/* SECTION 5: LANE RECORDS */}
        <LaneRecordsSection stats={stats} intersection={intersection} />
      </main>
    </div>
  );
}