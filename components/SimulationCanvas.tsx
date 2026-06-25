import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, RoundedBox, ContactShadows } from '@react-three/drei';
import { Zap } from 'lucide-react';
import { Vehicle, IntersectionState, LightState, Direction } from '../types';

interface Props {
  vehicles: Vehicle[];
  intersection: IntersectionState;
}

// --- Constants & Math Config ---
const CANVAS_SIZE = 400; // Original 2D size
const CENTER = 200;
const SCALE_FACTOR = 0.1; // Scale down to 3D world units (400px -> 40 units)

// Helper to convert 2D coordinates (0-400) to 3D world coordinates (-20 to 20)
const to3D = (x: number, y: number) => {
  return [
    (x - CENTER) * SCALE_FACTOR,
    0.5, // Standard lift for vehicle centers
    (y - CENTER) * SCALE_FACTOR
  ] as [number, number, number];
};

// --- Curve Math Helpers ---
interface Point { x: number; y: number }

const lerp = (p1: Point, p2: Point, t: number): Point => ({
    x: p1.x + (p2.x - p1.x) * t,
    y: p1.y + (p2.y - p1.y) * t,
});

const getQuadraticBezierPoint = (p0: Point, p1: Point, p2: Point, t: number): Point => {
    const l1 = lerp(p0, p1, t);
    const l2 = lerp(p1, p2, t);
    return lerp(l1, l2, t);
};

