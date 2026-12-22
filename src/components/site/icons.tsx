import { Bath, BedDouble, Car, Coffee, Dices, Droplets, Flame, Laptop, ShieldCheck, Snowflake, Sparkles, Trees, Tv, Utensils, Wifi, Zap, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  wifi: Wifi, bed: BedDouble, snowflake: Snowflake, tv: Tv, car: Car, utensils: Utensils, sparkles: Sparkles, zap: Zap, trees: Trees, dices: Dices, flame: Flame,
  droplets: Droplets, laptop: Laptop, shield: ShieldCheck, bath: Bath, coffee: Coffee,
};
export function AmenityIcon({ name, size = 26 }: { name: string; size?: number }) {
  const Icon = ICONS[name] ?? Sparkles;
  return <Icon size={size} strokeWidth={1.15} aria-hidden />;
}
