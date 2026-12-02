import { useMemo, useState } from "react";
import { ASSOCIATIONS, ASSOCIATION_BY_ID } from "./data/associations";
import topFlightCatalog from "../data/catalog/top-flight-rosters-2026.json";
import lowerDivisionCatalog from "../data/catalog/lower-division-rosters-2026.json";
import liechtensteinCupCatalog from "../data/catalog/liechtenstein-cup-2026-27.json";

type CatalogClub = { id: string; name: string };
type DivisionEntry = {
  associationId: string;
  season: string;
  tier: number;
  expectedTeams: number;
  actualTeams: number;
  status: string;
  sourceUrl: string;
  verificationSourceUrl?: string;
  calendarType?: string;
  competition?: string;
  name?: string;
  clubs: CatalogClub[];
};
type CupCatalog = {
  associationId: string;
  association: string;
  season: string;
  name: string;
  entrantCount: number;
  sourceVerification: string;
  sourceUrl: string;
  winnerQualification: { competition: string; stage: string; season: string; sourceUrl: string };
  stages: Array<{ stage: string; dates?: string[]; dateStatus?: string; note?: string }>;
  entrants: string[];
  rulesNotes: string[];
};

const topEntries = topFlightCatalog.entries as DivisionEntry[];
const lowerEntries = lowerDivisionCatalog.entries as DivisionEntry[];
const cup = liechtensteinCupCatalog as CupCatalog;
const topClubCount = topEntries.reduce((total, entry) => total + entry.clubs.length, 0);
const lowerClubCount = lowerEntries.reduce((total, entry) => total + entry.clubs.length, 0);

function competitionName(entry: DivisionEntry): string {
  return entry.competition ?? entry.name ?? "Unnamed competition";
}
function statusLabel(status: string): string {
  if (status.startsWith("official")) return "Official source";
  if (status.startsWith("secondary")) return "Cross-checked";
  if (status.includes("provisional")) return "Provisional";
  return status.replaceAll("-", " ");
}
function statusClass(status: string): string {
  if (status.startsWith("official")) return "database-status official";
  if (status.startsWith("secondary")) return "database-status cross-checked";
  return "database-status provisional";
}

