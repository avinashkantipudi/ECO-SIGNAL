import React from 'react';
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Area
} from 'recharts';

interface Props {
  waveformHistory: Array<{ time: number; ns: number; ew: number; fixed: number }>;
}

export const WaveformSection: React.FC<Props> = ({ waveformHistory }) => {
  const liveData = waveformHistory.slice(-60);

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
        LIVE EMISSION WAVEFORM
      </div>
      <div style={{
        fontSize: '12px',
        color: '#475569',
        marginBottom: '12px'
      }}>
        Last 60 simulation steps — EcoSignal-CP vs Fixed Timer Reference
      </div>

      {/* Chart */}
      {liveData.length > 2 && (
        <div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={liveData}>
              <XAxis
                dataKey="time"
                label={{ value: 'Simulation Steps', position: 'insideBottom', offset: -5, fill: '#64748b', fontSize: 10 }}
                tick={{ fill: '#64748b', fontSize: 9 }}
              />
              <YAxis
                label={{ value: 'CO₂ (mg/s)', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 10 }}
                tick={{ fill: '#64748b', fontSize: 9 }}
              />
              <Tooltip
                contentStyle={{
                  background: '#0f172a', border: '1px solid #1e293b',
                  borderRadius: 8, fontSize: 10
                }}
                formatter={(val: number, name: string) => {
                  const label = name === 'fixed' ? 'Fixed Timer ref' : name === 'ns' ? 'NS CO₂' : 'EW CO₂';
                  return [`${val.toFixed(0)} mg/s`, label];
                }}
              />
              {/* fill areas */}
              <Area
                type="monotone" dataKey="ns" stroke="none" fill="#818cf8" fillOpacity={0.1}
              />
              <Area
                type="monotone" dataKey="ew" stroke="none" fill="#38bdf8" fillOpacity={0.1}
              />
              <Line
                type="monotone" dataKey="ns"
                stroke="#818cf8" strokeWidth={2}
                dot={false} name="NS CO₂"
              />
              <Line
                type="monotone" dataKey="ew"
                stroke="#38bdf8" strokeWidth={2}
                dot={false} name="EW CO₂"
              />
              <Line
                type="monotone" dataKey="fixed"
                stroke="#ef4444" strokeWidth={1}
                strokeDasharray="4 4" dot={false} name="Fixed Timer ref"
              />
            </LineChart>
          </ResponsiveContainer>

          {/* Legend */}
          <div style={{ display: 'flex', gap: '16px', marginTop: '12px', justifyContent: 'center' }}>
            {[
              { color: '#818cf8', label: 'NS CO₂' },
              { color: '#38bdf8', label: 'EW CO₂' },
              { color: '#ef4444', label: 'Fixed Timer ref', dashed: true },
            ].map(({ color, label, dashed }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {dashed ? (
                  <div style={{
                    width: 20, height: 2,
                    borderTop: `2px dashed ${color}`
                  }} />
                ) : (
                  <div style={{
                    width: 20, height: 2, background: color
                  }} />
                )}
                <span style={{ color: '#475569', fontSize: '9px' }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
