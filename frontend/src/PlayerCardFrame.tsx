import { useState, type CSSProperties } from "react";
import { getClubColor } from "./clubColors";
import {
  getClubLogoUrl,
  needsLightClubLogoBackground,
  type ClubIdentity,
} from "./clubLogos";
import type { Position } from "./types";
import "./PlayerCardFrame.css";

const POSITION_SHORT: Record<Position, string> = {
  TOP: "TOP",
  JUNGLE: "JGL",
  MID: "MID",
  ADC: "ADC",
  SUPPORT: "SUP",
};

/**
 * The frame every ordinary player card shares: rating and position on the
 * left, the player's photo on the right, the name plate and club emblem below,
 * painted in the club's colour or a legend season's silver and navy. Complete artwork is drawn by
 * `PlayerCardArtwork` instead and never goes through this frame.
 */
export default function PlayerCardFrame({
  card,
  overall,
  position,
  club,
  reduced = false,
  legendSeason,
}: {
  card: {
    imageUrl: string | null;
    mainPosition?: Position;
    player: { nickname: string; nationality?: string };
  };
  overall: number | null;
  /** The position the player is shown in; the card's main position if omitted. */
  position?: Position;
  /** The club whose colour and emblem the card wears; none for a free agent. */
  club?: ClubIdentity | null;
  /** The rating is lowered by an unfamiliar position. */
  reduced?: boolean;
  legendSeason?: number;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const photo =
    card.imageUrl && failed !== card.imageUrl ? card.imageUrl : null;
  // A club without a code (a free agent, an unfinished record) wears the neutral card.
  const wearer = club && (club.clubCode || club.code) ? club : null;
  const logo = wearer ? getClubLogoUrl(wearer) : null;
  const shownPosition = position ?? card.mainPosition;
  return (
    <span
      className={legendSeason == null ? "card-frame" : "card-frame card-frame--legend"}
      style={{ "--team": getClubColor(wearer) } as CSSProperties}
    >
      <span className="card-frame-rim" aria-hidden="true" />
      <span className="card-frame-face">
        <span className="card-frame-light" aria-hidden="true" />
        {photo ? (
          <img
            className="card-frame-photo"
            src={photo}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => setFailed(card.imageUrl)}
          />
        ) : (
          <svg
            className="card-frame-photo card-frame-silhouette"
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMin slice"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="50" cy="33" r="17" />
            <path d="M12 104c1-28 16-43 38-43s37 15 38 43z" />
          </svg>
        )}
        <span className="card-frame-rating">
          <strong
            className={`${overall !== null && overall >= 100 ? "three-digits" : ""}${reduced ? " is-reduced" : ""}`}
            aria-label={overall === null ? "OVR 기록 없음" : `OVR ${overall}`}
          >
            <span className="live-position-number" key={overall}>
              {overall ?? "—"}
            </span>
          </strong>
          {shownPosition && <em>{POSITION_SHORT[shownPosition]}</em>}
          {card.player.nationality && <small>{card.player.nationality}</small>}
        </span>
        <span className="card-frame-plate">
          <strong className="card-frame-name">{card.player.nickname}</strong>
          {legendSeason != null && <span className="card-frame-season">{legendSeason} SEASON</span>}
          {logo && (
            <span
              className={`card-frame-emblem${needsLightClubLogoBackground(logo) ? " is-light" : ""}`}
              aria-hidden="true"
            >
              <img src={logo} alt="" draggable={false} />
            </span>
          )}
        </span>
      </span>
    </span>
  );
}
