import {
  Backpack, Check, Feather, Fuel, Gauge, Link2, Package, Settings, Shield, Truck, Users, Wind, Zap,
} from 'lucide-react'

/** Iconos que se pueden elegir en Admin → Trike pages (nombre guardado → componente). */
export const TRIKE_ICONS = {
  Package, Zap, Shield, Gauge, Fuel, Users, Link: Link2, Settings, Truck, Backpack, Wind, Feather, Check,
}

export function trikeIcon(name) {
  return TRIKE_ICONS[name] || Package
}
