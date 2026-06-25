export const SIMULATION_TICK_MS = 100; // Update every 100ms
export const CAR_SPAWN_RATE = 0.22; // Increased to 22% per tick (Very high traffic density)

// Traffic Light Timings (in ticks, 1 tick = 100ms)
export const BASE_GREEN_TIME = 100; // 10 seconds Standard Cycle
export const MIN_GREEN_TIME = 30;   // 3 seconds Guaranteed Minimum
export const MAX_GREEN_TIME = 180;  // 18 seconds Max Green Time
export const YELLOW_TIME = 20;      // 2 seconds Yellow
export const EXTENSION_TIME = 30;  // 3 seconds extension (Updated to match requirement)
export const EXTENSION_CHECK_THRESHOLD = 30; // Start checking for extension when 3.0s remains (Earlier detection)

// MARL Weights (Action Selection)
export const WEIGHT_QUEUE = 1;
export const WEIGHT_HEAVY_STOPPED = 10; // High penalty for stopped bus
export const WEIGHT_HEAVY_APPROACHING = 15; // High reward for keeping it moving (Green Wave)

// Reward Function Coefficients (Evaluation)
// R = - (Total_CO2 * α + Stops * β + Waiting_time * γ)
export const REWARD_WEIGHTS = {
  ALPHA_CO2: 1.0,
  BETA_STOPS: 2.0,
  GAMMA_WAIT: 0.5,
  DELTA_SWITCH: 5.0
};

// --- Vehicle & Physics Constants ---

export const IMPACT_WEIGHTS = {
  EMISSION: 2.0,
  SPACE: 1.0,
  ACCEL: 1.5
};

export const EMISSION_RATES_REAL = {
  idle: 0.1,   // Multiplier for emission when stopped
  moving: 0.05 // Multiplier for emission when moving
};

export const VEHICLE_SPECS: Record<string, { emission: number; space: number; accelLoss: number }> = {
  bike:   { emission: 0.2, space: 0.4, accelLoss: 0.1 },
  auto:   { emission: 0.6, space: 0.7, accelLoss: 0.3 },
  petrol: { emission: 1.0, space: 1.0, accelLoss: 0.5 },
  diesel: { emission: 1.5, space: 1.0, accelLoss: 0.7 },
  ev:     { emission: 0.0, space: 1.0, accelLoss: 0.4 },
  bus:    { emission: 5.0, space: 2.5, accelLoss: 2.0 },
  truck:  { emission: 8.0, space: 3.0, accelLoss: 2.5 }
};

// Estimated grams of CO2 prevented by avoiding a stop (Idle wait + Heavy Acceleration)
export const ESTIMATED_STOP_COST: Record<string, number> = {
  bike: 0.5,
  auto: 1.2,
  petrol: 3.5,
  diesel: 5.0,
  ev: 0.0,
  bus: 18.0,   // Avoiding a bus stop saves a massive amount of CO2 (Accel spike)
  truck: 28.0  // Trucks have huge acceleration penalties
};

export const EMISSION_RATES = {
  IDLE: 0.1, // CO2 per tick when stopped (car)
  MOVING: 0.05, // CO2 per tick when moving (car)
  ACCELERATING: 0.2, // CO2 per tick when starting
  HEAVY_IDLE: 0.5, // Bus/Truck idle (5x car)
  HEAVY_MOVING: 0.15, // Bus/Truck moving
  HEAVY_ACCEL: 0.8 // Bus/Truck accel (Huge spike)
};

export const INTERSECTION_SIZE = 500;
export const LANE_WIDTH = 50;