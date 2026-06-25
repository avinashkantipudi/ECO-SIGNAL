import { Vehicle, Direction, LightState, IntersectionState, SimulationStats, ControlMode, TurnDirection, VehicleType } from '../types';
import { VEHICLE_SPECS, IMPACT_WEIGHTS, REWARD_WEIGHTS, EMISSION_RATES_REAL, BASE_GREEN_TIME, MIN_GREEN_TIME, YELLOW_TIME, MAX_GREEN_TIME, ESTIMATED_STOP_COST } from '../constants';

// --- Helper: Calculate Composite Impact Score ---
const calculateImpactScore = (type: VehicleType): number => {
  const specs = VEHICLE_SPECS[type];
  return (
    (specs.emission * IMPACT_WEIGHTS.EMISSION) +
    (specs.space * IMPACT_WEIGHTS.SPACE) +
    (specs.accelLoss * IMPACT_WEIGHTS.ACCEL)
  );
};

// --- Dynamic Traffic Logic ---
const getDynamicSpawnRate = (tick: number): number => {
  const base = 0.15;
  const variance = 0.12;
  const frequency = 0.01; 
  return base + (Math.sin(tick * frequency) * variance);
};

export const createVehicle = (id: number): Vehicle => {
  const dirs = [Direction.NORTH, Direction.SOUTH, Direction.EAST, Direction.WEST];
  
  // Weighted Random for Urban Indian/Mixed Context
  const rand = Math.random();
  let type: VehicleType = 'petrol';
  
  // Distribution:
  // 30% Bike, 15% Auto, 25% Petrol, 10% Diesel, 5% EV, 10% Bus, 5% Truck
  if (rand < 0.30) type = 'bike';
  else if (rand < 0.45) type = 'auto';
  else if (rand < 0.70) type = 'petrol';
  else if (rand < 0.80) type = 'diesel';
  else if (rand < 0.85) type = 'ev';
  else if (rand < 0.95) type = 'bus';
  else type = 'truck';

  const turnRand = Math.random();
  const turnDirection: TurnDirection = turnRand > 0.4 ? 'STRAIGHT' : turnRand > 0.2 ? 'LEFT' : 'RIGHT';
  
  // PUC validity: 8.2% have expired PUC (not valid)
  const pucRand = Math.random();
  const pucValid = pucRand >= 0.082;
  
  return {
    id: `v_${id}`,
    direction: dirs[Math.floor(Math.random() * dirs.length)],
    turnDirection,
    position: 0, 
    speed: 1, 
    stopped: false,
    waitTime: 0,
    co2Emitted: 0,
    type,
    impactScore: calculateImpactScore(type),
    pucValid
  };
};

const getNextDirection = (current: Direction): Direction => {
  switch (current) {
    case Direction.NORTH: return Direction.EAST;
    case Direction.EAST: return Direction.SOUTH;
    case Direction.SOUTH: return Direction.WEST;
    case Direction.WEST: return Direction.NORTH;
  }
};