const getVehicleTransform = (v: Vehicle) => {
    const SIZE = 400;
    const CENTER = 200;
    const OFFSET = 20; 
    const ROAD_W = 70; 
    const STOP_POS = 36; 

    let p0: Point = { x: 0, y: 0 };
    
    // Calculate t based on phase (Approach vs Intersection)
    const t_approach = Math.min(v.position, STOP_POS) / STOP_POS; 
    
    switch (v.direction) {
        case Direction.NORTH: p0 = { x: CENTER - OFFSET, y: -20 }; break;
        case Direction.SOUTH: p0 = { x: CENTER + OFFSET, y: SIZE + 20 }; break;
        case Direction.WEST:  p0 = { x: -20, y: CENTER + OFFSET }; break;
        case Direction.EAST:  p0 = { x: SIZE + 20, y: CENTER - OFFSET }; break;
    }

    const stopPoints = {
        [Direction.NORTH]: { x: CENTER - OFFSET, y: CENTER - ROAD_W/1.5 },
        [Direction.SOUTH]: { x: CENTER + OFFSET, y: CENTER + ROAD_W/1.5 },
        [Direction.WEST]:  { x: CENTER - ROAD_W/1.5, y: CENTER + OFFSET },
        [Direction.EAST]:  { x: CENTER + ROAD_W/1.5, y: CENTER - OFFSET }
    };

    const p_stop = stopPoints[v.direction];

    if (v.position <= STOP_POS) {
        const current = lerp(p0, p_stop, t_approach);
        const next = lerp(p0, p_stop, t_approach + 0.01);
        
        // Fix: Calculate rotation using atan2(dx, dy) to align +Z forward model with movement vector
        const dx = next.x - current.x;
        const dy = next.y - current.y;
        const rot = Math.atan2(dx, dy);

        return { pos: to3D(current.x, current.y), rot }; 
    }

    const t_curve = (v.position - STOP_POS) / (100 - STOP_POS);
    let p2: Point = { x: 0, y: 0 };
    let control: Point = { x: CENTER, y: CENTER };

    // Bezier Logic setup
    if (v.direction === Direction.NORTH) {
        if (v.turnDirection === 'STRAIGHT') { p2 = { x: CENTER - OFFSET, y: SIZE + 20 }; control = {x: CENTER - OFFSET, y: CENTER}; }
        if (v.turnDirection === 'LEFT')     { p2 = { x: SIZE + 20, y: CENTER + OFFSET }; control = {x: CENTER - OFFSET, y: CENTER + OFFSET}; }
        if (v.turnDirection === 'RIGHT')    { p2 = { x: -20, y: CENTER - OFFSET };       control = {x: CENTER - OFFSET, y: CENTER - OFFSET}; }
    }
    else if (v.direction === Direction.SOUTH) {
        if (v.turnDirection === 'STRAIGHT') { p2 = { x: CENTER + OFFSET, y: -20 };       control = {x: CENTER + OFFSET, y: CENTER}; }
        if (v.turnDirection === 'LEFT')     { p2 = { x: -20, y: CENTER - OFFSET };       control = {x: CENTER + OFFSET, y: CENTER - OFFSET}; }
        if (v.turnDirection === 'RIGHT')    { p2 = { x: SIZE + 20, y: CENTER + OFFSET }; control = {x: CENTER + OFFSET, y: CENTER + OFFSET}; }
    }
    else if (v.direction === Direction.WEST) {
        if (v.turnDirection === 'STRAIGHT') { p2 = { x: SIZE + 20, y: CENTER + OFFSET }; control = {x: CENTER, y: CENTER + OFFSET}; }
        if (v.turnDirection === 'LEFT')     { p2 = { x: CENTER + OFFSET, y: -20 };       control = {x: CENTER + OFFSET, y: CENTER + OFFSET}; }
        if (v.turnDirection === 'RIGHT')    { p2 = { x: CENTER - OFFSET, y: SIZE + 20 }; control = {x: CENTER - OFFSET, y: CENTER + OFFSET}; }
    }
    else if (v.direction === Direction.EAST) {
        if (v.turnDirection === 'STRAIGHT') { p2 = { x: -20, y: CENTER - OFFSET };       control = {x: CENTER, y: CENTER - OFFSET}; }
        if (v.turnDirection === 'LEFT')     { p2 = { x: CENTER - OFFSET, y: SIZE + 20 }; control = {x: CENTER - OFFSET, y: CENTER - OFFSET}; }
        if (v.turnDirection === 'RIGHT')    { p2 = { x: CENTER + OFFSET, y: -20 };       control = {x: CENTER + OFFSET, y: CENTER - OFFSET}; }
    }

    const pos = getQuadraticBezierPoint(p_stop, control, p2, t_curve);
    // Look ahead slightly to determine tangent/rotation
    const nextPos = getQuadraticBezierPoint(p_stop, control, p2, t_curve + 0.01);
    
    const dx = nextPos.x - pos.x;
    const dy = nextPos.y - pos.y;
    const rot = Math.atan2(dx, dy);

    return { pos: to3D(pos.x, pos.y), rot };
};


// --- 3D Components ---

const Wheel = ({ position }: { position: [number, number, number] }) => (
  <group position={position}>
    <mesh rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.3, 0.3, 0.2, 16]} />
      <meshStandardMaterial color="#1f2937" roughness={0.8} />
    </mesh>
    <mesh rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.15, 0.15, 0.21, 16]} />
      <meshStandardMaterial color="#374151" roughness={0.5} />
    </mesh>
  </group>
);

