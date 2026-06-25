import React, { useMemo } from 'react';
import {
  CarbonPressureData,
  DecisionLog,
  Direction,
  SimulationStats,
  IntersectionState,
  VehicleType
} from '../types';

// ── Vehicle emission weights (from AI agent analysis) ──
const VEHICLE_WEIGHTS: Record<VehicleType, number> = {
  truck:   6.2,
  bus:     8.9,
  diesel:  3.1,
  petrol:  1.0,
  auto:    0.7,
  bike:    0.3,
  ev:      0.0,
};

// ── CP Formula Weights ─────────────────────────────────
const ALPHA = 0.35; // emission density
const BETA  = 0.30; // rate of change
const GAMMA = 0.20; // stop frequency
const DELTA = 0.15; // acceleration burst risk

// ── Decision color map ────────────────────────────────
const DECISION_COLORS: Record<string, string> = {
  'CP-extend':        '#a78bfa',
  'CP-switch':        '#60a5fa',
  'EQ-vtype-weight':  '#34d399',
  'EQ-PUC-expired':   '#ef4444',
  'EQ-rising-wait':   '#f59e0b',
  'osc-damp-switch':  '#fb923c',
  'min-time':         '#475569',
  'yellow':           '#fbbf24',
  'normal-switch':    '#94a3b8',
  'HEAVY_VEHICLE':    '#ef4444',
  'PLATOON_FLOW':     '#60a5fa',
  'HIGH_QUEUE':       '#f59e0b',
  'QUEUE_BUILDUP':    '#fb923c',
  'EV_PRIORITY':      '#34d399',
};

// ── Helper: compute CP score ──────────────────────────
function computeCP(
  rho: number,
  rhoPrime: number,
  stopFreq: number,
  accelBurst: number
): number {
  const rhoN      = rho      / 100000;
  const rpN       = Math.max(0, rhoPrime) / 50000;
  const sfN       = Math.min(stopFreq / 5, 1.0);
  const abN       = accelBurst;
  return ALPHA * rhoN + BETA * rpN + GAMMA * sfN + DELTA * abN;
}

// ── Trend Arrow ───────────────────────────────────────
const TrendArrow: React.FC<{ trend: string; value: number }> = ({ trend, value }) => {
  const config = {
    rising:  { arrow: '↑', color: '#ef4444' },
    falling: { arrow: '↓', color: '#22c55e' },
    stable:  { arrow: '→', color: '#94a3b8' },
  }[trend] ?? { arrow: '→', color: '#94a3b8' };

  return (
    <span style={{ color: config.color, fontWeight: 700, fontSize: 16 }}>
      {config.arrow}
      <span style={{ fontSize: 11 }}>{value > 0 ? '+' : ''}{value.toFixed(0)}</span>
    </span>
  );
};

// ── CP Progress Bar ───────────────────────────────────
const CPBar: React.FC<{ value: number }> = ({ value }) => {
  const pct   = Math.min(value * 100, 100);
  const color = pct > 60 ? '#ef4444' : pct > 35 ? '#f59e0b' : '#22c55e';
  return (
    <div style={{ background: '#1e293b', borderRadius: 6, height: 10, width: '100%', marginTop: 6 }}>
      <div style={{
        width: `${pct}%`, height: '100%', background: color,
        borderRadius: 6, transition: 'width 0.4s ease',
        boxShadow: `0 0 6px ${color}55`
      }} />
    </div>
  );
};

