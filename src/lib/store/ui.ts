"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ID } from "@/lib/types";

export type ModalKind = "enquiry" | "customer" | "task" | "visit" | "supplier" | "material" | "message" | "procurement" | "document";
export interface ModalState { kind: ModalKind; id?: ID; ctx?: Record<string, string | undefined> }
interface UIState {
  sidebarCollapsed: boolean; mobileNav: boolean; searchOpen: boolean; modal: ModalState | null;
  set: (p: Partial<Omit<UIState, "set">>) => void;
}
export const useUI = create<UIState>()(
  persist((set) => ({ sidebarCollapsed: false, mobileNav: false, searchOpen: false, modal: null, set: (p) => set(p) }), { name: "bm-ui", partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed }) }),
);
export const openModal = (kind: ModalKind, id?: ID, ctx?: ModalState["ctx"]) => useUI.getState().set({ modal: { kind, id, ctx } });
