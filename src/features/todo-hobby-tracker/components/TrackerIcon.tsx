import {
  BookOpen,
  Briefcase,
  Camera,
  Code2,
  Compass,
  Folder,
  Gamepad2,
  Inbox,
  Music,
  Palette,
  Sparkles,
  Sprout,
  Target,
  User,
} from 'lucide-react-native';
import React from 'react';

import type { TrackerIconName } from '../types/tracker';

interface TrackerIconProps {
  name: TrackerIconName;
  size?: number;
  color?: string;
}

export function TrackerIcon({
  name,
  size = 16,
  color = '#667085',
}: TrackerIconProps) {
  switch (name) {
    case 'inbox':
      return <Inbox size={size} color={color} />;
    case 'user':
      return <User size={size} color={color} />;
    case 'briefcase':
      return <Briefcase size={size} color={color} />;
    case 'folder':
      return <Folder size={size} color={color} />;
    case 'book':
      return <BookOpen size={size} color={color} />;
    case 'music':
      return <Music size={size} color={color} />;
    case 'palette':
      return <Palette size={size} color={color} />;
    case 'camera':
      return <Camera size={size} color={color} />;
    case 'sprout':
      return <Sprout size={size} color={color} />;
    case 'gamepad':
      return <Gamepad2 size={size} color={color} />;
    case 'code':
      return <Code2 size={size} color={color} />;
    case 'sparkles':
      return <Sparkles size={size} color={color} />;
    case 'target':
      return <Target size={size} color={color} />;
    case 'compass':
      return <Compass size={size} color={color} />;
    default:
      return <Target size={size} color={color} />;
  }
}