// ── Single Lane CP Card ───────────────────────────────
const CPCard: React.FC<{
  data: CarbonPressureData;
  isActive: boolean;
}> = ({ data, isActive }) => {
  const borderColor = isActive ? '#22c55e' : '#334155';
  const labelColor  = data.lane === 'NS' ? '#818cf8' : '#38bdf8';

  return (
    <div style={{
      flex: 1, background: '#0f172a',
      border: `1px solid ${borderColor}`,
      borderRadius: 12, padding: 14,
      boxShadow: isActive ? `0 0 12px ${borderColor}33` : 'none',
      transition: 'all 0.3s ease'
    }}>
      {/* Lane label + active badge */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ color: labelColor, fontWeight: 700, fontSize: 13, letterSpacing: 1 }}>
          {data.lane === 'NS' ? '↕ N–S LANES' : '↔ E–W LANES'}
        </span>
        {isActive && (
          <span style={{
            background: '#14532d', color: '#22c55e',
            fontSize: 9, fontWeight: 700, padding: '2px 6px',
            borderRadius: 4, letterSpacing: 1
          }}>
            GREEN
          </span>
        )}
      </div>

      {/* CP Score + Bar */}
      <div style={{ marginTop: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span style={{ color: '#64748b', fontSize: 11 }}>Carbon Pressure</span>
          <span style={{ color: '#a78bfa', fontWeight: 700, fontSize: 15 }}>
            {data.cpScore.toFixed(4)}
          </span>
        </div>
        <CPBar value={data.cpScore} />
      </div>

      {/* 4 Components Grid */}
      <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {/* ρ(t) */}
        <div style={{ background: '#1e293b', borderRadius: 8, padding: '6px 10px' }}>
          <div style={{ color: '#475569', fontSize: 10 }}>ρ(t) CO₂ Density</div>
          <div style={{ color: '#e2e8f0', fontWeight: 600, fontSize: 12, marginTop: 2 }}>
            {data.rho.toFixed(0)} <span style={{ color: '#64748b', fontSize: 10 }}>mg/s</span>
          </div>
        </div>

        {/* dCO₂/dt */}
        <div style={{ background: '#1e293b', borderRadius: 8, padding: '6px 10px' }}>
          <div style={{ color: '#475569', fontSize: 10 }}>ρ'(t) dCO₂/dt</div>
          <div style={{ marginTop: 2 }}>
            <TrendArrow trend={data.trend} value={data.rhoPrime} />
          </div>
        </div>

        {/* Stop Frequency */}
        <div style={{ background: '#1e293b', borderRadius: 8, padding: '6px 10px' }}>
          <div style={{ color: '#475569', fontSize: 10 }}>Sf(t) Stop Freq</div>
          <div style={{ color: '#e2e8f0', fontWeight: 600, fontSize: 12, marginTop: 2 }}>
            {data.stopFrequency.toFixed(2)}<span style={{ color: '#64748b', fontSize: 10 }}>/s</span>
          </div>
        </div>

        {/* Acceleration Burst */}
        <div style={{
          background: data.accelBurstRisk > 0.5 ? '#431407' : '#1e293b',
          borderRadius: 8, padding: '6px 10px',
          border: data.accelBurstRisk > 0.5 ? '1px solid #f9731655' : 'none'
        }}>
          <div style={{ color: '#475569', fontSize: 10 }}>Ab(t) Burst Risk</div>
          <div style={{
            color: data.accelBurstRisk > 0.5 ? '#fb923c' : '#22c55e',
            fontWeight: 700, fontSize: 12, marginTop: 2
          }}>
            {(data.accelBurstRisk * 100).toFixed(0)}%
          </div>
        </div>
      </div>

      {/* Dominant vehicle type */}
      {data.dominantVehicleType && (
        <div style={{
          marginTop: 8, background: '#1e293b', borderRadius: 6,
          padding: '4px 8px', display: 'flex', justifyContent: 'space-between'
        }}>
          <span style={{ color: '#475569', fontSize: 10 }}>Dominant Vehicle</span>
          <span style={{
            color: ['bus','truck','diesel'].includes(data.dominantVehicleType)
              ? '#ef4444' : '#94a3b8',
            fontSize: 11, fontWeight: 600, textTransform: 'uppercase'
          }}>
            {data.dominantVehicleType}
            {data.dominantVehicleType === 'ev' && ' [EV]'}
            {data.dominantVehicleType === 'bus' && ' [BUS]'}
            {data.dominantVehicleType === 'truck' && ' [HVY]'}
          </span>
        </div>
      )}
    </div>
  );
};

// ── Main CarbonPressurePanel Component ────────────────
interface Props {
  intersectionState: IntersectionState;
  stats: SimulationStats;
  waveformHistory: Array<{ time: number; ns: number; ew: number; fixed: number }>;
  lastDecision: DecisionLog | null;
}

export const CarbonPressurePanel: React.FC<Props> = ({
  intersectionState,
  stats,
  waveformHistory,
  lastDecision,
}) => {
  // Compute CP for NS lanes (N + S)
  const nsCO2 = (stats.laneCumulativeCO2[Direction.NORTH] ?? 0)
              + (stats.laneCumulativeCO2[Direction.SOUTH] ?? 0);
  const ewCO2 = (stats.laneCumulativeCO2[Direction.EAST] ?? 0)
              + (stats.laneCumulativeCO2[Direction.WEST] ?? 0);

  // Improved ρ'(t) based on waveform history. We look at the
  // lane-specific CO₂ deltas stored every tick (scaled). Compute the
  // difference between the average of the newest 5 entries and the
  // previous 5 entries. Thresholds are ±100 (mg/s) for rising/falling.
  const calculateTrend = (
    history: Array<{ time: number; ns: number; ew: number; fixed: number }>,
    isNS: boolean
  ): { rhoPrime: number; trend: 'rising' | 'falling' | 'stable' } => {
    // need at least 10 samples
    if (history.length < 10) {
      return { rhoPrime: 0, trend: 'stable' };
    }
    const values = history.map(h => (isNS ? h.ns : h.ew));
    const last5 = values.slice(-5);
    const prev5 = values.slice(-10, -5);
    const lastAvg = last5.reduce((s, v) => s + v, 0) / last5.length;
    const prevAvg = prev5.reduce((s, v) => s + v, 0) / prev5.length;
    const diff = lastAvg - prevAvg;
    return {
      rhoPrime: diff,
      trend: diff > 100 ? 'rising' : diff < -100 ? 'falling' : 'stable'
    };
  };

  const nsData = calculateTrend(waveformHistory, true);
  const ewData = calculateTrend(waveformHistory, false);
  const rhoPrimeNS = nsData.rhoPrime;
  const rhoPrimeEW = ewData.rhoPrime;
  const trendNS = nsData.trend;
  const trendEW = ewData.trend;

  const nsStopFreq = intersectionState.laneScores[Direction.NORTH] / 1000;
  const ewStopFreq = intersectionState.laneScores[Direction.EAST]  / 1000;

  const nsActive = [Direction.NORTH, Direction.SOUTH].includes(intersectionState.activeDirection);
  const ewActive = [Direction.EAST,  Direction.WEST ].includes(intersectionState.activeDirection);

  const cpNS: CarbonPressureData = {
    lane: 'NS', rho: nsCO2, rhoPrime: rhoPrimeNS,
    stopFrequency: nsStopFreq, accelBurstRisk: Math.min(nsStopFreq / 5, 1),
    cpScore: computeCP(nsCO2, rhoPrimeNS, nsStopFreq, Math.min(nsStopFreq / 5, 1)),
    trend: trendNS,
    dominantVehicleType: intersectionState.sensors[Direction.NORTH] ? 'bus' : null,
  };

  const cpEW: CarbonPressureData = {
    lane: 'EW', rho: ewCO2, rhoPrime: rhoPrimeEW,
    stopFrequency: ewStopFreq, accelBurstRisk: Math.min(ewStopFreq / 5, 1),
    cpScore: computeCP(ewCO2, rhoPrimeEW, ewStopFreq, Math.min(ewStopFreq / 5, 1)),
    trend: trendEW,
    dominantVehicleType: intersectionState.sensors[Direction.EAST] ? 'bus' : null,
  };

  const actionColor = lastDecision
    ? (DECISION_COLORS[lastDecision.action] ?? '#94a3b8')
    : '#94a3b8';

  // Detailed winner/loser and reason
  const decisionDetail = lastDecision ? (() => {
      const winnerIsNS = lastDecision.cpNS >= lastDecision.cpEW;
      const winnerScore = winnerIsNS ? lastDecision.cpNS : lastDecision.cpEW;
      const loserScore = winnerIsNS ? lastDecision.cpEW : lastDecision.cpNS;
      const winnerLabel = winnerIsNS ? 'NS' : 'EW';
      const winnerData = winnerIsNS ? cpNS : cpEW;
      const comps = [
        { name: 'rho', value: ALPHA * winnerData.rho },
        { name: 'rhoPrime', value: BETA * winnerData.rhoPrime },
        { name: 'stopFreq', value: GAMMA * winnerData.stopFrequency },
        { name: 'accel', value: DELTA * winnerData.accelBurstRisk },
      ];
      const top = comps.reduce((a,b) => a.value > b.value ? a : b);
      let reasonDetail = '';
      switch (top.name) {
        case 'accel':
          reasonDetail = `${winnerLabel} burst risk ${(winnerData.accelBurstRisk*100).toFixed(0)}% — acceleration spike imminent`;
          break;
        case 'rho':
          reasonDetail = `${winnerLabel} density high (${winnerData.rho.toFixed(0)} mg/s)`;
          break;
        case 'rhoPrime':
          reasonDetail = `${winnerLabel} emissions ${winnerData.rhoPrime>0 ? 'rising' : 'falling'} rapidly`;
          break;
        case 'stopFreq':
          reasonDetail = `${winnerLabel} stop frequency ${winnerData.stopFrequency.toFixed(2)}/s exceeding threshold`;
          break;
      }
      if (Math.abs(lastDecision.cpNS - lastDecision.cpEW) < 0.005) {
        reasonDetail = `Equal CP — ${winnerLabel} waited longer (fairness)`;
      }
      return { winnerLabel, winnerScore, loserScore, reasonDetail };
  })() : null;

  // Last 30 waveform points for live graph
  const liveData = waveformHistory.slice(-30);

  return (
    <section style={{
      background: '#0f172a',
      borderRadius: 12, padding: 20, marginBottom: 16,
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace"
    }}>
      {/* Section Header */}
      <div style={{
        fontSize: '11px',
        fontWeight: 700,
        letterSpacing: '2px',
        color: '#64748b',
        marginBottom: '6px',
        paddingBottom: '12px',
        borderBottom: '1px solid #1e293b'
      }}>
        CARBON PRESSURE MONITOR
      </div>
      <div style={{
        fontSize: '11px',
        color: '#475569',
        marginBottom: '12px',
        fontFamily: 'monospace'
      }}>
        CP = α·ρ(t) + β·ρ'(t) + γ·Sf(t) + δ·Ab(t) | α={ALPHA} β={BETA} γ={GAMMA} δ={DELTA}
      </div>

      {/* PUC Badge - top right */}
      <div style={{
        position: 'absolute',
        top: '20px',
        right: '20px',
        display: 'flex',
        gap: '8px'
      }}>
        {/* PUC Expired Badge */}
        <div style={{
          background: stats.pucExpiredCount > 0 ? '#450a0a' : '#1e293b',
          border: `1px solid ${stats.pucExpiredCount > 0 ? '#ef4444' : '#334155'}`,
          borderRadius: 8, padding: '6px 12px', textAlign: 'center'
        }}>
          <div style={{ color: '#64748b', fontSize: 9, letterSpacing: 1 }}>PUC EXPIRED</div>
          <div style={{
            color: stats.pucExpiredCount > 0 ? '#ef4444' : '#475569',
            fontWeight: 700, fontSize: 16
          }}>
            {stats.pucExpiredCount}
          </div>
        </div>
      </div>

      {/* ── CP Cards Row 1 ── */}
      <div style={{ display: 'flex', gap: 12, marginBottom: '12px', position: 'relative' }}>
        <CPCard data={cpNS} isActive={nsActive} />
        <CPCard data={cpEW} isActive={ewActive} />
      </div>

      {/* ── Decision Reason Panel ── */}
      {lastDecision ? (
        <div style={{
          marginTop: 12, background: '#1e293b',
          borderRadius: 10, padding: 12,
          borderLeft: `3px solid ${actionColor}`
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ color: '#475569', fontSize: 10, letterSpacing: 1 }}>
              LAST DECISION @ {lastDecision.timestamp.toFixed(1)}s
            </span>
            <span style={{ color: '#475569', fontSize: 10 }}>
              NS:{lastDecision.cpNS.toFixed(3)} | EW:{lastDecision.cpEW.toFixed(3)}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: actionColor, fontWeight: 700, fontSize: 14 }}>
              {lastDecision.action.toUpperCase()}
            </span>
            <span style={{ color: '#94a3b8', fontSize: 11, fontStyle: 'italic' }}>
              {lastDecision.reason}
            </span>
          </div>

          {/* detailed winner info */}
          {decisionDetail && (
            <div style={{ marginTop: 6, color: '#cbd5e1', fontSize: 11 }}>
              {`${decisionDetail.winnerLabel} won (CP: ${decisionDetail.winnerScore.toFixed(3)} vs ${decisionDetail.loserScore.toFixed(3)}) — ${decisionDetail.reasonDetail}`}
            </div>
          )}

          {lastDecision.pucExpiredDetected && (
            <div style={{
              marginTop: 6, color: '#ef4444', fontSize: 11,
              background: '#450a0a55', borderRadius: 4, padding: '3px 8px',
              border: '1px solid #ef444433'
            }}>
              ⚠ PUC-expired vehicle detected in waiting lane
            </div>
          )}
        </div>
      ) : (
        <div style={{
          marginTop: 12, background: '#1e293b', borderRadius: 10,
          padding: 12, textAlign: 'center', color: '#334155', fontSize: 12
        }}>
          Waiting for first decision...
        </div>
      )}

    </section>
  );
};