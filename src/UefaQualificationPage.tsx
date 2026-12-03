import { useMemo, useState } from "react";
import type { WorldState } from "./domain/types";
import { ASSOCIATION_BY_ID } from "./data/associations";
import {
  UEFA_ACCESS_LIST_2027_28, UEFA_ACCESS_LIST_BASIS, UEFA_ACCESS_LIST_NOTES,
  UEFA_ACCESS_LIST_SEASON, UEFA_ACCESS_LIST_SOURCE
} from "./data/uefaAccessList2027_28";

interface UefaQualificationPageProps {
  world: WorldState;
  onRefresh: () => void;
}

const COMPETITION_LABELS = {
  ucl: "Champions League",
  uel: "Europa League",
  uecl: "Conference League"
} as const;

function stageLabel(stage: string, round?: string): string {
  if (stage === "league-phase") return "League phase";
  if (stage === "play-offs") return "Play-off round";
  return round ? `Qualifying · ${round}` : "Qualifying phase";
}

function pathLabel(path: string): string {
  return path === "champions" ? "Champions Path" : path === "league" ? "League Path" : "Main Path";
}

function selectorLabel(selector: string): string {
  if (selector === "cup-winner") return "Domestic cup winner";
  if (selector === "cup-winner-replacement") return "Cup-place replacement";
  return "League position";
}