const Lights = ({ width, length, stopped, turnDirection }: { width: number, length: number, stopped: boolean, turnDirection: string }) => (
    <>
        {/* Headlights */}
        <mesh position={[width/2 - 0.2, 0, length/2 + 0.01]}>
            <boxGeometry args={[0.2, 0.1, 0.05]} />
            <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={2} toneMapped={false} />
        </mesh>
        <mesh position={[-width/2 + 0.2, 0, length/2 + 0.01]}>
            <boxGeometry args={[0.2, 0.1, 0.05]} />
            <meshStandardMaterial color="#fff" emissive="#fff" emissiveIntensity={2} toneMapped={false} />
        </mesh>

        {/* Taillights */}
        <mesh position={[width/2 - 0.2, 0, -length/2 - 0.01]}>
            <boxGeometry args={[0.25, 0.15, 0.05]} />
            <meshStandardMaterial color="#500" emissive={stopped ? "#f00" : "#500"} emissiveIntensity={stopped ? 3 : 0} toneMapped={false} />
        </mesh>
        <mesh position={[-width/2 + 0.2, 0, -length/2 - 0.01]}>
             <boxGeometry args={[0.25, 0.15, 0.05]} />
            <meshStandardMaterial color="#500" emissive={stopped ? "#f00" : "#500"} emissiveIntensity={stopped ? 3 : 0} toneMapped={false} />
        </mesh>

        {/* Turn Signals */}
        {!stopped && turnDirection === 'LEFT' && (
             <mesh position={[width/2, 0, length/2]}>
                 <sphereGeometry args={[0.1]} />
                 <meshStandardMaterial color="orange" emissive="orange" emissiveIntensity={4} toneMapped={false} />
             </mesh>
        )}
        {!stopped && turnDirection === 'RIGHT' && (
             <mesh position={[-width/2, 0, length/2]}>
                 <sphereGeometry args={[0.1]} />
                 <meshStandardMaterial color="orange" emissive="orange" emissiveIntensity={4} toneMapped={false} />
             </mesh>
        )}
    </>
);

const CarModel = ({ color, type }: { color: string, type: string }) => {
    return (
        <group>
            {/* Chassis */}
            <mesh position={[0, 0, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.9, 0.5, 1.8]} />
                <meshStandardMaterial color={color} roughness={0.3} metalness={0.4} />
            </mesh>
            {/* Cabin */}
            <mesh position={[0, 0.4, -0.1]} castShadow receiveShadow>
                <boxGeometry args={[0.8, 0.4, 1.0]} />
                <meshStandardMaterial color="#111827" roughness={0.1} metalness={0.8} />
            </mesh>
            {/* Wheels */}
            <Wheel position={[0.4, -0.2, 0.5]} />
            <Wheel position={[-0.4, -0.2, 0.5]} />
            <Wheel position={[0.4, -0.2, -0.6]} />
            <Wheel position={[-0.4, -0.2, -0.6]} />
        </group>
    )
}

const BusModel = () => {
    return (
        <group>
            {/* Body */}
            <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.3, 1.4, 4.5]} />
                <meshStandardMaterial color="#f59e0b" roughness={0.4} />
            </mesh>
            {/* Windows */}
            <mesh position={[0.66, 0.6, 0]}>
                 <boxGeometry args={[0.05, 0.5, 3.8]} />
                 <meshStandardMaterial color="#1f2937" />
            </mesh>
             <mesh position={[-0.66, 0.6, 0]}>
                 <boxGeometry args={[0.05, 0.5, 3.8]} />
                 <meshStandardMaterial color="#1f2937" />
            </mesh>
             <mesh position={[0, 0.6, 2.26]}>
                 <boxGeometry args={[1.2, 0.5, 0.05]} />
                 <meshStandardMaterial color="#1f2937" />
            </mesh>

            {/* Wheels */}
            <Wheel position={[0.6, -0.3, 1.2]} />
            <Wheel position={[-0.6, -0.3, 1.2]} />
            <Wheel position={[0.6, -0.3, -1.2]} />
            <Wheel position={[-0.6, -0.3, -1.2]} />
            <Wheel position={[0.6, -0.3, 0]} />
            <Wheel position={[-0.6, -0.3, 0]} />
        </group>
    )
}

