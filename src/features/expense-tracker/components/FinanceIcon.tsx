import {
  BarChart3,
  Briefcase,
  Building,
  Car,
  Coffee,
  Coins,
  CreditCard,
  DollarSign,
  Dumbbell,
  Film,
  Gem,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Music,
  PawPrint,
  PiggyBank,
  Plane,
  Repeat,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
} from 'lucide-react-native';
import React from 'react';

import type { FinanceIconName } from '../types/finance';

export function FinanceIcon({
  name,
  size = 18,
  color = '#7f56d9',
}: {
  name: FinanceIconName;
  size?: number;
  color?: string;
}) {
  switch (name) {
    case 'landmark':
      return <Landmark size={size} color={color} />;
    case 'wallet':
      return <Wallet size={size} color={color} />;
    case 'credit-card':
      return <CreditCard size={size} color={color} />;
    case 'smartphone':
      return <Smartphone size={size} color={color} />;
    case 'trending-up':
      return <TrendingUp size={size} color={color} />;
    case 'bar-chart':
      return <BarChart3 size={size} color={color} />;
    case 'coins':
      return <Coins size={size} color={color} />;
    case 'building':
      return <Building size={size} color={color} />;
    case 'gem':
      return <Gem size={size} color={color} />;
    case 'utensils':
      return <Utensils size={size} color={color} />;
    case 'coffee':
      return <Coffee size={size} color={color} />;
    case 'car':
      return <Car size={size} color={color} />;
    case 'plane':
      return <Plane size={size} color={color} />;
    case 'home':
      return <Home size={size} color={color} />;
    case 'shopping-bag':
      return <ShoppingBag size={size} color={color} />;
    case 'heart-pulse':
      return <HeartPulse size={size} color={color} />;
    case 'dumbbell':
      return <Dumbbell size={size} color={color} />;
    case 'film':
      return <Film size={size} color={color} />;
    case 'music':
      return <Music size={size} color={color} />;
    case 'repeat':
      return <Repeat size={size} color={color} />;
    case 'briefcase':
      return <Briefcase size={size} color={color} />;
    case 'graduation-cap':
      return <GraduationCap size={size} color={color} />;
    case 'gift':
      return <Gift size={size} color={color} />;
    case 'paw-print':
      return <PawPrint size={size} color={color} />;
    case 'sparkles':
      return <Sparkles size={size} color={color} />;
    case 'dollar-sign':
      return <DollarSign size={size} color={color} />;
    case 'piggy-bank':
      return <PiggyBank size={size} color={color} />;
    case 'tag':
    default:
      return <Tag size={size} color={color} />;
  }
}