export const updateTraffic = (
  vehicles: Vehicle[],
  intersection: IntersectionState,
  stats: SimulationStats,
  mode: ControlMode
): { newVehicles: Vehicle[], newStats: SimulationStats, newIntersection: IntersectionState } => {
  
  const currentSpawnRate = getDynamicSpawnRate(stats.currentStep);
  
  // Ensure stats objects exist
  const prevLaneCO2 = stats.laneCumulativeCO2 || {
      [Direction.NORTH]: 0, [Direction.SOUTH]: 0, [Direction.EAST]: 0, [Direction.WEST]: 0
  };
  const prevSavedCO2 = stats.laneSavedCO2 || {
      [Direction.NORTH]: 0, [Direction.SOUTH]: 0, [Direction.EAST]: 0, [Direction.WEST]: 0
  };

  let newStats = { 
      ...stats, 
      currentStep: stats.currentStep + 1,
      trafficDensity: currentSpawnRate,
      laneCumulativeCO2: { ...prevLaneCO2 },
      laneSavedCO2: { ...prevSavedCO2 }
  };

  let newIntersection: IntersectionState = {
    ...intersection,
    lights: { ...intersection.lights },
    // Persist state by default, logic below will update if needed
    greenWaveActive: intersection.greenWaveActive,
    greenWaveReason: intersection.greenWaveReason,
    lastExtensionTime: intersection.lastExtensionTime
  };

  const STOP_LINE = 36; 
  const VEHICLE_GAP = 8; 

  // --- 1. Vehicle Movement & Stats Update ---
  
  const lanes: Record<string, Vehicle[]> = {
    [Direction.NORTH]: [], [Direction.SOUTH]: [], [Direction.EAST]: [], [Direction.WEST]: []
  };

  let processedVehicles: Vehicle[] = [];
  let stepTotalCO2 = 0;
  let stepWaitTime = 0;
  let stepSavedCO2 = 0;

  // Temporary list to hold updated vehicles for decision logic
  const tempVehicles: Vehicle[] = [];
  // Track CO2 deltas for each direction
  const laneTickCO2: Record<Direction, number> = {
    [Direction.NORTH]: 0,
    [Direction.SOUTH]: 0,
    [Direction.EAST]: 0,
    [Direction.WEST]: 0
  };

  vehicles.forEach(v => lanes[v.direction].push(v));

  Object.values(Direction).forEach(dir => {
      const direction = dir as Direction;
      const laneVehicles = lanes[direction].sort((a, b) => b.position - a.position);
      const light = newIntersection.lights[direction];
      let nextSafePosition = 1000;

      laneVehicles.forEach(v => {
          let desiredSpeed = v.speed;
          
          let potentialPos = v.position + desiredSpeed;
          let isStopped = false;

          // Red Light Logic
          if (v.position <= STOP_LINE) {
              if (potentialPos >= STOP_LINE) {
                  if (light !== LightState.GREEN) {
                      potentialPos = STOP_LINE;
                      isStopped = true;
                  } else {
                     // Check for Green Wave Savings
                     // If the vehicle crosses the stop line AND Green Wave is active
                     // We count this as a "Save" because the AI specifically kept the light green.
                     if (intersection.greenWaveActive && v.position <= STOP_LINE && potentialPos > STOP_LINE) {
                         const savedAmount = ESTIMATED_STOP_COST[v.type];
                         newStats.laneSavedCO2[direction] += savedAmount;
                         stepSavedCO2 += savedAmount;
                     }
                  }
              }
          }

          // Gap Logic
          const limitFromAhead = nextSafePosition - VEHICLE_GAP;
          if (potentialPos >= limitFromAhead) {
              potentialPos = limitFromAhead;
              if (potentialPos <= v.position + 0.01) {
                   potentialPos = v.position; 
                   isStopped = true;
              }
          }

          // State Updates
          let newWaitTime = v.waitTime;
          if (isStopped) {
              newWaitTime += 1;
              stepWaitTime += 1;
          }

          // CO2 Calculation using specific rates
          const specs = VEHICLE_SPECS[v.type];
          let co2Tick = isStopped 
             ? (specs.emission * EMISSION_RATES_REAL.idle)
             : (specs.emission * EMISSION_RATES_REAL.moving);
          
          // Apply PUC penalty: expired PUC vehicles emit 30% more
          if (!v.pucValid) {
            co2Tick *= 1.30;
          }
          
          stepTotalCO2 += co2Tick;
          laneTickCO2[direction] += co2Tick;

          nextSafePosition = potentialPos;

          const updatedVehicle = {
              ...v,
              position: potentialPos,
              stopped: isStopped,
              waitTime: newWaitTime,
              co2Emitted: v.co2Emitted + co2Tick
          };

          if (potentialPos < 100) {
              processedVehicles.push(updatedVehicle);
              tempVehicles.push(updatedVehicle);
          } else {
             newStats.throughput++;
          }
      });

      // Update Per Lane Stats
      newStats.laneCumulativeCO2[direction] += laneTickCO2[direction];
  });

  // --- 2. MARL Logic (The "Brain") ---

  newIntersection.timer--;
  const currentDir = newIntersection.activeDirection;
  const currentLightState = newIntersection.lights[currentDir];
  let didPhaseSwitch = false;

  const calculateLaneScore = (dir: Direction, isGreen: boolean): number => {
      const laneVs = tempVehicles.filter(v => v.direction === dir);
      
      if (isGreen) {
          const approaching = laneVs.filter(v => v.position < STOP_LINE && !v.stopped);
          const momentum = approaching.reduce((sum, v) => sum + (v.impactScore * 10), 0);
          return momentum;
      } else {
          const stoppedVs = laneVs.filter(v => v.stopped);
          const queueLength = stoppedVs.length;
          
          let rawScore = stoppedVs.reduce((sum, v) => {
              return sum + (v.impactScore * v.waitTime); 
          }, 0);

          return rawScore * (1 + 0.1 * queueLength);
      }
  };

  const scores: Record<Direction, number> = {
      [Direction.NORTH]: 0, [Direction.SOUTH]: 0, [Direction.EAST]: 0, [Direction.WEST]: 0
  };

  if (mode === 'MARL' && currentLightState === LightState.GREEN) {
      
      Object.values(Direction).forEach(dir => {
          scores[dir as Direction] = calculateLaneScore(dir as Direction, dir === currentDir);
      });
      newIntersection.laneScores = scores; 

      const currentLaneScore = scores[currentDir];
      const otherLanes = (Object.values(Direction) as Direction[]).filter(d => d !== currentDir);
      const maxPressure = Math.max(...otherLanes.map(d => scores[d]));
      
      // We process extensions if the timer is not in the very early "protected" start phase
      // BASE (100) - MIN (30) = 70. So if Timer < 70, we can start thinking about extensions/cutoffs.
      const isProtectedTime = newIntersection.timer > (BASE_GREEN_TIME - MIN_GREEN_TIME);
      
      if (!isProtectedTime) {
          
          const approachingVehicles = tempVehicles.filter(v => 
              v.direction === currentDir && !v.stopped && v.position < STOP_LINE
          );

          let extensionGranted = false;
          let reason: IntersectionState['greenWaveReason'] = null;
          let addedTime = 0;

          // RULE 1: Heavy Vehicle Priority (Transit Signal Priority)
          // Removed distance check: If a heavy vehicle is in the lane approaching the light, WE PRIORITIZE IT.
          const heavyApproaching = approachingVehicles.find(v => 
             (v.type === 'bus' || v.type === 'truck')
          );
          
          if (heavyApproaching) {
               extensionGranted = true;
               reason = 'HEAVY_VEHICLE';
               addedTime = 30; // EXACTLY 3.0s as requested
          }

          // RULE 2: Platoon Flow (Secondary Priority)
          if (!extensionGranted) {
              const closePack = approachingVehicles.filter(v => v.position > 15 && v.position < STOP_LINE);
              if (closePack.length >= 3) {
                  extensionGranted = true;
                  reason = 'PLATOON_FLOW';
                  addedTime = 20; // 2.0s for flow
              }
          }

          // RULE 3: Dilemma Zone Safety
          if (!extensionGranted && newIntersection.timer < 10) { 
               const dilemmaVehicle = approachingVehicles.find(v => v.position > 30);
               if (dilemmaVehicle) {
                   extensionGranted = true;
                   reason = 'SAFETY_CLEARANCE';
                   addedTime = 10; // 1.0s for safety
               }
          }

          if (extensionGranted) {
               // If priority exists, we ensure the timer is sufficient
               // If we are Priority 1 (Heavy), we ignore pressure from other lanes completely
               const isPriority = reason === 'HEAVY_VEHICLE';
               
               // Check if opposing lanes have critically higher pressure
               const nsPressure = scores[Direction.NORTH] + scores[Direction.SOUTH];
               const ewPressure = scores[Direction.EAST] + scores[Direction.WEST];
               
               // Cancel extension if opposing direction is critically overloaded
               if (!isPriority && nsPressure > ewPressure * 2.0 && currentDir !== Direction.NORTH && currentDir !== Direction.SOUTH) {
                 // EW has extension but NS pressure is critically higher — cancel
                 extensionGranted = false;
               } else if (!isPriority && ewPressure > nsPressure * 2.0 && (currentDir === Direction.NORTH || currentDir === Direction.SOUTH)) {
                 // NS has extension but EW pressure is critically higher — cancel
                 extensionGranted = false;
               }
               
               // We check if we actually *need* to add time. 
               // If the timer is already high (e.g. 90), we don't need to add more.
               // But we DO mark greenWaveActive so we don't get cut off.
               
               if (extensionGranted && newIntersection.timer < 75) { // Threshold raised to ensure smooth flow
                   if (isPriority || maxPressure < 3500) {
                        newIntersection.timer = Math.min(newIntersection.timer + addedTime, MAX_GREEN_TIME);
                   }
               }
               
               // Always set active flag if extension conditions are met (even if timer wasn't bumped this specific tick)
               if (extensionGranted) {
                 newIntersection.greenWaveActive = true;
                 newIntersection.greenWaveReason = reason;
                 newIntersection.lastExtensionTime = addedTime / 10; // Convert to seconds (e.g., 3.0s)
               }

          } else {
              // No extension conditions met.
              // Clear the active flag so we can potentially cut off if empty.
              newIntersection.greenWaveActive = false;
              newIntersection.greenWaveReason = null;
              newIntersection.lastExtensionTime = 0;

              // RULE 4: Early Cutoff
              // If no one is approaching OR pressure elsewhere is overwhelming, cut the green light.
              // We only do this if we are not "Active" (which we just cleared above).
              if (approachingVehicles.length === 0 || maxPressure > currentLaneScore * 3.0) { 
                  newIntersection.timer = 0;
              }
          }
      }
  }

  // --- 3. Phase Transition ---
  if (newIntersection.timer <= 0) {
      if (currentLightState === LightState.GREEN) {
          newIntersection.lights[currentDir] = LightState.YELLOW;
          newIntersection.timer = YELLOW_TIME;
          // Clear Extension State on Phase Switch
          newIntersection.greenWaveActive = false;
          newIntersection.greenWaveReason = null;
          newIntersection.lastExtensionTime = 0;
      } else if (currentLightState === LightState.YELLOW) {
          newIntersection.lights[currentDir] = LightState.RED;
          const nextDir = getNextDirection(currentDir);
          newIntersection.activeDirection = nextDir;
          newIntersection.lights[nextDir] = LightState.GREEN;
          newIntersection.timer = BASE_GREEN_TIME;
          newIntersection.greenWaveActive = false;
          newIntersection.greenWaveReason = null;
          newIntersection.lastExtensionTime = 0;
          newStats.phaseSwitches++; 
          didPhaseSwitch = true;
      }
  }

  // --- 4. Reward Calculation ---
  newStats.totalCO2 += stepTotalCO2;
  newStats.totalSavedCO2 += stepSavedCO2;
  newStats.stoppedVehicles = processedVehicles.filter(v => v.stopped).length;
  newStats.emissionDensity = stepTotalCO2;
  
  // Count vehicles with expired PUC certificates
  newStats.pucExpiredCount = processedVehicles.filter(v => !v.pucValid).length;

  const stepReward = -1 * (
      (stepTotalCO2 * REWARD_WEIGHTS.ALPHA_CO2) + 
      (newStats.stoppedVehicles * REWARD_WEIGHTS.BETA_STOPS) + 
      (stepWaitTime * REWARD_WEIGHTS.GAMMA_WAIT) +
      ((didPhaseSwitch ? 1 : 0) * REWARD_WEIGHTS.DELTA_SWITCH * 100) 
  );
  
  newStats.currentReward = stepReward;

  return { newVehicles: processedVehicles, newStats, newIntersection };
};