const TruckModel = () => {
    return (
        <group>
            {/* Cab */}
            <mesh position={[0, 0.3, 1.5]} castShadow receiveShadow>
                <boxGeometry args={[1.3, 1.2, 1.0]} />
                <meshStandardMaterial color="#dc2626" roughness={0.3} />
            </mesh>
             {/* Cab Window */}
             <mesh position={[0, 0.5, 2.01]}>
                <planeGeometry args={[1.1, 0.5]} />
                <meshStandardMaterial color="#1f2937" />
            </mesh>
            
            {/* Trailer */}
            <mesh position={[0, 0.5, -0.8]} castShadow receiveShadow>
                <boxGeometry args={[1.4, 1.6, 3.2]} />
                <meshStandardMaterial color="#d1d5db" roughness={0.7} />
            </mesh>
            
            {/* Wheels */}
            <Wheel position={[0.6, -0.3, 1.5]} /> {/* Cab */}
            <Wheel position={[-0.6, -0.3, 1.5]} />
            
            <Wheel position={[0.65, -0.3, -0.5]} /> {/* Trailer Front */}
            <Wheel position={[-0.65, -0.3, -0.5]} />
            
            <Wheel position={[0.65, -0.3, -1.8]} /> {/* Trailer Rear */}
            <Wheel position={[-0.65, -0.3, -1.8]} />
        </group>
    )
}

const BikeModel = () => {
    return (
        <group>
             {/* Rider/Body */}
             <mesh position={[0, 0.2, 0]} castShadow>
                <boxGeometry args={[0.2, 0.5, 0.8]} />
                <meshStandardMaterial color="#ef4444" />
             </mesh>
             {/* Handlebar */}
             <mesh position={[0, 0.4, 0.3]} rotation={[0, 0, Math.PI/2]}>
                 <cylinderGeometry args={[0.05, 0.05, 0.6]} />
                 <meshStandardMaterial color="#333" />
             </mesh>
              {/* Wheels */}
             <Wheel position={[0, -0.2, 0.4]} />
             <Wheel position={[0, -0.2, -0.4]} />
        </group>
    )
}

const TrafficLight3D = ({ position, rotation, state }: { position: [number, number, number], rotation: number, state: LightState }) => {
  const poleHeight = 6;
  
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Pole */}
      <mesh position={[0, poleHeight / 2, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.15, poleHeight]} />
        <meshStandardMaterial color="#333" roughness={0.5} />
      </mesh>
      
      {/* Light Box */}
      <group position={[0, poleHeight - 1, 1]}>
        <RoundedBox args={[0.8, 2.5, 0.8]} radius={0.1}>
          <meshStandardMaterial color="#111" />
        </RoundedBox>
        
        {/* Lights */}
        {/* RED */}
        <mesh position={[0, 0.7, 0.35]}>
          <sphereGeometry args={[0.25]} />
          <meshStandardMaterial 
            color={state === LightState.RED ? "#ff0000" : "#330000"} 
            emissive={state === LightState.RED ? "#ff0000" : "#000000"}
            emissiveIntensity={state === LightState.RED ? 4 : 0}
            toneMapped={false}
          />
        </mesh>
        {/* YELLOW */}
        <mesh position={[0, 0, 0.35]}>
          <sphereGeometry args={[0.25]} />
          <meshStandardMaterial 
             color={state === LightState.YELLOW ? "#fbbf24" : "#3d2b00"} 
             emissive={state === LightState.YELLOW ? "#fbbf24" : "#000000"}
             emissiveIntensity={state === LightState.YELLOW ? 3 : 0}
             toneMapped={false}
          />
        </mesh>
        {/* GREEN */}
        <mesh position={[0, -0.7, 0.35]}>
          <sphereGeometry args={[0.25]} />
          <meshStandardMaterial 
             color={state === LightState.GREEN ? "#10b981" : "#002b10"} 
             emissive={state === LightState.GREEN ? "#10b981" : "#000000"}
             emissiveIntensity={state === LightState.GREEN ? 4 : 0}
             toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
};

