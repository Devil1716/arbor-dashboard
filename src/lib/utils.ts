import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatTelemetryAge(timestamp: number | null, now: number): string {
  if (!timestamp) return "No data"
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000))
  if (seconds < 2) return "Just now"
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  return `${Math.floor(minutes / 60)}h ago`
}

export const DEMO_VIDEO_URL = "demo://feed"

export function isDemoVideoUrl(url: string | null | undefined): boolean {
  return !!url && url.startsWith("demo://")
}
