import type { ClubIdentity } from "./clubLogos";

// The colour a club's player cards are painted in. Taken from the club logo's
// dominant colour and brought into one brightness band; a club whose logo is a
// black or white mark has its kit colour here, or none (the neutral card).
const CLUB_COLORS: Readonly<Record<string, string>> = {
  AL: "#c32d2d",
  BFX: "#d7b209",
  BLG: "#20cbf3",
  BNK: "#d7b209",
  BRO: "#14cd73",
  C9: "#0aaae5",
  CFO: "#debd31",
  DCG: "#0e67d2",
  DFM: "#0a58f3",
  DIG: "#f5c70a",
  DK: "#16cab7",
  DN: "#0b50ee",
  DNS: "#0b50ee",
  DRX: "#235df0",
  DSG: "#f69d1e",
  FLY: "#09d779",
  FNC: "#f55c0a",
  FX: "#dd1d5a",
  GAM: "#f5ba18",
  GEN: "#cea146",
  GZ: "#8add2a",
  GX: "#307fe2",
  HLE: "#f37320",
  JDG: "#cd1733",
  KC: "#0adff5",
  KRX: "#235df0",
  KT: "#f51512",
  LEV: "#2fa5e4",
  LGD: "#0f5cd2",
  LNG: "#1944c7",
  LOS: "#f04c23",
  LOUD: "#1cf50a",
  LYON: "#ce8c46",
  MKOI: "#2b89e9",
  NAVI: "#e9d90a",
  NIP: "#d1f50a",
  NS: "#e21d24",
  PAIN: "#d91e2e",
  PNG: "#d91e2e",
  RED: "#b72937",
  SEN: "#d70940",
  SHFT: "#743ecc",
  SHG: "#e8bc0a",
  SR: "#99eb00",
  T1: "#db0931",
  TES: "#f6371e",
  TH: "#d09e11",
  TL: "#001538",
  TLAW: "#001538",
  TT: "#1dcfec",
  VIT: "#f5f50a",
  VKS: "#7231e2",
  WBG: "#e0091a",
  WE: "#e51b20",
};

/** Free agents, custom clubs and black-and-white brands (EDG, FUR, G2, IG, MVK, SK, TSW). */
export const NEUTRAL_CARD_COLOR = "#7d8a9c";

export function getClubColor(club?: ClubIdentity | null): string {
  if (!club) return NEUTRAL_CARD_COLOR;
  const code = (club.clubCode || club.code).trim().toUpperCase();
  return Object.hasOwn(CLUB_COLORS, code) ? CLUB_COLORS[code] : NEUTRAL_CARD_COLOR;
}
