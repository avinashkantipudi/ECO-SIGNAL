import React from 'react';
import { SimulationStats, Direction, IntersectionState } from '../types';

interface Props {
  stats: SimulationStats;
  intersection: IntersectionState;
}

export const LaneRecordsSection: React.FC<Props> = ({ stats, intersection }) => {
  const directions = [Direction.NORTH, Direction.SOUTH, Direction.EAST, Direction.WEST];
  const directionColors = {
    [Direction.NORTH]: { letter: 'N', bg: '#6366f1', border: 'border-indigo-500/30' },
    [Direction.SOUTH]: { letter: 'S', bg: '#3b82f6', border: 'border-blue-500/30' },
    [Direction.EAST]: { letter: 'E', bg: '#10b981', border: 'border-emerald-500/30' },
    [Direction.WEST]: { letter: 'W', bg: '#f59e0b', border: 'border-amber-500/30' },
  };

  const maxCO2 = Math.max(...(Object.values(stats.laneCumulativeCO2) as number[]), 10);

  return (
    <section style={{ background: '#0f172a', padding: '20px', borderRadius: '12px', marginBottom: '16px' }}>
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
        LANE RECORDS
      </div>
      <div style={{
        fontSize: '12px',
        color: '#475569',
        marginBottom: '12px'
      }}>
        Real-time per-lane emission tracking
      </div>

      {/* 4 Lane Cards in single row */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '12px'
      }}>
        {directions.map(dir => {
          const consumed = stats.laneCumulativeCO2[dir];
          const saved = stats.laneSavedCO2[dir];
          const consumedPercent = (consumed / maxCO2) * 100;
          const colors = directionColors[dir];
          const isActive = intersection.activeDirection === dir;
          const pucValid = true; // Would need to track this from vehicles

          return (
            <div
              key={dir}
              style={{
                background: '#1e293b',
                border: `1px solid #334155`,
                borderRadius: '10px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px'
              }}
            >
              {/* Header with direction letter and name */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <div style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '6px',
                    background: colors.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#fff'
                  }}>
                    {colors.letter}
                  </div>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#e2e8f0' }}>
                      {dir} LANE
                    </div>
                    <div style={{ fontSize: '10px', color: '#64748b' }}>
                      ID: {dir.substring(0, 3)}-{Math.floor(Math.random() * 1000)}
                    </div>
                  </div>
                </div>
                {isActive && (
                  <div style={{
                    background: '#14532d',
                    border: '1px solid #22c55e',
                    color: '#22c55e',
                    fontSize: '9px',
                    fontWeight: 700,
                    padding: '4px 8px',
                    borderRadius: '4px',
                    letterSpacing: '0.5px'
                  }}>
                    ACTIVE
                  </div>
                )}
              </div>

              {/* Stats Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '8px'
              }}>
                {/* Emission */}
                <div style={{
                  background: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '8px',
                  display: 'flex',
                  flexDirection: 'column'
                }}>
                  <div style={{ fontSize: '9px', color: '#64748b', fontWeight: 700, marginBottom: '4px', letterSpacing: '0.5px' }}>
                    EMISSION
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#e2e8f0' }}>
                    {consumed.toFixed(0)}<span style={{ fontSize: '11px', color: '#64748b', marginLeft: '2px' }}>g</span>
                  </div>
                </div>

                {/* Prevented */}
                <div style={{
                  background: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  padding: '8px',
                  display: 'flex',
                  flexDirection: 'column'
                }}>
                  <div style={{ fontSize: '9px', color: '#22c55e', fontWeight: 700, marginBottom: '4px', letterSpacing: '0.5px' }}>
                    PREVENTED
                  </div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#22c55e' }}>
                    {saved.toFixed(0)}<span style={{ fontSize: '11px', color: '#16a34a', marginLeft: '2px' }}>g</span>
                  </div>
                </div>
              </div>

              {/* Load Bar */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '9px', color: '#64748b', marginBottom: '4px' }}>
                  <span>Relative Load</span>
                  <span>{consumedPercent.toFixed(0)}%</span>
                </div>
                <div style={{
                  width: '100%',
                  height: '6px',
                  background: '#0f172a',
                  borderRadius: '3px',
                  overflow: 'hidden'
                }}>
                  <div
                    style={{
                      height: '100%',
                      background: colors.bg,
                      width: `${Math.max(consumedPercent, 2)}%`,
                      transition: 'width 0.3s ease'
                    }}
                  />
                </div>
              </div>

              {/* PUC Status */}
              <div style={{
                fontSize: '10px',
                fontWeight: 700,
                padding: '6px 8px',
                borderRadius: '4px',
                background: '#0f172a',
                color: pucValid ? '#22c55e' : '#ef4444',
                textAlign: 'center'
              }}>
                {pucValid ? '✓ PUC Valid' : '✗ PUC Expired'}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
