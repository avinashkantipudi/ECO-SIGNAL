import React from 'react';
import SimulationCanvas from './SimulationCanvas';
import ControlPanel from './ControlPanel';
import { Vehicle, IntersectionState, ControlMode } from '../types';

interface Props {
  vehicles: Vehicle[];
  intersection: IntersectionState;
  isRunning: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  mode: ControlMode;
  setMode: (mode: ControlMode) => void;
}

export const SimulationSection: React.FC<Props> = ({
  vehicles,
  intersection,
  isRunning,
  onTogglePlay,
  onReset,
  mode,
  setMode
}) => {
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
        SIMULATION
      </div>

      {/* 2-column layout: 65% canvas, 35% control */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 0.54fr',
        gap: '16px',
        alignItems: 'stretch'
      }}>
        {/* Left: Canvas */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          background: 'rgba(15, 23, 42, 0.5)',
          padding: '16px',
          borderRadius: '10px',
          border: '1px solid #334155'
        }}>
          <SimulationCanvas vehicles={vehicles} intersection={intersection} />
        </div>

        {/* Right: Control Panel */}
        <ControlPanel
          isRunning={isRunning}
          onTogglePlay={onTogglePlay}
          onReset={onReset}
          mode={mode}
          setMode={setMode}
        />
      </div>
    </section>
  );
};