export default function DatabasePage() {
  const [associationId, setAssociationId] = useState("all");
  const [search, setSearch] = useState("");
  const [includeLower, setIncludeLower] = useState(false);
  const query = search.trim().toLocaleLowerCase();

  const matchingEntries = useMemo(() => {
    const candidates = [...topEntries, ...(includeLower ? lowerEntries : [])];
    return candidates.filter((entry) => {
      if (associationId !== "all" && entry.associationId !== associationId) return false;
      if (!query) return true;
      const associationName = ASSOCIATION_BY_ID[entry.associationId]?.name ?? entry.associationId;
      const divisionMatches = (competitionName(entry) + " " + associationName).toLocaleLowerCase().includes(query);
      const hasClubMatch = entry.clubs.some((club) => club.name.toLocaleLowerCase().includes(query));
      return divisionMatches || hasClubMatch;
    }).sort((a, b) =>
      a.associationId.localeCompare(b.associationId) || a.tier - b.tier || competitionName(a).localeCompare(competitionName(b))
    );
  }, [associationId, includeLower, query]);

  const isLiechtenstein = associationId === "liechtenstein";
  const showFullRosters = associationId !== "all" || query.length > 0;
  const matchingClubCount = matchingEntries.reduce((total, entry) => {
    if (!query) return total + entry.clubs.length;
    const associationName = ASSOCIATION_BY_ID[entry.associationId]?.name ?? entry.associationId;
    const divisionMatches = (competitionName(entry) + " " + associationName).toLocaleLowerCase().includes(query);
    return total + (divisionMatches ? entry.clubs.length : entry.clubs.filter((club) => club.name.toLocaleLowerCase().includes(query)).length);
  }, 0);

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">EUROPEAN FOOTBALL · REAL CLUB CATALOG</div>
        <h1>Club database.</h1>
        <p>Browse the sourced 2026 and 2026/27 competition rosters. Calendar-year leagues stay labelled separately from autumn-to-spring leagues, and provisional source status is visible on every division.</p>
      </div>
    </div>

    <div className="metric-grid">
      <div className="metric-card"><div className="metric-top"><span>TOP-FLIGHT CLUBS</span><i>◎</i></div><strong>{topClubCount.toLocaleString("en-GB")}</strong><small>Across {topEntries.length} associations</small></div>
      <div className="metric-card"><div className="metric-top"><span>LOWER-DIVISION CLUBS</span><i>↧</i></div><strong>{lowerClubCount.toLocaleString("en-GB")}</strong><small>{lowerEntries.length} named division rosters</small></div>
      <div className="metric-card"><div className="metric-top"><span>UEFA ASSOCIATIONS</span><i>⌖</i></div><strong>55</strong><small>54 league systems plus cup-only Liechtenstein</small></div>
      <div className="metric-card"><div className="metric-top"><span>LIECHTENSTEIN CUP</span><i>♜</i></div><strong>{cup.entrantCount}</strong><small>Separate senior and reserve entrants</small></div>
    </div>

    <section className="panel database-panel">
      <div className="panel-head">
        <div><div className="eyebrow">ROSTER EXPLORER</div><h2>Associations and divisions</h2></div>
        <span className="count-badge">{matchingEntries.length} divisions</span>
      </div>
      <div className="database-toolbar">
        <input className="database-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search club, country or competition…" aria-label="Search clubs, countries or competitions" />
        <select value={associationId} onChange={(event) => setAssociationId(event.target.value)} aria-label="Filter by association">
          <option value="all">All associations</option>
          {ASSOCIATIONS.map((association) => <option key={association.id} value={association.id}>{association.name}</option>)}
        </select>
        <label className="database-check"><input type="checkbox" checked={includeLower} onChange={(event) => setIncludeLower(event.target.checked)} /> Include lower divisions</label>
      </div>
      <p className="database-hint">
        {showFullRosters
          ? matchingClubCount.toLocaleString("en-GB") + " clubs in the matching divisions or search results."
          : "Choose an association to expand its club lists, or search for a club by name. Division summaries are shown below."}
      </p>

      {isLiechtenstein ? <>
        <div className="database-cup-head">
          <div><span className="eyebrow">CUP-ONLY ASSOCIATION · {cup.season}</span><h3>{cup.name}</h3></div>
          <span className="database-status official">Official federation schedule</span>
        </div>
        <div className="database-cup-facts">
          <div><strong>{cup.entrantCount}</strong><small>Entrants</small></div>
          <div><strong>{cup.stages.length}</strong><small>Listed stages</small></div>
          <div><strong>UECL</strong><small>Winner's next-season route</small></div>
        </div>
        <div className="database-stage-list">
          {cup.stages.map((stage) => <div className="database-stage" key={stage.stage}>
            <strong>{stage.stage}</strong>
            <span>{stage.dates?.length ? stage.dates.map((date) => new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short" })).join(" · ") : stage.dateStatus ?? stage.note ?? "Date to be announced"}</span>
          </div>)}
        </div>
        <div className="database-club-list">
          {cup.entrants.filter((name) => !query || name.toLocaleLowerCase().includes(query)).map((name) => <span className="database-club" key={name}>{name}</span>)}
        </div>
        {cup.rulesNotes.map((note) => <p className="database-hint" key={note}>{note}</p>)}
        <div className="database-source"><a href={cup.sourceUrl} target="_blank" rel="noreferrer">Official LFV cup schedule ↗</a> · <a href={cup.winnerQualification.sourceUrl} target="_blank" rel="noreferrer">Winner's European qualification ↗</a></div>
      </> : <>
        {matchingEntries.length === 0 && <div className="empty-state">No divisions or clubs matched this filter.</div>}
        <div className="database-division-list">
          {matchingEntries.map((entry) => {
            const name = competitionName(entry);
            const associationName = ASSOCIATION_BY_ID[entry.associationId]?.name ?? entry.associationId;
            const divisionMatches = (name + " " + associationName).toLocaleLowerCase().includes(query);
            const clubsToShow = !query || divisionMatches ? entry.clubs : entry.clubs.filter((club) => club.name.toLocaleLowerCase().includes(query));
            const calendarLabel = entry.calendarType === "calendar-year" ? "Calendar year" : entry.calendarType === "split-season" ? "Autumn–spring" : "Seasonal";
            return <details className="database-division" key={entry.associationId + "-" + entry.tier + "-" + name} open={showFullRosters}>
              <summary>
                <span className="database-division-main">
                  <strong>{name}</strong>
                  <small>{associationName} · Tier {entry.tier} · {entry.season} · {calendarLabel}</small>
                </span>
                <span className={statusClass(entry.status)}>{statusLabel(entry.status)}</span>
                <span className="tier-tag">{entry.clubs.length} clubs</span>
              </summary>
              <div className="database-roster">
                {clubsToShow.map((club) => <span className="database-club" key={club.id}>{club.name}</span>)}
              </div>
              <div className="database-source">
                <a href={entry.sourceUrl} target="_blank" rel="noreferrer">Roster source ↗</a>
                {entry.verificationSourceUrl && entry.verificationSourceUrl !== entry.sourceUrl && <> · <a href={entry.verificationSourceUrl} target="_blank" rel="noreferrer">Independent cross-check ↗</a></>}
              </div>
            </details>;
          })}
        </div>
      </>}
    </section>

    <div className="data-disclaimer">
      Catalogue data remains distinct from verified competition rules. The World Builder can turn selected rosters into a playable provisional draft with separate season calendars, but does not claim to reproduce country-specific formats, splits, cups or promotion/relegation until those rules are sourced and implemented.
    </div>
    <p className="source-note">Roster discovery source: <a href="https://rankings.citizenofnowhere.org/football/world-leagues" target="_blank" rel="noreferrer">Football Leagues of the World ↗</a>. Independent verification links are shown per division where available.</p>
  </>;
}
