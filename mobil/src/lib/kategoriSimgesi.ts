import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ComponentProps } from "react";

type Simge = ComponentProps<typeof MaterialCommunityIcons>["name"];

// Backend'in iconKey değerlerini MaterialCommunityIcons adlarına çevirir.
const harita: Record<string, Simge> = {
  wrench: "wrench-outline",
  cog: "cog-play-outline",
  zap: "flash-outline",
  droplets: "water-outline",
  wind: "weather-windy",
  sun: "white-balance-sunny",
  sparkles: "shimmer",
  "life-buoy": "lifebuoy",
  "user-round": "account-outline",
  ellipsis: "dots-horizontal",
};

export const kategoriSimgesi = (anahtar: string): Simge => harita[anahtar] ?? "wrench-outline";
