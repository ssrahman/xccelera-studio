"use client";
/* View state that is not product data: open overlays, collapsed panels, signed-in flag. */
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

interface UI {
  palette: boolean;
  paletteSeed: string;
  shortcuts: boolean;
  sidebar: boolean;
  navDrawer: boolean;
  inspector: boolean;
  signedOut: boolean;
  openPalette: (seed?: string) => void;
  closePalette: () => void;
  setShortcuts: (v: boolean) => void;
  setSidebar: (v: boolean) => void;
  setNavDrawer: (v: boolean) => void;
  setInspector: (v: boolean) => void;
  setSignedOut: (v: boolean) => void;
}

const Ctx = createContext<UI | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const [palette, setPalette] = useState(false);
  const [paletteSeed, setSeed] = useState("");
  const [shortcuts, setShortcuts] = useState(false);
  const [sidebar, setSidebar] = useState(true);
  const [navDrawer, setNavDrawer] = useState(false);
  const [inspector, setInspector] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const value = useMemo<UI>(
    () => ({
      palette,
      paletteSeed,
      shortcuts,
      sidebar,
      navDrawer,
      inspector,
      signedOut,
      openPalette: (seed = "") => {
        setSeed(seed);
        setPalette(true);
      },
      closePalette: () => setPalette(false),
      setShortcuts,
      setSidebar,
      setNavDrawer,
      setInspector,
      setSignedOut,
    }),
    [palette, paletteSeed, shortcuts, sidebar, navDrawer, inspector, signedOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUI() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useUI outside UIProvider");
  return v;
}