export default function UefaQualificationPage({ world, onRefresh }: UefaQualificationPageProps) {
  const [filter, setFilter] = useState<"all" | "ucl" | "uel" | "uecl">("all");
  const records = world.uefaQualifications ?? [];
  const seasonRecords = useMemo(() =>
    records.filter((record) => record.season === UEFA_ACCESS_LIST_SEASON)
      .sort((a, b) => a.associationRank - b.associationRank ||
        (a.competition === b.competition ? (a.domesticPosition ?? 99) - (b.domesticPosition ?? 99) :
          ["ucl", "uel", "uecl"].indexOf(a.competition) - ["ucl", "uel", "uecl"].indexOf(b.competition))),
    [records]
  );
  const visibleRecords = filter === "all" ? seasonRecords : seasonRecords.filter((record) => record.competition === filter);
  const ucl = seasonRecords.filter((record) => record.competition === "ucl").length;
  const uel = seasonRecords.filter((record) => record.competition === "uel").length;
  const uecl = seasonRecords.filter((record) => record.competition === "uecl").length;
  const updatedAssociations = new Set(seasonRecords.map((record) => record.associationId)).size;
  const baseClubs = UEFA_ACCESS_LIST_2027_28.reduce((sum, row) =>
    sum + row.uclLeaguePhase + row.uclQualifying + row.uelLeaguePhase + row.uelQualifying + row.ueclPlayOffs + row.ueclQualifying, 0
  );

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">EUROPEAN FOOTBALL · CONTINENTAL QUALIFICATION</div>
        <h1>UEFA qualification.</h1>
        <p>Domestic league finishers and national cup winners are assigned to the 2027/28 base access list once their association's season is complete. Entry rounds and paths follow the published base allocation; titleholder and European Performance Spot adjustments remain separate.</p>
      </div>
      <button className="secondary-button small-button" onClick={onRefresh}>↻ Refresh completed seasons</button>
    </div>

    <div className="data-disclaimer uefa-access-notice">
      **2027/28 base allocation · provisional**
      <span>Based on the five-season association ranking at the end of 2025/26. UEFA Circular Letter No. 54/2026 published the base access list on 9 September 2026. The remaining 2026/27 titleholder places and two European Performance Spots can change the final list.</span>
      <a href="https://www.uefa.com/news-media/documents/circular-letters/" target="_blank" rel="noreferrer">UEFA circular letters ↗</a>
      <a href={UEFA_ACCESS_LIST_SOURCE} target="_blank" rel="noreferrer">Detailed 2027/28 base access list ↗</a>
    </div>

    <div className="metric-grid">
      <div className="metric-card"><div className="metric-top"><span>BASE ACCESS PLACES</span><i>◎</i></div><strong>{baseClubs}</strong><small>Across all 55 associations</small></div>
      <div className="metric-card"><div className="metric-top"><span>ASSOCIATIONS RESOLVED</span><i>⌖</i></div><strong>{updatedAssociations}</strong><small>Domestic seasons completed and loaded</small></div>
      <div className="metric-card"><div className="metric-top"><span>CHAMPIONS LEAGUE</span><i>✦</i></div><strong>{ucl}</strong><small>Assigned 2027/28 entrants</small></div>
      <div className="metric-card"><div className="metric-top"><span>EUROPA / CONFERENCE</span><i>↗</i></div><strong>{uel} / {uecl}</strong><small>Assigned 2027/28 entrants</small></div>
    </div>

    <section className="panel uefa-qualification-panel">
      <div className="panel-head">
        <div><div className="eyebrow">ASSIGNED DOMESTIC PLACES · {UEFA_ACCESS_LIST_SEASON}</div><h2>Clubs currently in line for Europe</h2></div>
        <div className="uefa-filter">
          <select value={filter} onChange={(event) => setFilter(event.target.value as typeof filter)} aria-label="Filter UEFA competition">
            <option value="all">All competitions</option>
            <option value="ucl">Champions League</option>
            <option value="uel">Europa League</option>
            <option value="uecl">Conference League</option>
          </select>
        </div>
      </div>
      {visibleRecords.length === 0 ? <div className="empty-state">
        No {filter === "all" ? "domestic UEFA places" : COMPETITION_LABELS[filter]} have been assigned yet. Finish the top division (and the domestic cup where its winner takes a place), then use “Refresh completed seasons”.
      </div> : <div className="table-wrap">
        <table className="league-table uefa-qualification-table">
          <thead><tr><th>RANK</th><th>ASSOCIATION</th><th>CLUB</th><th>COMPETITION</th><th>ENTRY</th><th>PATH</th><th>QUALIFIES VIA</th></tr></thead>
          <tbody>{visibleRecords.map((record) => {
            const club = world.clubs.find((item) => item.id === record.clubId);
            const country = ASSOCIATION_BY_ID[record.associationId]?.name ?? record.associationId;
            return <tr key={record.id}>
              <td>{record.associationRank}</td>
              <td>{country}</td>
              <td className="club-cell">{club?.name ?? record.clubId}</td>
              <td>{COMPETITION_LABELS[record.competition]}</td>
              <td>{stageLabel(record.entryStage, record.entryRound)}</td>
              <td>{pathLabel(record.path)}</td>
              <td>{selectorLabel(record.sourceSelector)}{record.domesticPosition ? ` · ${record.domesticPosition}` : ""}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
      <div className="uefa-panel-foot">
        <span>{seasonRecords.length} assigned places · {updatedAssociations} associations</span>
        <span>All assignments are marked provisional until final UEFA admission and rebalancing.</span>
      </div>
    </section>

    <section className="panel uefa-base-panel">
      <div className="panel-head">
        <div><div className="eyebrow">COEFFICIENT ACCESS LIST</div><h2>Base places by association</h2></div>
        <span className="count-badge">{UEFA_ACCESS_LIST_2027_28.length} associations</span>
      </div>
      <div className="table-wrap">
        <table className="league-table">
          <thead><tr><th>RANK</th><th>ASSOCIATION</th><th>UCL</th><th>UEL</th><th>UECL</th><th>TOTAL</th></tr></thead>
          <tbody>{UEFA_ACCESS_LIST_2027_28.map((row) => {
            const name = ASSOCIATION_BY_ID[row.associationId]?.name ?? row.associationId;
            const directUcl = row.uclLeaguePhase, uclQual = row.uclQualifying;
            const directUel = row.uelLeaguePhase, uelQual = row.uelQualifying;
            const uecl = row.ueclPlayOffs + row.ueclQualifying;
            const total = directUcl + uclQual + directUel + uelQual + uecl;
            return <tr key={row.associationId}>
              <td>{row.rank}</td><td>{name}</td>
              <td>{directUcl ? `${directUcl} LP` : ""}{directUcl && uclQual ? " + " : ""}{uclQual ? `${uclQual} Q` : ""}{!directUcl && !uclQual ? "—" : ""}</td>
              <td>{directUel ? `${directUel} LP` : ""}{directUel && uelQual ? " + " : ""}{uelQual ? `${uelQual} Q` : ""}{!directUel && !uelQual ? "—" : ""}</td>
              <td>{row.ueclPlayOffs ? `${row.ueclPlayOffs} PO` : ""}{row.ueclPlayOffs && row.ueclQualifying ? " + " : ""}{row.ueclQualifying ? `${row.ueclQualifying} Q` : ""}{!uecl ? "—" : ""}</td>
              <td>{total}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <p className="source-note">Basis: {UEFA_ACCESS_LIST_BASIS}. Source: <a href={UEFA_ACCESS_LIST_SOURCE} target="_blank" rel="noreferrer">2027/28 base access list ↗</a>. LP = league phase, PO = play-off round, Q = qualifying place. This totals the base allocations; final 2027/28 entrants may change through titleholder and performance-spot rebalancing.</p>
    </section>
    <div className="data-disclaimer">
      {UEFA_ACCESS_LIST_NOTES.map((note) => <p key={note}>{note}</p>)}
      <p>National cups and UEFA qualifying tie progression beyond the Liechtenstein Cup are not yet complete. The resolver assigns domestic access places only; UEFA draw pots, two-leg tie winners and titleholder/EPS rebalancing remain outstanding.</p>
    </div>
  </>;
}
