import React from 'react';
import { ControlMode } from '../types';
import { Play, Pause, RotateCcw, Cpu, BrainCircuit } from 'lucide-react';

interface Props {
  isRunning: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  mode: ControlMode;
  setMode: (mode: ControlMode) => void;
}

const ControlPanel: React.FC<Props> = ({ 
  isRunning, 
  onTogglePlay, 
  onReset, 
  mode, 
  setMode,
}) => {
  return (
    <div className="bg-gray-800 p-6 rounded-xl border border-gray-700 h-full flex flex-col shadow-xl">
      <div className="mb-8">
        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <Cpu className="text-purple-400" />
            <span>Controller</span>
        </h2>

        {/* Algorithm Selection */}
        <div className="mb-8">
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 block">Signal Algorithm</label>
            <div className="grid grid-cols-2 gap-3">
                <button 
                    onClick={() => setMode('FIXED')}
                    className={`py-3 px-4 rounded-lg text-sm font-semibold transition-all duration-200 border-2 flex flex-col items-center gap-1 ${
                        mode === 'FIXED' 
                        ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/20' 
                        : 'bg-gray-700/50 border-transparent text-gray-400 hover:bg-gray-700 hover:text-gray-200'
                    }`}
                >
                  <RotateCcw size={16} />
                  Fixed Timer
                </button>
                <button 
                    onClick={() => setMode('MARL')}
                    className={`py-3 px-4 rounded-lg text-sm font-semibold transition-all duration-200 border-2 flex flex-col items-center gap-1 ${
                        mode === 'MARL' 
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-500/20' 
                        : 'bg-gray-700/50 border-transparent text-gray-400 hover:bg-gray-700 hover:text-gray-200'
                    }`}
                >
                  <BrainCircuit size={16} />
                  MARL Agent
                </button>
            </div>
             <p className="mt-3 text-xs text-gray-500 leading-relaxed">
              {mode === 'FIXED' ? 'Standard 30s timer cycles. Ignores emission data.' : 'AI Agent observing queues & CO₂ levels to optimize switching.'}
            </p>
        </div>

        {/* Sim Controls */}
        <div className="mb-8">
           <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 block">Simulation</label>
           <div className="flex gap-3">
              <button 
                onClick={onTogglePlay}
                className={`flex-1 py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition-all ${
                  isRunning 
                  ? 'bg-amber-500/10 text-amber-500 border border-amber-500/50 hover:bg-amber-500/20' 
                  : 'bg-emerald-500 text-white hover:bg-emerald-600 shadow-lg shadow-emerald-500/20'
                }`}
              >
                {isRunning ? <><Pause size={18} /> Pause</> : <><Play size={18} /> Start</>}
              </button>
              
              <button 
                onClick={onReset}
                className="px-4 rounded-lg bg-gray-700 text-gray-300 hover:bg-gray-600 hover:text-white transition-colors border border-gray-600"
                title="Reset Simulation"
              >
                <RotateCcw size={18} />
              </button>
           </div>
        </div>
      </div>
    </div>
  );
};

export default ControlPanel;