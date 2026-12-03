import { useMemo, useState } from "react";
import type { WorldDataPack } from "./domain/types";
import { ASSOCIATIONS } from "./data/associations";
import { DOMESTIC_LEAGUE_FORMATS } from "./data/domesticLeagueFormats";
import { CATALOG_ASSOCIATION_IDS, CATALOG_CUP_ONLY_ASSOCIATION_IDS, createCatalogDataPack, summarizeCatalogSelection } from "./engine/catalogDataPack";

interface WorldBuilderPageProps {
  onCreateWorld: (pack: WorldDataPack) => void;
}

const availableAssociations = ASSOCIATIONS.filter((association) => CATALOG_ASSOCIATION_IDS.includes(association.id) || CATALOG_CUP_ONLY_ASSOCIATION_IDS.includes(association.id));
const allAssociationIds = availableAssociations.map((association) => association.id);

export default function WorldBuilderPage({ onCreateWorld }: WorldBuilderPageProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(allAssociationIds);
  const [includeLower, setIncludeLower] = useState(true);
  const [legs, setLegs] = useState<1 | 2 | 3 | 4>(2);
  const [search, setSearch] = useState("");
  const [acceptedAssumptions, setAcceptedAssumptions] = useState(false);

  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  const formatProfiles = useMemo(() => DOMESTIC_LEAGUE_FORMATS.filter((profile) => selected.has(profile.associationId)), [selected]);
  const visibleAssociations = useMemo(() => availableAssociations.filter((association) =>
    association.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
  ), [search]);
  const options = useMemo(() => ({
    associationIds: selectedIds,
    includeLowerDivisions: includeLower,
    legs
  }), [selectedIds, includeLower, legs]);
  const summary = useMemo(() => summarizeCatalogSelection(options), [options]);
  const pack = useMemo(() => summary.clubCount > 0 ? createCatalogDataPack(options) : null, [options, summary.clubCount]);
  const worldClubCount = pack?.clubs.length ?? summary.clubCount;
  const cupOnlyCount = pack?.clubs.filter((club) => club.cupOnly).length ?? summary.cupOnlyClubCount;
  const countryName = (id: string) => ASSOCIATIONS.find((association) => association.id === id)?.name ?? id;
  const cupLevelLabel = (level: string) => ({
    "complete-format": "Format researched",
    "draw-and-dates": "Dates and draw found",
    "format-partial": "Partial format",
    "competition-confirmed": "Competition confirmed",
    "name-only": "Name only · primary research needed",
    missing: "No cup record"
  } as Record<string, string>)[level] ?? level;

  function toggleAssociation(id: string, checked: boolean) {
    setSelectedIds((current) => checked ? [...current, id] : current.filter((item) => item !== id));
    setAcceptedAssumptions(false);
  }
  function setAll(checked: boolean) {
    setSelectedIds(checked ? allAssociationIds : []);
    setAcceptedAssumptions(false);
  }
  function downloadPack() {
    if (!pack) return;
    const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `footy-universe-data-pack-${pack.season.replace("/", "-")}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return <>
    <div className="page-heading">
      <div>
        <div className="eyebrow">EUROPEAN FOOTBALL · SEASON SETUP</div>
        <h1>Build your world.</h1>
        <p>Turn the sourced club and cup catalogues into a playable 2026/27 draft. Choose the associations and divisions to load, review the explicit schedule assumptions, then create the world or export its data pack.</p>
      </div>
    </div>

    <div className="metric-grid">
      <div className="metric-card"><div className="metric-top"><span>SELECTED ASSOCIATIONS</span><i>◎</i></div><strong>{summary.associationCount}</strong><small>{summary.multiTierAssociationCount} multi-tier · {summary.singleTierAssociationCount} single-tier · {summary.cupOnlyAssociationCount} cup-only · {summary.associationsWithLowerRosters}/{summary.multiTierAssociationCount} have lower rosters ({summary.lowerAssociationsNotYetCatalogued} not yet imported)</small></div>
      <div className="metric-card"><div className="metric-top"><span>LEAGUE DIVISIONS</span><i>▤</i></div><strong>{summary.topFlightCount + summary.lowerDivisionCount}</strong><small>{summary.topFlightCount} top flight · {summary.lowerDivisionCount} lower · {summary.verifiedLeagues} official rosters · {summary.provisionalLeagues} provisional rosters</small></div>
      <div className="metric-card"><div className="metric-top"><span>REAL CLUB IDENTITIES</span><i>♜</i></div><strong>{worldClubCount.toLocaleString("en-GB")}</strong><small>{summary.topFlightClubCount} top flight · {summary.lowerDivisionClubCount} lower · {cupOnlyCount} cup-only</small></div>
      <div className="metric-card"><div className="metric-top"><span>NATIONAL CUPS</span><i>🏆</i></div><strong>{summary.nationalCupCount} / {summary.associationCount}</strong><small>{summary.researchedCupCount} have format research · {summary.incompleteCupCount} still have data gaps</small></div>
    </div>

    <section className="panel builder-panel">
      <div className="panel-head">
        <div><div className="eyebrow">STEP 1 · ASSOCIATION SELECTION</div><h2>Choose the leagues to load</h2></div>
        <span className="count-badge">{selectedIds.length} / {availableAssociations.length} selected</span>
      </div>
      <div className="builder-toolbar">
        <input className="database-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter associations…" aria-label="Filter associations" />
        <div className="builder-quick-actions">
          <button className="small-button secondary-button" onClick={() => setAll(true)}>Select all</button>
          <button className="small-button secondary-button" onClick={() => setAll(false)}>Clear</button>
        </div>
      </div>
      <div className="builder-association-grid">
        {visibleAssociations.map((association) => <label className="builder-association" key={association.id}>
          <input type="checkbox" checked={selected.has(association.id)} onChange={(event) => toggleAssociation(association.id, event.target.checked)} />
          <span>{association.name}</span>
          <small>{association.id === "liechtenstein" ? "Cup only" : association.status === "suspended" ? "Suspended by UEFA" : association.region}</small>
        </label>)}
        {visibleAssociations.length === 0 && <div className="empty-state">No associations match that filter.</div>}
      </div>
      <div className="builder-option-row">
        <label className="database-check builder-toggle">
          <input type="checkbox" checked={includeLower} onChange={(event) => { setIncludeLower(event.target.checked); setAcceptedAssumptions(false); }} />
          Include all 49 currently catalogued lower divisions (900 clubs)
        </label>
        <label className="builder-leg-setting">
          <span>Meetings per opponent</span>
          <select value={legs} onChange={(event) => { setLegs(Number(event.target.value) as 1 | 2 | 3 | 4); setAcceptedAssumptions(false); }}>
            <option value={1}>1 meeting</option>
            <option value={2}>2 meetings (home and away)</option>
            <option value={3}>3 meetings</option>
            <option value={4}>4 meetings</option>
          </select>
        </label>
      </div>
    </section>

    <section className="panel builder-panel">
      <div className="panel-head">
        <div><div className="eyebrow">STEP 2 · FORMAT AND CALENDAR</div><h2>Review the draft rules</h2></div>
        <span className="database-status provisional">Provisional schedule</span>
      </div>
      <div className="builder-format-coverage">
        <div className="eyebrow">FORMAT COVERAGE · EACH SELECTED DIVISION</div>
        <div className="builder-format-coverage-stats">
          <span><strong>{summary.verifiedFormatDivisions}</strong> verified</span>
          <span><strong>{summary.provisionalFormatDivisions}</strong> provisional</span>
          <span><strong>{summary.unprofiledFormatDivisions}</strong> generic baseline</span>
          <span><strong>{summary.formatAuditRows.length}</strong> total</span>
        </div>
        <details className="cup-research-details">
          <summary>Show all {summary.formatAuditRows.length} divisions and their format status</summary>
          <div className="cup-research-list">
            {summary.formatAuditRows.map((row) => <article className="cup-research-row" key={row.associationId + ":" + row.divisionName}>
              <div className="cup-research-row-head">
                <strong>{row.associationName} — {row.divisionName}</strong>
                <span className={"cup-research-level " + row.status}>{row.status === "unprofiled" ? "Generic baseline" : row.status === "verified" ? "Verified format" : "Provisional format"}</span>
              </div>
              <small>Tier {row.tier} · {row.clubCount} clubs</small>
              {row.sourceUrl && <a href={row.sourceUrl} target="_blank" rel="noreferrer">Format source ↗</a>}
              <ul>{row.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
            </article>)}
          </div>
        </details>
      </div>
      <div className="builder-assumptions">
        <div><strong>League format</strong><span>{summary.verifiedFormatDivisions} divisions have verified profiles, {summary.provisionalFormatDivisions} have provisional profiles, and {summary.unprofiledFormatDivisions} use the selected {legs}-meeting round-robin baseline. The selector only changes unprofiled divisions.</span></div>
        <div><strong>Calendar-year divisions</strong><span>Verified calendar-year league profiles use their published dates (for example Norway 14 March–6 December, Finland 4 April–8 November and Sweden 4 April–29 November 2026). Only unprofiled calendar-year leagues use the provisional 1 March–30 November window.</span></div>
        <div><strong>Autumn–spring divisions</strong><span>Verified profiles use their published dates (for example Ligue 1 21 August 2026–29 May 2027 and Primeira Liga 9 August 2026–16 May 2027). Only unprofiled autumn–spring divisions use the provisional 1 August 2026–31 May 2027 window; lower divisions inherit their association's calendar where no separate one is sourced.</span></div>
        <div><strong>Promotion and relegation</strong><span>Disabled in this generated draft. No promotion, relegation, or playoff places are invented.</span></div>
      </div>
      <div className="builder-cup-coverage">
        <div className="eyebrow">NATIONAL CUP RESEARCH · ALL UEFA ASSOCIATIONS</div>
        <strong>{summary.nationalCupCount} of {summary.associationCount} selected associations have a named national cup record.</strong>
        <span>Cup research levels: {summary.researchedCupCount} have complete-format research, {summary.drawAndDatesCupCount} have draw/date evidence, {summary.partialFormatCupCount} have partial-format evidence, {summary.confirmedCompetitionCupCount} have a confirmed competition identity but incomplete regulations, and {summary.nameOnlyCupCount} are name-only. All {summary.incompleteCupCount} selected cup records still have outstanding data gaps; those labels do not mean all entrants or rounds are loaded. Where the actual club list is unavailable, the cup appears as a research-only record with no invented teams or fixtures.</span>
        <small>{pack?.domesticCompetitions?.length ?? 0} cup competitions/records in this draft. England has both the FA Cup and EFL Cup; other additional league cups and regional cups still need separate cataloguing.</small>
        <details className="cup-research-details">
          <summary>Show all {summary.cupResearchRows.length} national cups, sources and missing data</summary>
          <div className="cup-research-list">
            {summary.cupResearchRows.map((row) => <article className="cup-research-row" key={row.associationId}>
              <div className="cup-research-row-head">
                <strong>{countryName(row.associationId)} — {row.name}</strong>
                <span className={"cup-research-level " + row.level}>{cupLevelLabel(row.level)}</span>
              </div>
              <small>{row.knownEntrants ? row.knownEntrants + " entrants reported" : "Entrant count not confirmed"} · source type: {row.sourceType}</small>
              <p>{row.evidence}</p>
              {row.sourceUrl && <a href={row.sourceUrl} target="_blank" rel="noreferrer">Open research source ↗</a>}
              {row.missingData.length > 0 ? <ul>{row.missingData.map((gap, index) => <li key={index}>{gap}</li>)}</ul> : <small>No cup-data gaps listed in the research record.</small>}
            </article>)}
          </div>
        </details>
      </div>
      {formatProfiles.length > 0 && <div className="builder-format-list">
        <div className="eyebrow">COUNTRY FORMAT PROFILES · APPLIED WHEN CLUB COUNT MATCHES</div>
        {formatProfiles.map((profile) => <div className="builder-format-row" key={profile.associationId}>
          <strong>{ASSOCIATIONS.find((association) => association.id === profile.associationId)?.name ?? profile.associationId}</strong>
          <span>{profile.expectedTeams} clubs · {profile.regularLegs} regular meetings · {profile.splitGroupSizes.length ? profile.splitGroupSizes.map((size, index) => `${profile.splitGroupNames[index]}: ${size} clubs / ${profile.splitGroupLegs[index] === 0 ? "seeded knockout play-off" : profile.splitGroupLegs[index] + " further meetings"}`).join(" · ") : "single-table format · no league split"}</span>
          <small>{profile.notes.join(" · ")}</small>
          <a href={profile.formatSource} target="_blank" rel="noreferrer">Format source ↗</a>
          {profile.formatVerification === "provisional" && <em>Format details remain provisional pending primary-regulation confirmation.</em>}
        </div>)}
      </div>}
      <div className="builder-warning">
        <strong>This is a playable draft, not a verified replica of every league.</strong>
        <span>Club identities come from the available catalogues. Ten associations have structured cup data in this build, covering eleven competitions because England has both the FA Cup and EFL Cup. The other 45 national cups remain research-only with no fabricated entrants or fixtures. The lower-tier catalogue covers 16 associations; 36 multi-tier systems still need lower-tier rosters. Gibraltar and San Marino are single-tier; Liechtenstein is cup-only. League formats, dates, promotion/relegation and upstream cup qualifying rounds still need research.</span>
      </div>
      <label className="builder-accept">
        <input type="checkbox" checked={acceptedAssumptions} onChange={(event) => setAcceptedAssumptions(event.target.checked)} />
        <span>I understand that many national cups are research-only until their full entrant lists and official brackets are imported, and that league rules, dates, incomplete lower tiers and promotion/relegation still require verification.</span>
      </label>
    </section>

    <section className="panel builder-panel builder-summary">
      <div className="panel-head">
        <div><div className="eyebrow">STEP 3 · CREATE THE WORLD</div><h2>Ready to initialize</h2></div>
        <span className="count-badge">{summary.clubCount.toLocaleString("en-GB")} clubs</span>
      </div>
      <p className="database-hint">The world will start on {summary.calendarYearLeagues > 0 ? "1 March 2026" : "1 August 2026"} so the selected competition calendars can run independently. Player identities and squads are generated; club identities come from the catalogues.</p>
      <div className="builder-final-actions">
        <button className="primary-button" disabled={!pack || !acceptedAssumptions} onClick={() => pack && onCreateWorld(pack)}>
          <span>▶</span><div><strong>Create playable world</strong><small>Load clubs, generate squads and schedules</small></div>
        </button>
        <button className="secondary-button" disabled={!pack} onClick={downloadPack}>
          <span>↧</span><div><strong>Export data pack JSON</strong><small>Keep a reusable, editable source pack</small></div>
        </button>
      </div>
      {!selectedIds.length && <p className="builder-error">Select at least one association to continue.</p>}
    </section>

    <section className="panel builder-cup-note">
      <div className="eyebrow">ENGLISH DOMESTIC CUP · 2026/27</div>
      <h2>EFL Carabao Cup · 92 entrants</h2>
      <p>Automatically included when England's Premier League, Championship, League One and League Two are all selected. All 92 real entrants are included, with the official Tranmere–Rochdale and York–Crawley preliminary ties, late entry for the 11 non-European Premier League clubs in Round Two, and the nine European Premier League clubs in Round Three. The EFL's North/South regionalised draw is not yet geo-modelled; later ties use deterministic simulated draws. The Carabao Cup winner is assigned England's Conference League play-off route.</p>
      <p className="source-note">England's FA Cup is also loaded as a separate cup; its cup-winner Europa League route is assigned independently of the Carabao Cup Conference League route.</p>
    </section>

    <section className="panel builder-cup-note">
      <div className="eyebrow">SINGLE-TIER LEAGUE · SAN MARINO</div>
      <h2>Coppa Titano · 15 entrants</h2>
      <p>All seven two-legged Round-of-16 ties and all four two-legged quarter-final ties are loaded, with holders La Fiorita entering in the quarter-finals. The semi-final and final draw/calendar are not yet imported, so the current playable bracket stops after the quarter-finals.</p>
    </section>

    <section className="panel builder-cup-note">
      <div className="eyebrow">CUP-ONLY ASSOCIATION · LIECHTENSTEIN</div>
      <h2>Liechtensteiner Cup · 18 entrants</h2>
      <p>Liechtenstein has no domestic league. Selecting it loads the official 18-entry cup as a playable staged knockout, preserves the four senior-team quarter-final entries and the two preliminary byes, and records the winner's Conference League qualifying route. Reserve sides without a selected Swiss league record remain separate cup-only clubs.</p>
    </section>
  </>;
}
