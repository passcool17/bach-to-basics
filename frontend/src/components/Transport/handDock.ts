let transportDock: HTMLElement | null = null;
let focusDock: HTMLElement | null = null;
const dockListeners = new Set<() => void>();
const notifyDock = () => dockListeners.forEach((l) => l());
export const setTransportHandDock = (el: HTMLElement | null) => {
  transportDock = el;
  notifyDock();
};
export const setFocusHandDock = (el: HTMLElement | null) => {
  focusDock = el;
  notifyDock();
};
export const subscribeDock = (l: () => void) => {
  dockListeners.add(l);
  return () => {
    dockListeners.delete(l);
  };
};
export const getDock = () => focusDock ?? transportDock;
