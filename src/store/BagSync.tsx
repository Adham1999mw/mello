import { useEffect } from "react";
import { bagActions, parseSavedBag } from "./bagSlice";
import { useAppDispatch, useAppStore } from "./hooks";

// Keeps the bag in the browser (localStorage), so it is still there on the next visit:
// reads it once on load, saves it after every change, and picks up changes made in another tab.
// Mounted once in StoreProvider. Private mode (no storage) still works, the bag just isn't kept.
export const BAG_STORAGE_KEY = "needle:bag";

export default function BagSync() {
  const dispatch = useAppDispatch();
  const store = useAppStore();

  useEffect(() => {
    const read = () => {
      try {
        return parseSavedBag(localStorage.getItem(BAG_STORAGE_KEY));
      } catch {
        return [];
      }
    };
    dispatch(bagActions.hydrated(read()));

    let saved = store.getState().bag.lines;
    const unsubscribe = store.subscribe(() => {
      const { lines, status } = store.getState().bag;
      if (status !== "ready" || lines === saved) return;
      saved = lines;
      try {
        localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(lines));
      } catch {
        // Storage full or blocked: keep the bag for this visit only.
      }
    });

    const onStorage = (event: StorageEvent) => {
      if (event.key !== BAG_STORAGE_KEY) return;
      const lines = parseSavedBag(event.newValue);
      saved = lines; // came from storage: no need to write it back
      dispatch(bagActions.hydrated(lines));
    };
    window.addEventListener("storage", onStorage);

    return () => {
      unsubscribe();
      window.removeEventListener("storage", onStorage);
    };
  }, [dispatch, store]);

  return null;
}
