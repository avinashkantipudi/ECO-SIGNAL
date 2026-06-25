export enum LightState {
  RED = 'RED',
  GREEN = 'GREEN',
  YELLOW = 'YELLOW'
}

export enum Direction {
  NORTH = 'NORTH',
  SOUTH = 'SOUTH',
  EAST = 'EAST',
  WEST = 'WEST'
}

export type TurnDirection = 'STRAIGHT' | 'LEFT' | 'RIGHT';

export type VehicleType = 'bike' | 'auto' | 'petrol' | 'diesel' | 'ev' | 'bus' | 'truck';

export interface Vehicle {
  id: string;
  direction: Direction;
  turnDirection: TurnDirection;
  position: number; // 0 to 100 (percentage of road)
  speed: number;
  stopped: boolean;
  waitTime: number; // Track how long it has been stopped
  co2Emitted: number; // Total accumulated
  type: VehicleType;
  impactScore: number; // Calculated based on size/emission
  pucValid: boolean; // PUC (Pollution Under Control) certificate validity
}

export interface IntersectionState {
  lights: Record<Direction, LightState>;
  activeDirection: Direction;
  timer: number;
  greenWaveActive: boolean;
  greenWaveReason?: 'HEAVY_VEHICLE' | 'PLATOON_FLOW' | 'SAFETY_CLEARANCE' | null;
  lastExtensionTime?: number; // Stores the seconds added by the last extension event
  laneScores: Record<Direction, number>; // For debugging/visualizing pressure
  sensors: Record<Direction, boolean>; // Heavy vehicle sensor detection per lane
}

export interface SimulationStats {
  totalCO2: number;
  laneCumulativeCO2: Record<Direction, number>; // Track CO2 per lane
  laneSavedCO2: Record<Direction, number>; // Track CO2 saved by extensions per lane
  totalSavedCO2: number; // Total CO2 saved
  throughput: number;
  avgWaitTime: number;
  stoppedVehicles: number;
  currentStep: number;
  highEmissionStops: number; 
  currentReward: number; 
  emissionDensity: number; 
  trafficDensity: number; 
  phaseSwitches: number;
  pucExpiredCount: number; // Number of vehicles with expired PUC certificates
}

export type ControlMode = 'FIXED' | 'MARL';

// ── Carbon Pressure Types ─────────────────────────────
export interface CarbonPressureData {
  lane: 'NS' | 'EW';
  rho: number;            // CO2 density mg/s
  rhoPrime: number;       // rate of change dCO2/dt
  stopFrequency: number;  // stops per window
  accelBurstRisk: number; // 0.0 to 1.0
  cpScore: number;        // final CP score
  trend: 'rising' | 'falling' | 'stable';
  dominantVehicleType: VehicleType | null;
}

export interface DecisionLog {
  timestamp: number;
  action: string;
  reason: string;
  cpNS: number;
  cpEW: number;
  pucExpiredDetected: boolean;
  winningLane: 'NS' | 'EW' | null;
}

export interface CarbonPressureState {
  cpNS: CarbonPressureData;
  cpEW: CarbonPressureData;
  lastDecision: DecisionLog | null;
  pucExpiredTotal: number;
  decisionHistory: DecisionLog[];
}