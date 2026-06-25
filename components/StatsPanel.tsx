import React from 'react';
import { SimulationStats, Direction, IntersectionState } from '../types';
import { Wind, Target, TrendingUp, Zap, ArrowDown, ArrowUp, Activity } from 'lucide-react';

interface Props {
  data: any[]; // Kept for compatibility with App.tsx, though unused in this new view
  currentStats: SimulationStats;
  intersectionState: IntersectionState;
}

const StatsPanel: React.FC<Props> = ({ currentStats, intersectionState }) => {
  // Density Calculation for UI
  const densityPercent = (currentStats.trafficDensity || 0.15) * 400; // rough scale
  const densityLabel = densityPercent < 40 ? 'LOW' : densityPercent < 75 ? 'MODERATE' : 'HEAVY';
  const densityColor = densityPercent < 40 ? 'text-blue-400' : densityPercent < 75 ? 'text-yellow-400' : 'text-red-400';

  const directions = [Direction.NORTH, Direction.SOUTH, Direction.EAST, Direction.WEST];
  const maxCO2 = Math.max(...(Object.values(currentStats.laneCumulativeCO2) as number[]), 10);

  const colorMap = {
    [Direction.NORTH]: { border: 'border-blue-500/30', bg: 'bg-blue-500/10', text: 'text-blue-400', bar: 'bg-blue-500' },
    [Direction.SOUTH]: { border: 'border-purple-500/30', bg: 'bg-purple-500/10', text: 'text-purple-400', bar: 'bg-purple-500' },
    [Direction.EAST]: { border: 'border-amber-500/30', bg: 'bg-amber-500/10', text: 'text-amber-400', bar: 'bg-amber-500' },
    [Direction.WEST]: { border: 'border-pink-500/30', bg: 'bg-pink-500/10', text: 'text-pink-400', bar: 'bg-pink-500' },
  };

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Metrics Cards */}
      <div className="grid grid-cols-5 gap-4 mb-2">
        <div className="bg-gray-800 p-3 rounded-lg border border-gray-700 flex flex-col items-center justify-center">
            <div className="flex items-center gap-2 text-emerald-400 mb-1">
                <Wind size={18} />
                <span className="font-semibold text-xs uppercase tracking-wider">Total CO₂</span>
            </div>
            <span className="text-xl font-bold text-white">{currentStats.totalCO2.toFixed(1)}g</span>
            <span className="text-[10px] text-gray-500">Cumulative Emission</span>
        </div>
        
        <div className="bg-gray-800 p-3 rounded-lg border border-gray-700 flex flex-col items-center justify-center">
            <div className="flex items-center gap-2 text-indigo-400 mb-1">
                <TrendingUp size={18} />
                <span className="font-semibold text-xs uppercase tracking-wider">Inflow Rate</span>
            </div>
            <span className={`text-xl font-bold ${densityColor}`}>{densityLabel}</span>
            <span className="text-[10px] text-gray-500">Dynamic Traffic Load</span>
        </div>

        <div className="bg-gray-800 p-3 rounded-lg border border-gray-700 flex flex-col items-center justify-center relative overflow-hidden">
             {/* Background glow for reward */}
             <div className={`absolute inset-0 opacity-10 ${currentStats.currentReward > -5 ? 'bg-emerald-500' : 'bg-red-500'}`}></div>
            <div className="flex items-center gap-2 text-purple-400 mb-1 relative z-10">
                <Target size={18} />
                <span className="font-semibold text-xs uppercase tracking-wider">RL Reward</span>
            </div>
            <span className={`text-xl font-bold relative z-10 ${currentStats.currentReward > -5 ? 'text-emerald-300' : 'text-red-300'}`}>
                {currentStats.currentReward?.toFixed(1) || '0.0'}
            </span>
            <span className="text-[10px] text-gray-500 relative z-10">Optimization Score</span>
        </div>

        <div style={{
          background: 'rgba(167, 139, 250, 0.1)',
          border: '1px solid rgba(167, 139, 250, 0.3)',
          borderRadius: 12, padding: '16px 20px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ color: '#a78bfa', fontSize: 12 }}>⚡</span>
            <span style={{ color: '#a78bfa', fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>
              CARBON PRESSURE
            </span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 700, color: '#a78bfa' }}>
            {Math.max(
              ((currentStats.laneCumulativeCO2[Direction.NORTH] ?? 0) + (currentStats.laneCumulativeCO2[Direction.SOUTH] ?? 0)) / 100000,
              ((currentStats.laneCumulativeCO2[Direction.EAST] ?? 0) + (currentStats.laneCumulativeCO2[Direction.WEST] ?? 0)) / 100000
            ).toFixed(3)}
          </div>
          <div style={{ color: '#475569', fontSize: 11, marginTop: 4 }}>
            Peak Lane Score
          </div>
        </div>

        <div className="bg-gray-800 p-3 rounded-lg border border-gray-700 flex flex-col items-center justify-center relative overflow-hidden">
             {/* Background glow for savings */}
             <div className="absolute inset-0 opacity-10 bg-emerald-500"></div>
            <div className="flex items-center gap-2 text-emerald-300 mb-1 relative z-10">
                <Zap size={18} fill="currentColor" />
                <span className="font-semibold text-xs uppercase tracking-wider">CO₂ Saved</span>
            </div>
            <span className="text-xl font-bold relative z-10 text-emerald-300">
                {currentStats.totalSavedCO2.toFixed(1)}g
            </span>
            <span className="text-[10px] text-emerald-500/70 relative z-10">vs. Fixed Timer</span>
        </div>
      </div>

      {/* Detailed Lane Records List */}
      <div className="flex-1 bg-gray-800 rounded-xl border border-gray-700 shadow-xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-gray-700 bg-gray-800/50 flex justify-between items-center">
              <h3 className="text-gray-300 font-bold flex items-center gap-2 text-sm uppercase tracking-wider">
                  <Activity size={16} className="text-emerald-400"/>
                  Live Lane Records
              </h3>
              <span className="text-[10px] text-gray-500 font-mono">LIVE FEED</span>
          </div>
          
          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto">
              {directions.map(dir => {
                  const consumed = currentStats.laneCumulativeCO2[dir];
                  const saved = currentStats.laneSavedCO2[dir];
                  const consumedPercent = (consumed / maxCO2) * 100;
                  const styles = colorMap[dir];

                  return (
                      <div key={dir} className={`bg-gray-900/40 rounded-lg border ${styles.border} p-4 flex flex-col justify-between transition-all hover:bg-gray-900/60`}>
                          
                          {/* Card Header */}
                          <div className="flex items-center justify-between mb-5">
                              <div className="flex items-center gap-3">
                                  <div className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold border ${styles.border} ${styles.bg} ${styles.text}`}>
                                      {dir[0]}
                                  </div>
                                  <div>
                                      <span className="block font-bold text-gray-200 text-sm">{dir} LANE</span>
                                      <span className="block text-[10px] text-gray-600 font-mono">ID: {dir.substring(0,3)}-{Math.floor(Math.random()*1000)}</span>
                                  </div>
                              </div>
                              {saved > 0 && (
                                  <div className="flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded text-[10px] text-emerald-400 font-bold">
                                      <Zap size={10} fill="currentColor"/>
                                      ACTIVE
                                  </div>
                              )}
                          </div>

                          {/* Stats Grid */}
                          <div className="grid grid-cols-2 gap-4 mb-5">
                              {/* Consumption */}
                              <div className="bg-gray-950/50 rounded p-2 border border-gray-800">
                                  <div className="flex items-center gap-1 text-[10px] text-gray-500 uppercase mb-1 font-bold">
                                      <ArrowUp size={10} />
                                      Emission
                                  </div>
                                  <div className="text-xl font-mono text-white tracking-tight">
                                      {consumed.toFixed(0)}<span className="text-xs text-gray-600 ml-0.5">g</span>
                                  </div>
                              </div>
                              
                              {/* Savings */}
                              <div className="bg-gray-950/50 rounded p-2 border border-gray-800">
                                  <div className="flex items-center gap-1 text-[10px] text-emerald-500 uppercase mb-1 font-bold">
                                      <ArrowDown size={10} />
                                      Prevented
                                  </div>
                                  <div className="text-xl font-mono text-emerald-400 tracking-tight">
                                      {saved.toFixed(0)}<span className="text-xs text-emerald-700 ml-0.5">g</span>
                                  </div>
                              </div>
                          </div>

                          {/* Visual Bar for Consumption relative to others */}
                          <div>
                              <div className="flex justify-between text-[9px] text-gray-500 mb-1">
                                  <span>Relative Load</span>
                                  <span>{consumedPercent.toFixed(0)}%</span>
                              </div>
                              <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden">
                                  <div 
                                      className={`h-full ${styles.bar} transition-all duration-500`} 
                                      style={{ width: `${Math.max(consumedPercent, 2)}%` }} 
                                  />
                              </div>
                          </div>

                      </div>
                  )
              })}
          </div>
      </div>
    </div>
  );
};

export default StatsPanel;