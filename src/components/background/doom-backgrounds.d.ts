export type DoomBackgroundOptions = {
  variant?: "sanctum" | "aether";
  /** brightness, 1 is the default; 0.7 is quieter */
  intensity?: number;
  /** where the light sits in "sanctum": 0 left, 1 right */
  lightX?: number;
  floor?: number;
  embers?: boolean;
};
export function mountDoomBackground(host: HTMLElement, options?: DoomBackgroundOptions): () => void;
