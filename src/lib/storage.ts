import { getTodayLocalDateString } from "./dateFormat";
import type { SavedPlant } from "./types";

const PLANTS_STORAGE_KEY = "pattaaura_saved_plants_v1";

function createPlantId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `plant-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function writeSavedPlants(plants: SavedPlant[]): boolean {
  try {
    window.localStorage.setItem(PLANTS_STORAGE_KEY, JSON.stringify(plants));
    return true;
  } catch {
    return false;
  }
}

export function getSavedPlants(): SavedPlant[] {
  try {
    const raw = window.localStorage.getItem(PLANTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedPlant =>
        Boolean(item && typeof item === "object" && typeof (item as SavedPlant).id === "string")
    );
  } catch {
    return [];
  }
}

export interface NewPlantInput {
  plantName: string;
  city: string;
  latitude: number;
  longitude: number;
  wateringIntervalDays: number;
  lastWateredDate?: string | null;
}

export function addSavedPlant(input: NewPlantInput): SavedPlant[] {
  const existing = getSavedPlants();
  const nextPlant: SavedPlant = {
    id: createPlantId(),
    plantName: input.plantName,
    city: input.city,
    latitude: input.latitude,
    longitude: input.longitude,
    wateringIntervalDays: input.wateringIntervalDays,
    lastWateredDate: input.lastWateredDate ?? null,
    createdAt: new Date().toISOString(),
  };
  const updated = [nextPlant, ...existing];
  writeSavedPlants(updated);
  return updated;
}

export function markPlantWateredToday(plantId: string): SavedPlant[] {
  const today = getTodayLocalDateString();
  const updated = getSavedPlants().map((plant) =>
    plant.id === plantId ? { ...plant, lastWateredDate: today } : plant
  );
  writeSavedPlants(updated);
  return updated;
}

export function removeSavedPlant(plantId: string): SavedPlant[] {
  const updated = getSavedPlants().filter((plant) => plant.id !== plantId);
  writeSavedPlants(updated);
  return updated;
}
