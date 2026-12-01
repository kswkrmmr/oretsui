"use client";

import { useEffect, useState } from "react";
import {
  addWalk,
  loadWalks,
  removeWalk,
  type SavedWalk,
} from "@/lib/walk-history";

/**
 * 散歩の記録（#99）。スマホの中に保存する。
 * サーバーで描画するときは localStorage がないので、画面を出したあとに読み出す
 */
export function useWalkHistory() {
  const [walks, setWalks] = useState<SavedWalk[]>([]);
  useEffect(() => {
    setWalks(loadWalks());
  }, []);
  return {
    walks,
    add: (walk: SavedWalk) => setWalks(addWalk(walk)),
    remove: (id: string) => setWalks(removeWalk(id)),
  };
}
