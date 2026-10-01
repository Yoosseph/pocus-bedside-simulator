/**
 * App state (Zustand, vanilla store). The 3D engine subscribes to it imperatively; React
 * panels read it with useApp(). Nothing here changes per frame.
 */
import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import type { RegionId } from '../anatomy/regions';
import type { GroupId } from '../anatomy/manifest';

export type Sex = 'male' | 'female';
export type LayerId = 'skin' | 'skeleton' | 'organs';

export interface AppState {
  sex: Sex;
  /** null = the bedside overview */
  region: RegionId | null;
  hoverRegion: RegionId | null;
  layers: Record<LayerId, boolean>;
  /** asset groups that have finished loading */
  loaded: Partial<Record<GroupId, boolean>>;
  /** what is loading now (null when idle) */
  loading: { label: string; progress: number } | null;
  error: string | null;
  /** the scene has its bed and body and has drawn a frame */
  ready: boolean;
  /** small screens: is the systems sheet open */
  systemsOpen: boolean;
}

export const initialState: AppState = {
  sex: 'male',
  region: null,
  hoverRegion: null,
  layers: { skin: true, skeleton: false, organs: false },
  loaded: {},
  loading: null,
  error: null,
  ready: false,
  systemsOpen: false,
};

export const store = createStore<AppState>()(() => ({ ...initialState }));
export const getState = store.getState;
export const setState = store.setState;

export function useApp<T>(select: (s: AppState) => T): T {
  return useStore(store, select);
}

export const actions = {
  selectRegion(id: RegionId) {
    setState({ region: id, systemsOpen: false });
  },
  bedside() {
    setState({ region: null });
  },
  toggleLayer(id: LayerId) {
    const layers = { ...getState().layers, [id]: !getState().layers[id] };
    setState({ layers });
  },
  setLayer(id: LayerId, on: boolean) {
    setState({ layers: { ...getState().layers, [id]: on } });
  },
  setHover(id: RegionId | null) {
    if (getState().hoverRegion !== id) setState({ hoverRegion: id });
  },
  toggleSystems() {
    setState({ systemsOpen: !getState().systemsOpen });
  },
};