const Vehicle3D: React.FC<{ vehicle: Vehicle }> = ({ vehicle }) => {
    const { pos, rot } = getVehicleTransform(vehicle);
    
    // Config based on type
    const config = useMemo(() => {
        switch(vehicle.type) {
            case 'bus': return { type: 'bus', color: '#f59e0b', width: 1.3, length: 4.5 };
            case 'truck': return { type: 'truck', color: '#d97706', width: 1.4, length: 4.8 };
            case 'bike': return { type: 'bike', color: '#ef4444', width: 0.3, length: 1.0 };
            case 'ev': return { type: 'car', color: '#22d3ee', width: 0.9, length: 1.8 };
            case 'auto': return { type: 'car', color: '#facc15', width: 0.9, length: 1.5 }; // Yellow cab/auto style
            case 'diesel': return { type: 'car', color: '#4b5563', width: 0.9, length: 1.9 };
            default: return { type: 'car', color: '#2563eb', width: 0.9, length: 1.8 }; // Petrol
        }
    }, [vehicle.type]);

    return (
        <group position={[pos[0], 0.5, pos[2]]} rotation={[0, rot, 0]}>
            {/* Vehicle Model */}
            <group position={[0, 0, 0]}>
                {config.type === 'bike' && <BikeModel />}
                {config.type === 'car' && <CarModel color={config.color} type={vehicle.type} />}
                {config.type === 'bus' && <BusModel />}
                {config.type === 'truck' && <TruckModel />}
            </group>
            
            {/* Functional Lights (Brake/Turn) */}
            <Lights 
                width={config.width} 
                length={config.length} 
                stopped={vehicle.stopped} 
                turnDirection={vehicle.turnDirection} 
            />
        </group>
    );
};

const Road = () => {
    return (
        <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            {/* Main Asphalt */}
            <mesh receiveShadow>
                <planeGeometry args={[50, 50]} />
                <meshStandardMaterial color="#1f2937" roughness={0.9} />
            </mesh>
            
            {/* Cross Roads */}
            <mesh position={[0, 0, 0.02]}>
                 <planeGeometry args={[8, 50]} />
                 <meshStandardMaterial color="#374151" />
            </mesh>
            <mesh position={[0, 0, 0.02]} rotation={[0, 0, Math.PI / 2]}>
                 <planeGeometry args={[8, 50]} />
                 <meshStandardMaterial color="#374151" />
            </mesh>

            {/* Intersection Center */}
            <mesh position={[0, 0, 0.03]}>
                <planeGeometry args={[8, 8]} />
                <meshStandardMaterial color="#4b5563" />
            </mesh>
            
            {/* Stop Lines (White) */}
            <mesh position={[-2, 6, 0.04]}>
                <planeGeometry args={[3.8, 0.5]} />
                <meshStandardMaterial color="white" />
            </mesh>
            <mesh position={[2, -6, 0.04]}>
                <planeGeometry args={[3.8, 0.5]} />
                <meshStandardMaterial color="white" />
            </mesh>
             <mesh position={[-6, -2, 0.04]} rotation={[0, 0, Math.PI / 2]}>
                <planeGeometry args={[3.8, 0.5]} />
                <meshStandardMaterial color="white" />
            </mesh>
            <mesh position={[6, 2, 0.04]} rotation={[0, 0, Math.PI / 2]}>
                <planeGeometry args={[3.8, 0.5]} />
                <meshStandardMaterial color="white" />
            </mesh>

            {/* Lane Dividers (Dashed Yellow) */}
            <group position={[0, 15, 0.04]}>
                <mesh>
                    <planeGeometry args={[0.2, 16]} />
                    <meshStandardMaterial color="#fbbf24" />
                </mesh>
            </group>
            <group position={[0, -15, 0.04]}>
                 <mesh>
                    <planeGeometry args={[0.2, 16]} />
                    <meshStandardMaterial color="#fbbf24" />
                </mesh>
            </group>
            <group position={[15, 0, 0.04]} rotation={[0, 0, Math.PI / 2]}>
                 <mesh>
                    <planeGeometry args={[0.2, 16]} />
                    <meshStandardMaterial color="#fbbf24" />
                </mesh>
            </group>
             <group position={[-15, 0, 0.04]} rotation={[0, 0, Math.PI / 2]}>
                 <mesh>
                    <planeGeometry args={[0.2, 16]} />
                    <meshStandardMaterial color="#fbbf24" />
                </mesh>
            </group>
        </group>
    );
};

