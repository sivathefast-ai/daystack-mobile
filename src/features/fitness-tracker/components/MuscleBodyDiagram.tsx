import React, { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import type { MuscleGroup } from '../types/fitness';
import type { MuscleRecoveryState, RecoveryStatus } from '../utils/recovery';

interface MuscleAnchor {
  x: number;
  y: number;
  hitBoxes: { x1: number; y1: number; x2: number; y2: number }[];
}

const FRONT_ZONES: { muscle: MuscleGroup; anchor: MuscleAnchor }[] = [
  {
    muscle: 'Neck',
    anchor: { x: 110, y: 59, hitBoxes: [{ x1: 90, y1: 46, x2: 130, y2: 68 }] },
  },
  {
    muscle: 'Shoulders',
    anchor: {
      x: 64,
      y: 86,
      hitBoxes: [
        { x1: 45, y1: 66, x2: 75, y2: 106 },
        { x1: 145, y1: 66, x2: 175, y2: 106 },
      ],
    },
  },
  {
    muscle: 'Chest',
    anchor: { x: 132, y: 92, hitBoxes: [{ x1: 72, y1: 68, x2: 148, y2: 115 }] },
  },
  {
    muscle: 'Biceps',
    anchor: {
      x: 56,
      y: 126,
      hitBoxes: [
        { x1: 38, y1: 102, x2: 69, y2: 150 },
        { x1: 151, y1: 102, x2: 182, y2: 150 },
      ],
    },
  },
  {
    muscle: 'Forearms',
    anchor: {
      x: 178,
      y: 170,
      hitBoxes: [
        { x1: 24, y1: 150, x2: 62, y2: 189 },
        { x1: 158, y1: 150, x2: 196, y2: 189 },
      ],
    },
  },
  {
    muscle: 'Wrists',
    anchor: {
      x: 185,
      y: 196,
      hitBoxes: [
        { x1: 20, y1: 190, x2: 52, y2: 215 },
        { x1: 168, y1: 190, x2: 200, y2: 215 },
      ],
    },
  },
  {
    muscle: 'Core',
    anchor: { x: 110, y: 152, hitBoxes: [{ x1: 72, y1: 115, x2: 148, y2: 196 }] },
  },
  {
    muscle: 'Quads',
    anchor: { x: 89, y: 242, hitBoxes: [{ x1: 66, y1: 196, x2: 154, y2: 292 }] },
  },
  {
    muscle: 'Calves',
    anchor: { x: 131, y: 338, hitBoxes: [{ x1: 72, y1: 300, x2: 148, y2: 378 }] },
  },
];

const BACK_ZONES: { muscle: MuscleGroup; anchor: MuscleAnchor }[] = [
  {
    muscle: 'Neck',
    anchor: { x: 110, y: 57, hitBoxes: [{ x1: 90, y1: 45, x2: 130, y2: 65 }] },
  },
  {
    muscle: 'Shoulders',
    anchor: {
      x: 62,
      y: 84,
      hitBoxes: [
        { x1: 45, y1: 65, x2: 75, y2: 105 },
        { x1: 145, y1: 65, x2: 175, y2: 105 },
      ],
    },
  },
  {
    muscle: 'Back',
    anchor: { x: 110, y: 120, hitBoxes: [{ x1: 72, y1: 65, x2: 148, y2: 186 }] },
  },
  {
    muscle: 'Triceps',
    anchor: {
      x: 56,
      y: 125,
      hitBoxes: [
        { x1: 38, y1: 100, x2: 68, y2: 150 },
        { x1: 152, y1: 100, x2: 182, y2: 150 },
      ],
    },
  },
  {
    muscle: 'Forearms',
    anchor: {
      x: 178,
      y: 170,
      hitBoxes: [
        { x1: 24, y1: 150, x2: 62, y2: 189 },
        { x1: 158, y1: 150, x2: 196, y2: 189 },
      ],
    },
  },
  {
    muscle: 'Wrists',
    anchor: {
      x: 185,
      y: 196,
      hitBoxes: [
        { x1: 20, y1: 190, x2: 52, y2: 215 },
        { x1: 168, y1: 190, x2: 200, y2: 215 },
      ],
    },
  },
  {
    muscle: 'Glutes',
    anchor: { x: 128, y: 208, hitBoxes: [{ x1: 70, y1: 186, x2: 150, y2: 230 }] },
  },
  {
    muscle: 'Hamstrings',
    anchor: { x: 89, y: 262, hitBoxes: [{ x1: 68, y1: 230, x2: 152, y2: 298 }] },
  },
  {
    muscle: 'Calves',
    anchor: { x: 131, y: 336, hitBoxes: [{ x1: 72, y1: 298, x2: 148, y2: 378 }] },
  },
];

function findClosestZoneMuscle(
  view: 'front' | 'back',
  svgX: number,
  svgY: number
): MuscleGroup | null {
  const zones = view === 'front' ? FRONT_ZONES : BACK_ZONES;
  for (const z of zones) {
    for (const b of z.anchor.hitBoxes) {
      if (svgX >= b.x1 && svgX <= b.x2 && svgY >= b.y1 && svgY <= b.y2) {
        return z.muscle;
      }
    }
  }
  return null;
}

function getHoloStatusColors(status: RecoveryStatus): {
  gradId: string;
  stroke: string;
  glow: string;
} {
  switch (status) {
    case 'fatigued':
      return {
        gradId: 'holo-fatigued',
        stroke: '#FB7185',
        glow: '#FF3B5C',
      };
    case 'recovering':
      return {
        gradId: 'holo-recovering',
        stroke: '#FCD34D',
        glow: '#F59E0B',
      };
    case 'ready_soon':
      return {
        gradId: 'holo-soon',
        stroke: '#7DD3FC',
        glow: '#38BDF8',
      };
    case 'ready':
      return {
        gradId: 'holo-ready',
        stroke: '#86EFAC',
        glow: '#22C55E',
      };
    case 'fresh':
    default:
      return {
        gradId: 'holo-fresh',
        stroke: '#38BDF8',
        glow: '#0EA5E9',
      };
  }
}

interface MuscleRegionProps {
  muscle: MuscleGroup;
  recoveryMap: Partial<Record<MuscleGroup, MuscleRecoveryState>>;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle?: (muscle: MuscleGroup) => void;
  interactive: boolean;
  children: React.ReactNode;
}

function HoloMuscleRegion({
  muscle,
  recoveryMap,
  selectedMuscle,
  onSelectMuscle,
  interactive,
  children,
}: MuscleRegionProps) {
  const info = recoveryMap[muscle];
  const status: RecoveryStatus = info?.status ?? 'fresh';
  const colors = getHoloStatusColors(status);
  const isSelected = selectedMuscle === muscle;

  return (
    <G
      onPress={interactive && onSelectMuscle ? () => onSelectMuscle(muscle) : undefined}
      onPressIn={
        interactive && onSelectMuscle ? () => onSelectMuscle(muscle) : undefined
      }
    >
      {/* Subtle 3D outer glow halo when selected */}
      {isSelected ? (
        <G
          opacity={0.38}
          stroke={colors.glow}
          strokeWidth={5}
          fill="none"
        >
          {children}
        </G>
      ) : null}
      <G
        fill={`url(#${colors.gradId})`}
        stroke={isSelected ? '#FFFFFF' : colors.stroke}
        strokeWidth={isSelected ? 2.2 : 1.1}
        strokeOpacity={isSelected ? 1 : 0.78}
      >
        {children}
      </G>
    </G>
  );
}

export function MuscleBodyDiagram({
  view,
  recoveryMap,
  selectedMuscle,
  onSelectMuscle,
  compact = false,
  showHudCallout = true,
  width = 240,
  height = 420,
}: {
  view: 'front' | 'back';
  recoveryMap: Partial<Record<MuscleGroup, MuscleRecoveryState>>;
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle?: (muscle: MuscleGroup) => void;
  compact?: boolean;
  showHudCallout?: boolean;
  width?: number;
  height?: number;
}) {
  const interactive = Boolean(onSelectMuscle) && !compact;
  const [boxSize, setBoxSize] = useState({ w: width, h: height });
  const lastSwipedRef = useRef<MuscleGroup | null>(null);

  const handleTouchEvent = (e: GestureResponderEvent) => {
    if (!interactive || !onSelectMuscle) return;
    const { locationX, locationY } = e.nativeEvent;
    const svgX = (locationX / Math.max(1, boxSize.w)) * 220;
    const svgY = (locationY / Math.max(1, boxSize.h)) * 400;
    const hit = findClosestZoneMuscle(view, svgX, svgY);
    if (hit && hit !== lastSwipedRef.current) {
      lastSwipedRef.current = hit;
      onSelectMuscle(hit);
    }
  };

  const zones = view === 'front' ? FRONT_ZONES : BACK_ZONES;
  const activeZone = selectedMuscle
    ? zones.find((z) => z.muscle === selectedMuscle) ?? null
    : null;
  const activeState = activeZone ? recoveryMap[activeZone.muscle] : undefined;
  const activeColor = getHoloStatusColors(activeState?.status ?? 'fresh');

  const calloutOnRight = activeZone ? activeZone.anchor.x < 110 : true;
  const labelBoxX = calloutOnRight ? 132 : 6;
  const labelBoxY = activeZone
    ? Math.max(16, Math.min(346, activeZone.anchor.y - 24))
    : 20;

  return (
    <View
      style={[
        styles.container,
        {
          width,
          height,
        },
      ]}
      onLayout={(ev) => {
        const { width: w, height: h } = ev.nativeEvent.layout;
        if (w > 0 && h > 0) setBoxSize({ w, h });
      }}
      onTouchStart={interactive ? handleTouchEvent : undefined}
      onTouchMove={interactive ? handleTouchEvent : undefined}
      onTouchEnd={() => {
        lastSwipedRef.current = null;
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 220 400">
        <Defs>
          {/* 3D Hologram Radial/Linear Volume Shaders */}
          <RadialGradient id="holo-fatigued" cx="42%" cy="35%" r="65%">
            <Stop offset="0%" stopColor="#FB7185" stopOpacity="0.95" />
            <Stop offset="55%" stopColor="#E11D48" stopOpacity="0.88" />
            <Stop offset="100%" stopColor="#881337" stopOpacity="0.95" />
          </RadialGradient>
          <RadialGradient id="holo-recovering" cx="42%" cy="35%" r="65%">
            <Stop offset="0%" stopColor="#FCD34D" stopOpacity="0.95" />
            <Stop offset="55%" stopColor="#D97706" stopOpacity="0.88" />
            <Stop offset="100%" stopColor="#78350F" stopOpacity="0.95" />
          </RadialGradient>
          <RadialGradient id="holo-soon" cx="42%" cy="35%" r="65%">
            <Stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.95" />
            <Stop offset="55%" stopColor="#0284C7" stopOpacity="0.88" />
            <Stop offset="100%" stopColor="#0C4A6E" stopOpacity="0.95" />
          </RadialGradient>
          <RadialGradient id="holo-ready" cx="42%" cy="35%" r="65%">
            <Stop offset="0%" stopColor="#86EFAC" stopOpacity="0.92" />
            <Stop offset="55%" stopColor="#16A34A" stopOpacity="0.85" />
            <Stop offset="100%" stopColor="#14532D" stopOpacity="0.95" />
          </RadialGradient>
          <RadialGradient id="holo-fresh" cx="42%" cy="35%" r="65%">
            <Stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.42" />
            <Stop offset="65%" stopColor="#0369A1" stopOpacity="0.3" />
            <Stop offset="100%" stopColor="#082F49" stopOpacity="0.55" />
          </RadialGradient>
          <LinearGradient id="holo-frame" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.22" />
            <Stop offset="50%" stopColor="#0284C7" stopOpacity="0.08" />
            <Stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.22" />
          </LinearGradient>
        </Defs>

        {/* JARVIS Blueprint Grid Lines (only full view) */}
        {!compact ? (
          <G stroke="#38BDF8" strokeOpacity={0.14} strokeWidth={0.6}>
            <Line x1="0" y1="60" x2="220" y2="60" />
            <Line x1="0" y1="120" x2="220" y2="120" />
            <Line x1="0" y1="180" x2="220" y2="180" />
            <Line x1="0" y1="240" x2="220" y2="240" />
            <Line x1="0" y1="300" x2="220" y2="300" />
            <Line x1="0" y1="360" x2="220" y2="360" />
            <Line x1="110" y1="0" x2="110" y2="400" strokeDasharray="3 3" />
            {/* Pedestal Hologram Ring */}
            <Ellipse
              cx="110"
              cy="386"
              rx="62"
              ry="10"
              fill="url(#holo-frame)"
              stroke="#38BDF8"
              strokeOpacity={0.45}
              strokeWidth={1}
            />
            <Ellipse
              cx="110"
              cy="386"
              rx="42"
              ry="6"
              fill="none"
              stroke="#7DD3FC"
              strokeOpacity={0.55}
              strokeDasharray="4 3"
              strokeWidth={0.9}
            />
          </G>
        ) : null}

        {/* Base Silhouette (3D wireframe shell) */}
        <Circle
          cx="110"
          cy="30"
          r="19.5"
          fill="#0B1F33"
          stroke="#38BDF8"
          strokeOpacity={0.5}
          strokeWidth={1.2}
        />
        {!compact ? (
          <>
            <Circle
              cx="110"
              cy="30"
              r="14"
              fill="none"
              stroke="#38BDF8"
              strokeOpacity={0.22}
              strokeDasharray="2 3"
              strokeWidth={0.8}
            />
            <Ellipse
              cx="32"
              cy="206"
              rx="7"
              ry="11"
              fill="#0B1F33"
              stroke="#38BDF8"
              strokeOpacity={0.4}
              strokeWidth={1}
            />
            <Ellipse
              cx="188"
              cy="206"
              rx="7"
              ry="11"
              fill="#0B1F33"
              stroke="#38BDF8"
              strokeOpacity={0.4}
              strokeWidth={1}
            />
            <Ellipse
              cx="86"
              cy="382"
              rx="11"
              ry="6.5"
              fill="#0B1F33"
              stroke="#38BDF8"
              strokeOpacity={0.4}
              strokeWidth={1}
            />
            <Ellipse
              cx="134"
              cy="382"
              rx="11"
              ry="6.5"
              fill="#0B1F33"
              stroke="#38BDF8"
              strokeOpacity={0.4}
              strokeWidth={1}
            />
          </>
        ) : null}

        {view === 'front' ? (
          <G>
            {/* Neck */}
            <HoloMuscleRegion
              muscle="Neck"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M98,50 L122,50 L126,68 L94,68 Z" />
            </HoloMuscleRegion>

            {/* Shoulders */}
            <HoloMuscleRegion
              muscle="Shoulders"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M92,68 L62,74 Q50,80 51,100 L66,104 L74,84 Z" />
              <Path d="M128,68 L158,74 Q170,80 169,100 L154,104 L146,84 Z" />
            </HoloMuscleRegion>

            {/* Chest */}
            <HoloMuscleRegion
              muscle="Chest"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M74,72 L108,74 L108,112 Q84,116 70,104 Z" />
              <Path d="M146,72 L112,74 L112,112 Q136,116 150,104 Z" />
            </HoloMuscleRegion>

            {/* Biceps */}
            <HoloMuscleRegion
              muscle="Biceps"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M51,102 L66,105 L62,148 L45,146 Q44,124 51,102 Z" />
              <Path d="M169,102 L154,105 L158,148 L175,146 Q176,124 169,102 Z" />
            </HoloMuscleRegion>

            {/* Forearms */}
            <HoloMuscleRegion
              muscle="Forearms"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M44,150 L60,152 L44,189 L31,186 Z" />
              <Path d="M176,150 L160,152 L176,189 L189,186 Z" />
            </HoloMuscleRegion>

            {/* Wrists */}
            <HoloMuscleRegion
              muscle="Wrists"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M31,188 L44,191 L41,200 L28,197 Z" />
              <Path d="M189,188 L176,191 L179,200 L192,197 Z" />
            </HoloMuscleRegion>

            {/* Core */}
            <HoloMuscleRegion
              muscle="Core"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Rect x="92" y="116" width="16" height="16" rx="3" />
              <Rect x="112" y="116" width="16" height="16" rx="3" />
              <Rect x="92" y="135" width="16" height="16" rx="3" />
              <Rect x="112" y="135" width="16" height="16" rx="3" />
              <Rect x="93" y="154" width="15" height="16" rx="3" />
              <Rect x="112" y="154" width="15" height="16" rx="3" />
              <Path d="M93,173 L127,173 L121,196 L99,196 Z" />
              <Path d="M74,114 L89,118 L89,184 L78,176 Z" />
              <Path d="M146,114 L131,118 L131,184 L142,176 Z" />
            </HoloMuscleRegion>

            {/* Quads */}
            <HoloMuscleRegion
              muscle="Quads"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M74,196 L106,200 L102,288 L78,286 Q68,242 74,196 Z" />
              <Path d="M146,196 L114,200 L118,288 L142,286 Q152,242 146,196 Z" />
            </HoloMuscleRegion>

            {/* Knees */}
            <Ellipse
              cx="90"
              cy="296"
              rx="10"
              ry="7"
              fill="#0B1F33"
              stroke="#38BDF8"
              strokeOpacity={0.45}
              strokeWidth={1}
            />
            <Ellipse
              cx="130"
              cy="296"
              rx="10"
              ry="7"
              fill="#0B1F33"
              stroke="#38BDF8"
              strokeOpacity={0.45}
              strokeWidth={1}
            />

            {/* Calves */}
            <HoloMuscleRegion
              muscle="Calves"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M79,306 L100,306 L95,372 L81,372 Q75,338 79,306 Z" />
              <Path d="M141,306 L120,306 L125,372 L139,372 Q145,338 141,306 Z" />
            </HoloMuscleRegion>

            {/* Arc Reactor Chest Accent (subtle Jarvis touch) */}
            {!compact ? (
              <Circle
                cx="110"
                cy="91"
                r="5.5"
                fill="none"
                stroke="#7DD3FC"
                strokeOpacity={0.55}
                strokeWidth={1.2}
              />
            ) : null}
          </G>
        ) : (
          <G>
            {/* Neck */}
            <HoloMuscleRegion
              muscle="Neck"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M98,49 L122,49 L126,64 L94,64 Z" />
            </HoloMuscleRegion>

            {/* Rear Delts */}
            <HoloMuscleRegion
              muscle="Shoulders"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M84,66 L58,74 Q49,82 51,100 L66,104 L74,84 Z" />
              <Path d="M136,66 L162,74 Q171,82 169,100 L154,104 L146,84 Z" />
            </HoloMuscleRegion>

            {/* Back */}
            <HoloMuscleRegion
              muscle="Back"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M94,64 L126,64 L142,84 L110,118 L78,84 Z" />
              <Path d="M74,88 L108,120 L106,166 L82,158 Q68,128 74,88 Z" />
              <Path d="M146,88 L112,120 L114,166 L138,158 Q152,128 146,88 Z" />
              <Path d="M92,158 L128,158 L124,188 L96,188 Z" />
            </HoloMuscleRegion>

            {/* Triceps */}
            <HoloMuscleRegion
              muscle="Triceps"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M51,102 L66,105 L61,148 L45,146 Q43,124 51,102 Z" />
              <Path d="M169,102 L154,105 L159,148 L175,146 Q177,124 169,102 Z" />
            </HoloMuscleRegion>

            {/* Forearms */}
            <HoloMuscleRegion
              muscle="Forearms"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M44,150 L60,152 L44,189 L31,186 Z" />
              <Path d="M176,150 L160,152 L176,189 L189,186 Z" />
            </HoloMuscleRegion>

            {/* Wrists */}
            <HoloMuscleRegion
              muscle="Wrists"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M31,188 L44,191 L41,200 L28,197 Z" />
              <Path d="M189,188 L176,191 L179,200 L192,197 Z" />
            </HoloMuscleRegion>

            {/* Glutes */}
            <HoloMuscleRegion
              muscle="Glutes"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M76,188 L109,190 L108,228 Q82,232 74,212 Z" />
              <Path d="M144,188 L111,190 L112,228 Q138,232 146,212 Z" />
            </HoloMuscleRegion>

            {/* Hamstrings */}
            <HoloMuscleRegion
              muscle="Hamstrings"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M76,230 L106,232 L102,294 L79,294 Q71,262 76,230 Z" />
              <Path d="M144,230 L114,232 L118,294 L141,294 Q149,262 144,230 Z" />
            </HoloMuscleRegion>

            {/* Calves */}
            <HoloMuscleRegion
              muscle="Calves"
              recoveryMap={recoveryMap}
              selectedMuscle={selectedMuscle}
              onSelectMuscle={onSelectMuscle}
              interactive={interactive}
            >
              <Path d="M79,302 L101,302 L96,372 L81,372 Q72,334 79,302 Z" />
              <Path d="M141,302 L119,302 L124,372 L139,372 Q148,334 141,302 Z" />
            </HoloMuscleRegion>
          </G>
        )}

        {/* JARVIS Targeting Reticle & Floating Callout Leader */}
        {!compact && showHudCallout && activeZone ? (
          <G>
            {/* Outer targeting ring + crosshair ticks */}
            <Circle
              cx={activeZone.anchor.x}
              cy={activeZone.anchor.y}
              r={13}
              fill="none"
              stroke="#7DD3FC"
              strokeWidth={1.2}
              strokeDasharray="4 3"
            />
            <Circle
              cx={activeZone.anchor.x}
              cy={activeZone.anchor.y}
              r={4}
              fill={activeColor.glow}
              stroke="#FFFFFF"
              strokeWidth={1}
            />

            {/* Leader Line to Callout HUD */}
            <Line
              x1={activeZone.anchor.x}
              y1={activeZone.anchor.y}
              x2={calloutOnRight ? labelBoxX : labelBoxX + 82}
              y2={labelBoxY + 15}
              stroke="#38BDF8"
              strokeWidth={1.2}
            />

            {/* Holographic Callout Tag */}
            <Rect
              x={labelBoxX}
              y={labelBoxY}
              width={82}
              height={32}
              rx={5}
              fill="#071526"
              fillOpacity={0.92}
              stroke="#38BDF8"
              strokeWidth={1.2}
            />
            <SvgText
              x={labelBoxX + 6}
              y={labelBoxY + 12}
              fill="#BAE6FD"
              fontSize="8.5"
              fontWeight="bold"
            >
              {activeZone.muscle.toUpperCase()}
            </SvgText>
            <SvgText
              x={labelBoxX + 6}
              y={labelBoxY + 25}
              fill="#FFFFFF"
              fontSize="10"
              fontWeight="bold"
            >
              {`${activeState?.recoveryPct ?? 100}% READY`}
            </SvgText>
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

export function MiniMusclePreview({
  trainedMuscles,
}: {
  trainedMuscles: { muscle: MuscleGroup; status: RecoveryStatus }[];
}) {
  const miniMap: Partial<Record<MuscleGroup, MuscleRecoveryState>> = {};
  for (const item of trainedMuscles) {
    miniMap[item.muscle] = {
      muscle: item.muscle,
      recoveryPct:
        item.status === 'ready' ? 100 : item.status === 'recovering' ? 65 : 20,
      status: item.status,
      elapsedMs: 0,
      remainingMs: 0,
      totalWindowHours: 48,
      lastTrainedAt: null,
      readyAt: null,
      directSets: 1,
      secondarySets: 0,
      totalVolume: 0,
      contributions: [],
    };
  }

  return (
    <View style={styles.miniWrap}>
      <MuscleBodyDiagram
        view="front"
        recoveryMap={miniMap}
        compact
        showHudCallout={false}
        width={34}
        height={62}
      />
      <MuscleBodyDiagram
        view="back"
        recoveryMap={miniMap}
        compact
        showHudCallout={false}
        width={34}
        height={62}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    borderRadius: 8,
    backgroundColor: '#050C17',
    borderWidth: 1,
    borderColor: '#0EA5E9',
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
});
