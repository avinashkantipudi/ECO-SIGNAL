import React from 'react';
import { SimulationStats, Direction } from '../types';
import { Wind, Target, TrendingUp, Zap, Activity } from 'lucide-react';

interface Props {
  stats: SimulationStats;
}

export const EmissionOverviewSection: React.FC<Props> = ({ stats }) => {
  const densityPercent = (stats.trafficDensity || 0.15) * 400;
  const densityLabel = densityPercent < 40 ? 'LOW' : densityPercent < 75 ? 'MODERATE' : 'HEAVY';
  const densityColor = densityPercent < 40 ? 'bg-blue-500/20 border-blue-500/30 text-blue-400' : 
                        densityPercent < 75 ? 'bg-yellow-500/20 border-yellow-500/30 text-yellow-400' : 
                        'bg-red-500/20 border-red-500/30 text-red-400';

  const peakCP = Math.max(
    ((stats.laneCumulativeCO2[Direction.NORTH] ?? 0) + (stats.laneCumulativeCO2[Direction.SOUTH] ?? 0)) / 100000,
    ((stats.laneCumulativeCO2[Direction.EAST] ?? 0) + (stats.laneCumulativeCO2[Direction.WEST] ?? 0)) / 100000
  );

  return (
    <section style={{ background: '#0f172a', padding: '20px', borderRadius: '12px', marginBottom: '16px' }}>
      {/* Section Header */}
      <div style={{
        fontSize: '11px',
        fontWeight: 700,
        letterSpacing: '2px',
        color: '#64748b',
        marginBottom: '12px',
        paddingBottom: '12px',
        borderBottom: '1px solid #1e293b'
      }}>
        EMISSION OVERVIEW
      </div>

      {/* 5 Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: '12px'
      }}>
        {/* Card 1: Total CO₂ */}
        <div style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '10px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '120px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: '#64748b', fontSize: '11px', fontWeight: 700, letterSpacing: '1px' }}>
            <Wind size={14} />
            TOTAL CO₂
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, color: '#e2e8f0' }}>
            {stats.totalCO2.toFixed(1)}g
          </div>
          <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px' }}>
            Cumulative
          </div>
        </div>

        {/* Card 2: Inflow Rate */}
        <div style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '10px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '120px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: '#64748b', fontSize: '11px', fontWeight: 700, letterSpacing: '1px' }}>
            <TrendingUp size={14} />
            INFLOW RATE
          </div>
          <div className={`px-3 py-1 rounded-full ${densityColor}`} style={{ fontSize: '14px', fontWeight: 700 }}>
            {densityLabel}
          </div>
          <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px' }}>
            Traffic Load
          </div>
        </div>

        {/* Card 3: RL Reward */}
        <div style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '10px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '120px',
          position: 'relative'
        }}>
          <div style={{ position: 'absolute', inset: 0, opacity: 0.1, background: stats.currentReward > -5 ? '#22c55e' : '#ef4444', borderRadius: '10px' }}></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: '#64748b', fontSize: '11px', fontWeight: 700, letterSpacing: '1px', position: 'relative', zIndex: 1 }}>
            <Target size={14} />
            RL REWARD
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, color: stats.currentReward > -5 ? '#22c55e' : '#ef4444', position: 'relative', zIndex: 1 }}>
            {stats.currentReward?.toFixed(1) || '0.0'}
          </div>
          <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px', position: 'relative', zIndex: 1 }}>
            Optimization
          </div>
        </div>

        {/* Card 4: Carbon Pressure */}
        <div style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '10px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '120px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: '#64748b', fontSize: '11px', fontWeight: 700, letterSpacing: '1px' }}>
            <Activity size={14} />
            CARBON PRESSURE
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, color: '#a78bfa' }}>
            {peakCP.toFixed(3)}
          </div>
          <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px' }}>
            Peak Lane
          </div>
        </div>

        {/* Card 5: CO₂ Saved */}
        <div style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: '10px',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '120px',
          position: 'relative'
        }}>
          <div style={{ position: 'absolute', inset: 0, opacity: 0.1, background: '#22c55e', borderRadius: '10px' }}></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: '#64748b', fontSize: '11px', fontWeight: 700, letterSpacing: '1px', position: 'relative', zIndex: 1 }}>
            <Zap size={14} />
            CO₂ SAVED
          </div>
          <div style={{ fontSize: '24px', fontWeight: 700, color: '#22c55e', position: 'relative', zIndex: 1 }}>
            {stats.totalSavedCO2.toFixed(1)}g
          </div>
          <div style={{ fontSize: '10px', color: '#64748b', marginTop: '4px', position: 'relative', zIndex: 1 }}>
            vs Fixed Timer
          </div>
        </div>
      </div>
    </section>
  );
};