const SimulationCanvas: React.FC<Props> = ({ vehicles, intersection }) => {
  return (
    <div className="relative w-full h-[400px] bg-gray-900 rounded-xl shadow-2xl overflow-hidden border-4 border-gray-700">
      
      {/* 3D Scene */}
      <Canvas shadows camera={{ position: [25, 25, 25], fov: 40 }}>
         {/* Lighting */}
         <ambientLight intensity={0.6} />
         <hemisphereLight intensity={0.5} color="#1e293b" groundColor="#000000" />
         <directionalLight 
            position={[10, 20, 5]} 
            intensity={1.5} 
            castShadow 
            shadow-mapSize={[1024, 1024]}
         />
         
         {/* Controls */}
         <OrbitControls 
            enablePan={false} 
            minPolarAngle={0} 
            maxPolarAngle={Math.PI / 2.2} 
            maxDistance={60} 
            minDistance={10} 
         />

         {/* World */}
         <Road />
         <ContactShadows resolution={1024} scale={50} blur={2} opacity={0.5} far={10} color="#000000" />

         {/* Traffic Lights */}
         {/* Corrected Rotations to face oncoming traffic */}
         {/* North traffic (moves +Z) sees light facing -Z (PI) */}
         <TrafficLight3D position={[-5, 0, -5]} rotation={Math.PI} state={intersection.lights[Direction.NORTH]} />
         
         {/* South traffic (moves -Z) sees light facing +Z (0) */}
         <TrafficLight3D position={[5, 0, 5]} rotation={0} state={intersection.lights[Direction.SOUTH]} />
         
         {/* West traffic (moves +X) sees light facing -X (-PI/2) */}
         <TrafficLight3D position={[-5, 0, 5]} rotation={-Math.PI / 2} state={intersection.lights[Direction.WEST]} />
         
         {/* East traffic (moves -X) sees light facing +X (PI/2) */}
         <TrafficLight3D position={[5, 0, -5]} rotation={Math.PI / 2} state={intersection.lights[Direction.EAST]} />

         {/* Vehicles */}
         {vehicles.map(v => (
             <Vehicle3D key={v.id} vehicle={v} />
         ))}

      </Canvas>

      {/* 2D Overlay UI (HUD) */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center justify-center pointer-events-none">
        {intersection.greenWaveActive && (
            <div className="flex flex-col items-center animate-pulse">
                {/* Blinking Symbol */}
                <div className="bg-emerald-600/90 text-white p-3 rounded-full border-4 border-emerald-400/50 shadow-[0_0_30px_rgba(52,211,153,0.6)] backdrop-blur-sm">
                    <Zap size={28} fill="currentColor" />
                </div>
                {/* Minimal Label */}
                <span className="mt-1 text-[11px] font-black text-emerald-400 tracking-[0.2em] bg-black/80 px-3 py-1 rounded shadow-lg flex items-center gap-1">
                    EXTENDING {intersection.lastExtensionTime ? <span className="text-white">+{intersection.lastExtensionTime}s</span> : ''}
                </span>
            </div>
        )}
      </div>

       <div className="absolute bottom-2 left-2 text-[9px] text-gray-400 font-mono bg-black/80 p-2 rounded z-40 border border-gray-700 shadow-lg backdrop-blur-sm pointer-events-none">
         <div className="font-bold text-gray-300 mb-1 border-b border-gray-600 pb-1">3D VIEW CONTROLS</div>
         <div className="flex items-center gap-2 mb-0.5">Left Click + Drag to Rotate</div>
         <div className="flex items-center gap-2 mb-0.5">Scroll to Zoom</div>
      </div>

    </div>
  );
};

export default SimulationCanvas;