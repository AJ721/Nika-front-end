import React, { useState, useRef, useEffect, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, useTexture } from '@react-three/drei';
import * as THREE from 'three';

// ============= PARTICLE SYSTEM =============
function ParticleExplosion({ trigger, onComplete }) {
  const particlesRef = useRef();
  const [particles] = useState(() => {
    const count = 2000;
    const positions = new Float32Array(count * 3);
    const velocities = [];
    const colors = new Float32Array(count * 3);
    
    for (let i = 0; i < count; i++) {
      // Start from center
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;
      
      // Random velocities for explosion
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const speed = 0.02 + Math.random() * 0.08;
      
      velocities.push({
        x: Math.sin(phi) * Math.cos(theta) * speed,
        y: Math.sin(phi) * Math.sin(theta) * speed,
        z: Math.cos(phi) * speed
      });
      
      // Golden/white colors for Nika theme
      const colorChoice = Math.random();
      if (colorChoice < 0.5) {
        colors[i * 3] = 1;
        colors[i * 3 + 1] = 0.84;
        colors[i * 3 + 2] = 0.0;
      } else {
        colors[i * 3] = 1;
        colors[i * 3 + 1] = 1;
        colors[i * 3 + 2] = 1;
      }
    }
    
    return { positions, velocities, colors, count };
  });
  
  const [isExploding, setIsExploding] = useState(false);
  const explosionTime = useRef(0);
  
  useEffect(() => {
    if (trigger) {
      setIsExploding(true);
      explosionTime.current = 0;
    }
  }, [trigger]);
  
  useFrame((state, delta) => {
    if (!isExploding || !particlesRef.current) return;
    
    explosionTime.current += delta;
    const positions = particlesRef.current.geometry.attributes.position.array;
    
    for (let i = 0; i < particles.count; i++) {
      positions[i * 3] += particles.velocities[i].x;
      positions[i * 3 + 1] += particles.velocities[i].y;
      positions[i * 3 + 2] += particles.velocities[i].z;
    }
    
    particlesRef.current.geometry.attributes.position.needsUpdate = true;
    
    // Fade out material
    if (particlesRef.current.material) {
      particlesRef.current.material.opacity = Math.max(0, 1 - explosionTime.current / 2);
    }
    
    if (explosionTime.current > 2 && onComplete) {
      onComplete();
    }
  });
  
  if (!isExploding) return null;
  
  return (
    <points ref={particlesRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particles.count}
          array={particles.positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={particles.count}
          array={particles.colors}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.05}
        vertexColors
        transparent
        opacity={1}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

// ============= NIKA EYES =============
function NikaEyes({ blinkCount, onBlinkComplete }) {
  const leftEyeRef = useRef();
  const rightEyeRef = useRef();
  const [currentBlink, setCurrentBlink] = useState(0);
  const [blinkPhase, setBlinkPhase] = useState(0);
  const blinkTimer = useRef(0);
  
  useFrame((state, delta) => {
    if (currentBlink >= blinkCount) return;
    
    blinkTimer.current += delta;
    
    // Blink rhythm: 0.5s open, 0.15s close, 0.15s open, 0.7s wait
    const blinkCycle = 1.5;
    const phase = blinkTimer.current % blinkCycle;
    
    let scaleY = 1;
    if (phase > 0.5 && phase < 0.65) {
      scaleY = 0.1; // Closed
    } else if (phase > 0.65 && phase < 0.8) {
      scaleY = 0.1; // Still closed
    }
    
    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.scale.y = scaleY;
      rightEyeRef.current.scale.y = scaleY;
      
      // Gentle glow pulse
      const glowIntensity = 2 + Math.sin(state.clock.elapsedTime * 2) * 0.5;
      leftEyeRef.current.material.emissiveIntensity = glowIntensity;
      rightEyeRef.current.material.emissiveIntensity = glowIntensity;
    }
    
    // Count blinks
    if (phase < 0.5 && blinkPhase >= 0.5) {
      setCurrentBlink(prev => prev + 1);
      if (currentBlink + 1 >= blinkCount) {
        setTimeout(() => onBlinkComplete(), 500);
      }
    }
    setBlinkPhase(phase);
  });
  
  return (
    <group>
      {/* Left Eye */}
      <mesh ref={leftEyeRef} position={[-0.6, 0, 0]}>
        <sphereGeometry args={[0.4, 32, 32]} />
        <meshStandardMaterial
          color="#FFD700"
          emissive="#FFD700"
          emissiveIntensity={2}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>
      
      {/* Right Eye */}
      <mesh ref={rightEyeRef} position={[0.6, 0, 0]}>
        <sphereGeometry args={[0.4, 32, 32]} />
        <meshStandardMaterial
          color="#FFD700"
          emissive="#FFD700"
          emissiveIntensity={2}
          metalness={0.8}
          roughness={0.2}
        />
      </mesh>
      
      {/* Point lights for glow effect */}
      <pointLight position={[-0.6, 0, 1]} intensity={2} distance={5} color="#FFD700" />
      <pointLight position={[0.6, 0, 1]} intensity={2} distance={5} color="#FFD700" />
    </group>
  );
}

// ============= CAMERA CONTROLLER =============
function CameraController({ stage }) {
  const { camera } = useThree();
  
  useFrame(() => {
    let targetZ, targetY;
    
    switch (stage) {
      case 'intro':
        targetZ = 5;
        targetY = 0;
        break;
      case 'explosion':
        targetZ = -10; // Zoom through
        targetY = 0;
        break;
      case 'vault':
        targetZ = 8;
        targetY = 2;
        break;
      default:
        targetZ = 5;
        targetY = 0;
    }
    
    // Smooth lerp
    camera.position.z += (targetZ - camera.position.z) * 0.05;
    camera.position.y += (targetY - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);
  });
  
  return null;
}

// ============= 3D SCENE =============
function Scene({ stage, onIntroComplete }) {
  const [triggerExplosion, setTriggerExplosion] = useState(false);
  
  const handleBlinkComplete = () => {
    setTriggerExplosion(true);
  };
  
  const handleExplosionComplete = () => {
    onIntroComplete();
  };
  
  return (
    <>
      <CameraController stage={stage} />
      <ambientLight intensity={0.3} />
      <pointLight position={[10, 10, 10]} intensity={1} />
      
      {stage === 'intro' && (
        <NikaEyes blinkCount={4} onBlinkComplete={handleBlinkComplete} />
      )}
      
      {stage === 'intro' && (
        <ParticleExplosion trigger={triggerExplosion} onComplete={handleExplosionComplete} />
      )}
      
      {stage === 'vault' && (
        <mesh>
          <torusGeometry args={[3, 0.5, 16, 100]} />
          <meshStandardMaterial
            color="#FFD700"
            emissive="#FFD700"
            emissiveIntensity={0.5}
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
      )}
    </>
  );
}

// ============= GLASSMORPHISM UI COMPONENTS =============
function GlassCard({ children, className = '' }) {
  return (
    <div
      className={`backdrop-blur-xl bg-white/10 border border-white/20 rounded-2xl p-6 shadow-2xl ${className}`}
      style={{
        boxShadow: '0 8px 32px 0 rgba(255, 215, 0, 0.15)',
      }}
    >
      {children}
    </div>
  );
}

function ModuleCard({ title, children, icon }) {
  return (
    <GlassCard className="hover:bg-white/15 transition-all duration-300 hover:scale-105 cursor-pointer">
      <div className="flex items-center gap-3 mb-4">
        <div className="text-3xl">{icon}</div>
        <h3 className="text-xl font-bold text-white">{title}</h3>
      </div>
      <div className="text-white/80">{children}</div>
    </GlassCard>
  );
}

// ============= VAULT DASHBOARD =============
function VaultDashboard() {
  const [selectedModule, setSelectedModule] = useState(null);
  
  return (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-8">
      <div className="pointer-events-auto max-w-7xl w-full">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-7xl font-black mb-4 text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 via-yellow-400 to-yellow-600"
              style={{
                textShadow: '0 0 40px rgba(255, 215, 0, 0.5)',
                fontFamily: '"Orbitron", sans-serif'
              }}>
            NIKA VAULT
          </h1>
          <p className="text-white/70 text-lg" style={{ fontFamily: '"Space Mono", monospace' }}>
            The Future of NFT Fractionalization
          </p>
        </div>
        
        {/* Module Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <ModuleCard title="Demo Vault" icon="🎨">
            <p className="mb-3">Explore demo ERC-1155 and ERC-721 assets</p>
            <div className="flex gap-2">
              <span className="px-3 py-1 bg-purple-500/30 rounded-full text-xs border border-purple-400/50">
                ERC-1155
              </span>
              <span className="px-3 py-1 bg-blue-500/30 rounded-full text-xs border border-blue-400/50">
                ERC-721
              </span>
            </div>
          </ModuleCard>
          
          <ModuleCard title="Fractionalization Engine" icon="⚡">
            <p className="mb-3">Split NFTs into fractional tokens</p>
            <div className="text-sm text-yellow-300">
              1 NFT → 10,000 Fractions
            </div>
          </ModuleCard>
          
          <ModuleCard title="Governance & Exit" icon="🗳️">
            <p className="mb-3">Quadratic voting for fractional holders</p>
            <div className="flex items-center gap-2 text-sm">
              <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
              <span>Active Proposal</span>
            </div>
          </ModuleCard>
          
          <ModuleCard title="Treasury & Yield Vault" icon="💰">
            <p className="mb-3">Track reserves and APY</p>
            <div className="text-2xl font-bold text-green-400">
              12.5% APY
            </div>
          </ModuleCard>
        </div>
        
        {/* Feedback Widget */}
        <div className="flex justify-center">
          <GlassCard className="inline-block">
            <button className="flex items-center gap-2 text-white hover:text-yellow-300 transition-colors">
              <span className="text-xl">💬</span>
              <span style={{ fontFamily: '"Space Mono", monospace' }}>Send Feedback</span>
            </button>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}

// ============= MAIN APP =============
export default function NikaVaultApp() {
  const [stage, setStage] = useState('intro'); // 'intro', 'explosion', 'vault'
  
  const handleIntroComplete = () => {
    setStage('vault');
  };
  
  useEffect(() => {
    // Load Google Fonts
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@900&family=Space+Mono:wght@400;700&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }, []);
  
  return (
    <div className="w-full h-screen relative overflow-hidden"
         style={{
           background: stage === 'intro' 
             ? '#000000'
             : 'radial-gradient(circle at 50% 50%, #1a0a2e 0%, #000000 100%)'
         }}>
      {/* 3D Canvas */}
      <Canvas>
        <Suspense fallback={null}>
          <Scene stage={stage} onIntroComplete={handleIntroComplete} />
        </Suspense>
      </Canvas>
      
      {/* UI Overlay */}
      {stage === 'vault' && <VaultDashboard />}
      
      {/* Loading hint for intro */}
      {stage === 'intro' && (
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 text-white/50 text-sm animate-pulse"
             style={{ fontFamily: '"Space Mono", monospace' }}>
          Watch the eyes...
        </div>
      )}
    </div>
  );
}
