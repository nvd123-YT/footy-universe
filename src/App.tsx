import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Club, Fixture, LeagueDefinition, Player, WorldDataPack, WorldState } from "./domain/types";
import { ASSOCIATION_BY_ID } from "./data/associations";
import { CLUB_LOGO_URLS } from "./data/clubLogos";
import { UEFA_FORMATS, UEFA_QUALIFYING_TRANSFERS } from "./data/uefaFormats";
import { calculateLeagueTable, leagueProgress } from "./engine/competition";
import CoefficientPage from "./CoefficientPage";
import DatabasePage from "./DatabasePage";
import WorldBuilderPage from "./WorldBuilderPage";
import UefaQualificationPage from "./UefaQualificationPage";
import { advanceOneDay, advanceWatchedMatch, createEmptyWorld, createWorldFromDataPack, exportWorld, fastForwardDays,
  getLeagueTable, importWorld, nextScheduledFixtures, simulateNextMatchday, startWatchingMatch, resolveDomesticUefaQualifications } from "./engine/world";

type Page = "overview" | "competitions" | "coefficients" | "qualification" | "database" | "builder" | "clubs" | "players" | "live" | "news" | "statistics";
const SAVE_KEY = "footy-universe-world-v1";
function loadWorld(): WorldState {
  try { const saved = localStorage.getItem(SAVE_KEY); if (saved) return importWorld(saved); }
  catch (error) { console.warn("Ignoring unsupported local save.", error); }
  return createEmptyWorld();
}
function formatDate(value: string): string {
  return new Date(`${value}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
function clubName(world: WorldState, id: string): string { return world.clubs.find((club) => club.id === id)?.shortName ?? id; }
function playerSeasonForWorld(world: WorldState, player: Player): string {
  const club = world.clubs.find((item) => item.id === player.clubId);
  const league = club ? world.leagues.find((item) => item.id === club.leagueId) : undefined;
  return league?.season ?? world.season;
}
function playerAverage(player: Player, season: string): string {
  const stats = player.seasonStats[season]; return stats?.appearances ? (stats.averageRatingTotal / stats.appearances).toFixed(2) : "—";
}
export default function App() {
  const [world, setWorld] = useState<WorldState>(loadWorld);
  const [page, setPage] = useState<Page>("overview");
  const [selectedLeague, setSelectedLeague] = useState("");
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [selectedClub, setSelectedClub] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState("");
  useEffect(() => { localStorage.setItem(SAVE_KEY, JSON.stringify(world)); }, [world]);
  const currentLeague = world.leagues.find((league) => league.id === selectedLeague) ?? world.leagues[0];
  const currentTable = useMemo(() => currentLeague ? getLeagueTable(world, currentLeague.id) : [], [world, currentLeague]);
  const progress = currentLeague ? leagueProgress(world.fixtures.filter((fixture) => fixture.competitionId === currentLeague.id)) : { played: 0, total: 0, percent: 0 };
  const playersFiltered = useMemo(() => world.players.filter((player) => !player.retired &&
    `${player.fullName} ${player.position} ${player.nation} ${clubName(world, player.clubId)}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.overall - a.overall), [world, search]);
  const upcoming = nextScheduledFixtures(world, 12);
  const watchedFixture = world.fixtures.find((fixture) => fixture.id === world.watchedMatch?.fixtureId);
  const matchHome = watchedFixture ? world.clubs.find((club) => club.id === watchedFixture.homeClubId) : undefined;
  const matchAway = watchedFixture ? world.clubs.find((club) => club.id === watchedFixture.awayClubId) : undefined;
  function changeWorld(action: (draft: WorldState) => void) {
    const draft = structuredClone(world); action(draft); setWorld(draft);
  }
  function notify(message: string) { setToast(message); window.setTimeout(() => setToast(""), 2400); }
  function watch(fixture: Fixture) { changeWorld((draft) => { if (startWatchingMatch(draft, fixture.id)) setPage("live"); }); }
  function advanceMatch(minutes: number) { changeWorld((draft) => { advanceWatchedMatch(draft, minutes); }); }
  function exportSave() {
    const blob = new Blob([exportWorld(world)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `footy-universe-${world.season.replace("/", "-")}.json`;
    anchor.click(); URL.revokeObjectURL(url); notify("World save exported.");
  }
  async function importSave(file?: File) {
    if (!file) return;
    try { setWorld(importWorld(await file.text())); notify("World data imported."); }
    catch (error) { notify(error instanceof Error ? error.message : "Import failed."); }
  }
  function resetAllData() {
    if (!window.confirm("Reset the entire saved Footy Universe world? Export a save first if you may want to restore it.")) return;
    localStorage.removeItem(SAVE_KEY);
    setWorld(createEmptyWorld());
    setPage("overview");
    setSelectedLeague("");
    setSelectedPlayer(null);
    setSelectedClub(null);
    setSearch("");
    notify("All saved world data has been reset.");
  }
  const pages: Array<{ id: Page; label: string; icon: string }> = [
    { id: "overview", label: "World overview", icon: "◫" }, { id: "competitions", label: "Competitions", icon: "▤" },
    { id: "coefficients", label: "UEFA coefficients", icon: "∑" },
    { id: "qualification", label: "UEFA qualification", icon: "♢" },
    { id: "database", label: "Club database", icon: "▦" },
    { id: "builder", label: "World builder", icon: "⚙" },
    { id: "clubs", label: "Clubs", icon: "♜" }, { id: "players", label: "Players", icon: "♙" },
    { id: "live", label: "Live centre", icon: "◉" }, { id: "news", label: "World news", icon: "▧" },
    { id: "statistics", label: "Statistics", icon: "⌁" }
  ];
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">FU</div><div><div className="brand-name">FOOTY UNIVERSE</div><div className="brand-sub">THE WORLD IS YOURS</div></div></div>
      <div className="side-label">YOUR WORLD</div>
      <div className="world-switcher"><span className="status-dot" /> {world.worldName}<span className="chevron">⌄</span></div>
      <nav>{pages.map((item) => <button key={item.id} className={page === item.id ? "nav-item active" : "nav-item"} onClick={() => setPage(item.id)}><span className="nav-icon">{item.icon}</span>{item.label}</button>)}</nav>
      <div className="side-spacer" />
      <div className="sidebar-foot"><div className="side-label">WORLD STATUS</div>
        <div className="side-status"><span className={world.dataMode === "empty" ? "status-dot warning-dot" : "status-dot"} /> {world.dataMode === "empty" ? "Waiting for real club data" : world.dataCoverage.complete ? "Complete data pack loaded" : "Partial real data loaded"}</div>
        <div className="muted small">Day {world.dayNumber.toLocaleString()} · {world.season}</div>
        <button className="side-link" onClick={exportSave}>↧ Export world save</button>
        <label className="side-link import-label">↥ Import real data / save<input type="file" accept="application/json" onChange={(event) => importSave(event.target.files?.[0])} /></label>
        <button className="side-link danger-link" onClick={resetAllData}>↻ Reset all data</button>
      </div>
      <div className="sidebar-version">FOOTY UNIVERSE <span>v0.1.0</span></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumb">EUROPE <span>/</span> {pages.find((item) => item.id === page)?.label.toUpperCase()}</div>
        <div className="top-actions"><div className="date-pill"><span>◷</span> {formatDate(world.date)}</div><div className="season-pill">{world.season}</div>
          <div className={world.dataMode === "empty" ? "data-pill waiting-pill" : "data-pill loaded-pill"}>{world.dataMode === "empty" ? "NO CLUB DATA" : world.dataCoverage.complete ? "FULL DATA" : "PARTIAL DATA"}</div>
        </div>
      </header>
      <div className="content">
        {page === "overview" && <Overview world={world} currentLeague={currentLeague} table={currentTable} progress={progress} upcoming={upcoming}
          onLeague={setSelectedLeague} onAdvance={() => changeWorld((draft) => { const count = advanceOneDay(draft); notify(`Advanced one day · ${count} fixtures played`); })}
          onMatchday={() => changeWorld((draft) => { const count = simulateNextMatchday(draft); notify(`Simulated next matchday · ${count} fixtures played`); })}
          onFast={() => changeWorld((draft) => { const count = fastForwardDays(draft, 7); notify(`Simulated 7 days · ${count} fixtures played`); })}
          onWatch={watch} onNavigate={setPage} />}
        {page === "competitions" && <Competitions world={world} onViewLeague={(id) => { setSelectedLeague(id); setPage("overview"); }} />}
        {page === "coefficients" && <CoefficientPage />}
        {page === "qualification" && <UefaQualificationPage world={world} onRefresh={() => changeWorld((draft) => {
          const records = resolveDomesticUefaQualifications(draft);
          notify(`Refreshed domestic UEFA access places · ${records.length} assignments`);
        })} />}
        {page === "database" && <DatabasePage />}
        {page === "builder" && <WorldBuilderPage onCreateWorld={(pack: WorldDataPack) => {
          setWorld(createWorldFromDataPack(pack)); setPage("overview");
          notify("Playable draft world created. League rules remain provisional.");
        }} />}
        {page === "clubs" && <ClubsPage world={world} selectedClubId={selectedClub} onSelectClub={setSelectedClub} onSelectPlayer={(id) => { setSelectedPlayer(id); setPage("players"); }} />}
        {page === "players" && <PlayersPage players={playersFiltered} search={search} setSearch={setSearch} selectedPlayer={selectedPlayer} onSelect={setSelectedPlayer} world={world} />}
        {page === "live" && <LivePage world={world} fixture={watchedFixture} home={matchHome} away={matchAway} onWatch={watch} onAdvance={advanceMatch} />}
        {page === "news" && <NewsPage world={world} />}
        {page === "statistics" && <StatisticsPage world={world} />}
      </div>
      {toast && <div className="toast">{toast}</div>}
      <footer className="main-footer"><span>FOOTY UNIVERSE · A LIVING FOOTBALL WORLD</span><span>SIMULATION DATA IS LOCAL TO THIS WORLD</span></footer>
    </main>
  </div>;
}
function PageHeading({ eyebrow, title, subtitle, right }: { eyebrow: string; title: string; subtitle: string; right?: ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{right}</div>;
}
function Overview({ world, currentLeague, table, progress, upcoming, onLeague, onAdvance, onMatchday, onFast, onWatch, onNavigate }: {
  world: WorldState; currentLeague?: LeagueDefinition; table: ReturnType<typeof calculateLeagueTable>;
  progress: { played: number; total: number; percent: number }; upcoming: Fixture[];
  onLeague: (id: string) => void; onAdvance: () => void; onMatchday: () => void; onFast: () => void;
  onWatch: (fixture: Fixture) => void; onNavigate: (page: Page) => void;
}) {
  const played = world.fixtures.filter((fixture) => fixture.status === "played").length;
  const goals = world.fixtures.reduce((sum, fixture) => sum + (fixture.homeGoals ?? 0) + (fixture.awayGoals ?? 0), 0);
  const totalCompetitions = world.competitions.length;
  return <>
    <PageHeading eyebrow="EUROPEAN FOOTBALL · WORLD CENTRE" title="The world at a glance." subtitle="One connected calendar for domestic football and Europe. Real clubs only; player identities are generated." right={<div className="date-large"><span className="muted">WORLD DATE</span><strong>{formatDate(world.date)}</strong></div>} />
    {!world.dataCoverage.complete && <div className="data-notice"><span className="notice-icon">!</span><div><strong>{world.dataMode === "empty" ? "Real club data has not been loaded" : "This world has partial or provisional real-world data"}</strong><span>{world.dataMode === "empty" ? "No clubs, divisions or domestic cups have been generated. Use the World Builder to create a sourced club universe." : `${world.clubs.length} clubs across ${world.dataCoverage.loadedAssociations.length} associations are loaded. ${world.dataCoverage.missingAssociations.length} associations are missing league records, ${world.dataCoverage.missingDivisions.length} league/data notes remain outstanding, ${world.dataCoverage.missingCups.length} national cup data gaps and ${world.dataCoverage.missingFormats.length} league-format gaps and ${world.dataCoverage.missingUefa.length} UEFA data gaps remain.`} All national associations receive cup records, but provisional cups are not verified competition replicas.</span>
      {world.dataCoverage.missingCups.length > 0 && <details className="coverage-details"><summary>Show missing / provisional national cup data ({world.dataCoverage.missingCups.length})</summary><ul>{world.dataCoverage.missingCups.map((item) => <li key={item}>{item}</li>)}</ul></details>}
      {world.dataCoverage.missingFormats.length > 0 && <details className="coverage-details"><summary>Show unverified league formats ({world.dataCoverage.missingFormats.length})</summary><ul>{world.dataCoverage.missingFormats.map((item) => <li key={item}>{item}</li>)}</ul></details>}
      {world.dataCoverage.missingUefa.length > 0 && <details className="coverage-details"><summary>Show missing UEFA data ({world.dataCoverage.missingUefa.length})</summary><ul>{world.dataCoverage.missingUefa.map((item) => <li key={item}>{item}</li>)}</ul></details>}
    </div><b>DATA INCOMPLETE</b></div>}
    {world.dataAssumptions && world.dataAssumptions.length > 0 && <div className="data-disclaimer builder-world-assumptions">
      <strong>PROVISIONAL WORLD SETUP</strong>
      <ul>{world.dataAssumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul>
    </div>}
    <div className="metric-grid">
      <Metric label="ASSOCIATIONS" value="55" sub="UEFA member registry" icon="◎" />
      <Metric label="REAL CLUBS" value={world.clubs.length.toLocaleString()} sub={world.dataMode === "empty" ? "Awaiting club data" : "Sourced club identities"} icon="♜" />
      <Metric label="GENERATED PLAYERS" value={world.players.length.toLocaleString()} sub="Fictional player identities · 0–99" icon="♙" />
      <Metric label="MATCHES PLAYED" value={played.toLocaleString()} sub={`${goals} total goals scored`} icon="◉" />
    </div>
    <div className="section-heading"><div><div className="eyebrow">SIMULATION CONTROL</div><h2>Move the world forward</h2></div><div className="control-hint">One shared calendar for every competition</div></div>
    <div className="sim-controls">
      <button className="primary-button" onClick={onAdvance}><span>▶</span><div><strong>Advance one day</strong><small>Process every fixture today</small></div></button>
      <button className="secondary-button" onClick={onMatchday} disabled={!upcoming.length}><span>▣</span><div><strong>Next matchday</strong><small>Jump to the next scheduled date</small></div></button>
      <button className="secondary-button" onClick={onFast}><span>»</span><div><strong>Simulate 7 days</strong><small>Fast-forward the entire world</small></div></button>
    </div>
    <div className="two-column">
      <section className="panel"><div className="panel-head"><div><div className="eyebrow">DOMESTIC FOOTBALL</div><h2>{currentLeague?.name ?? "No domestic leagues loaded"}</h2></div>
        {world.leagues.length > 0 && <select value={currentLeague?.id ?? ""} onChange={(event) => onLeague(event.target.value)}>{world.leagues.map((league) => <option key={league.id} value={league.id}>{league.name}</option>)}</select>}
      </div>
      {currentLeague ? <><div className="progress-row"><span>Season progress</span><strong>{progress.played}/{progress.total} matches · {progress.percent}%</strong></div><div className="progress-track"><div style={{ width: `${progress.percent}%` }} /></div><LeagueTable rows={table} world={world} compact /></> : <Empty text="No real domestic league data is installed yet. Add the actual 2026/27 teams and league format to the data pack." />}
      <button className="text-button" onClick={() => onNavigate("competitions")}>Explore competition formats ↗</button></section>
      <section className="panel"><div className="panel-head"><div><div className="eyebrow">UP NEXT</div><h2>Fixture schedule</h2></div><span className="count-badge">{upcoming.length} upcoming</span></div>
        {upcoming.length === 0 ? <Empty text="Fixtures will appear when real domestic and UEFA entrants have been loaded." /> : <div className="fixture-list">{upcoming.slice(0, 7).map((fixture) => <FixtureRow key={fixture.id} fixture={fixture} world={world} onWatch={onWatch} />)}</div>}
        <button className="text-button" onClick={() => onNavigate("live")}>Open live match centre ↗</button></section>
    </div>
    <div className="two-column lower"><section className="panel"><div className="panel-head"><div><div className="eyebrow">LATEST STORIES</div><h2>Across the world</h2></div><button className="text-button" onClick={() => onNavigate("news")}>All news ↗</button></div><NewsList items={world.news.slice(0, 5)} /></section>
      <section className="panel"><div className="panel-head"><div><div className="eyebrow">EUROPEAN STAGE</div><h2>UEFA club competitions</h2></div><span className="count-badge">{totalCompetitions} competitions</span></div>
        {UEFA_FORMATS.map((format) => <div className="uefa-mini" key={format.id}><div className={`competition-emblem ${format.shortName.toLowerCase()}`}>{format.shortName}</div><div className="uefa-mini-info"><strong>{format.name}</strong><small>{format.leaguePhaseTeams} clubs · {format.leaguePhaseGames} league-phase matches</small></div><span className="pending-tag">FORMAT READY</span></div>)}
        <button className="text-button" onClick={() => onNavigate("competitions")}>View qualification formats ↗</button></section>
    </div>
  </>;
}
function Metric({ label, value, sub, icon }: { label: string; value: string; sub: string; icon: string }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><i>{icon}</i></div><strong>{value}</strong><small>{sub}</small></div>;
}
function LeagueTable({ rows, world, compact = false }: { rows: ReturnType<typeof calculateLeagueTable>; world: WorldState; compact?: boolean }) {
  return <div className="table-wrap"><table className={compact ? "league-table compact" : "league-table"}><thead><tr><th className="pos">#</th><th>CLUB</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>PTS</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.clubId}><td className="pos">{row.position}</td><td className="club-cell"><span className="club-dot">{clubName(world, row.clubId).slice(0, 1)}</span>{clubName(world, row.clubId)}</td><td>{row.played}</td><td>{row.won}</td><td>{row.drawn}</td><td>{row.lost}</td><td className={row.goalDifference > 0 ? "positive" : row.goalDifference < 0 ? "negative" : ""}>{row.goalDifference > 0 ? "+" : ""}{row.goalDifference}</td><td className="points">{row.points}</td></tr>)}</tbody></table></div>;
}
function FixtureRow({ fixture, world, onWatch }: { fixture: Fixture; world: WorldState; onWatch: (fixture: Fixture) => void }) {
  const comp = world.competitions.find((item) => item.id === fixture.competitionId);
  return <div className="fixture-row"><div className="fixture-date">{formatDate(fixture.date)}<small>{comp?.shortName ?? fixture.stage}</small></div>
    <div className="fixture-teams"><strong>{clubName(world, fixture.homeClubId)}</strong><span>vs</span><strong>{clubName(world, fixture.awayClubId)}</strong></div><button className="watch-mini" onClick={() => onWatch(fixture)}>WATCH</button></div>;
}
function Competitions({ world, onViewLeague }: { world: WorldState; onViewLeague: (id: string) => void }) {
  const domesticCups = world.competitions.filter((competition) => competition.kind === "cup");
  return <>
    <PageHeading eyebrow="THE COMPETITION NETWORK" title="Every route matters." subtitle="Domestic pyramids, cup paths and the three UEFA club competitions are connected through one calendar." />
    <div className="section-heading"><div><div className="eyebrow">CONTINENTAL COMPETITIONS</div><h2>UEFA club football · 2026/27 rules</h2></div><span className="verified-label">Official format templates</span></div>
    <div className="competition-grid">{UEFA_FORMATS.map((format) => <article className="competition-card" key={format.id}><div className={`competition-emblem large ${format.shortName.toLowerCase()}`}>{format.shortName}</div>
      <div className="competition-title"><span className="eyebrow">UEFA · 2026/27</span><h3>{format.name}</h3></div>
      <div className="competition-facts"><div><strong>36</strong><small>League phase clubs</small></div><div><strong>{format.leaguePhaseGames}</strong><small>Matches per club</small></div><div><strong>{format.homeGames}/{format.awayGames}</strong><small>Home / away</small></div></div>
      <div className="format-line"><b>1–8</b><span>Direct to Round of 16</span></div><div className="format-line"><b>9–24</b><span>Knockout phase play-offs</span></div><div className="format-line"><b>25–36</b><span>Eliminated from Europe</span></div>
      <div className="qualifying-block"><strong>QUALIFYING PATHS</strong>{format.qualifying.map((path) => <div key={path.path}><span>{path.path.toUpperCase()}</span>{path.rounds.join(" → ")}</div>)}</div>
      <div className="source-note">Two-legged qualifying ties · Single-match neutral final · <a href={format.source} target="_blank" rel="noreferrer">2026/27 regulations ↗</a></div>
    </article>)}</div>
    <section className="panel transfer-panel"><div className="panel-head"><div><div className="eyebrow">CONNECTED QUALIFICATION</div><h2>Cross-competition drop-down routes</h2></div><span className="count-badge">2026/27</span></div>
      <p className="muted">Official 2026/27 qualification transfers between the UCL, UEL and UECL. Knocked-out clubs are moved into the stated phase rather than removed from Europe.</p>
      <div className="transfer-grid">{UEFA_QUALIFYING_TRANSFERS.map((route) => <div className="transfer-row" key={route.id}><span>{route.from}</span><b>→</b><strong>{route.to}</strong></div>)}</div>
    </section>
    <section className="panel domestic-league-panel"><div className="panel-head"><div><div className="eyebrow">DOMESTIC LEAGUES</div><h2>{world.leagues.length} loaded divisions</h2></div><span className="count-badge">{world.clubs.length} clubs</span></div>
      {world.leagues.length === 0 ? <Empty text="No domestic divisions have been loaded. Only competition formats and association records are present." /> : <div className="domestic-league-list">
        {[...world.leagues].sort((a,b) => a.associationId.localeCompare(b.associationId) || a.tier-b.tier).map((league) => {
          const association = ASSOCIATION_BY_ID[league.associationId];
          return <div className="domestic-league-row" key={league.id}>
            <div className="domestic-league-main"><strong>{league.name}</strong><small>{association?.name ?? league.associationId} · Tier {league.tier} · {league.teams} clubs</small></div>
            <div className="domestic-league-format">{league.legs} {league.legs === 1 ? "leg" : "legs"} · {league.verification}</div>
            <button className="watch-mini" onClick={() => onViewLeague(league.id)}>OPEN TABLE</button>
          </div>;
        })}
      </div>}
    </section>
    <section className="panel domestic-league-panel"><div className="panel-head"><div><div className="eyebrow">DOMESTIC CUP FOOTBALL</div><h2>{domesticCups.length} playable cup competitions</h2></div><span className="count-badge">{domesticCups.reduce((sum, cup) => sum + cup.entrantClubIds.length, 0)} cup entries</span></div>
      {domesticCups.length === 0 ? <Empty text="No domestic cups have been loaded. Select Liechtenstein for the LFV Cup, or England with all three EFL tiers for the Carabao Cup." /> : <div className="domestic-league-list">
        {domesticCups.map((cup) => {
          const association = ASSOCIATION_BY_ID[cup.associationId ?? ""];
          const winner = world.clubs.find((club) => club.id === cup.winnerClubId);
          const fixtureCount = world.fixtures.filter((fixture) => fixture.competitionId === cup.id).length;
          return <div className="domestic-league-row" key={cup.id}>
            <div className="domestic-league-main"><strong>{cup.name}</strong><small>{association?.name ?? cup.associationId} · {cup.season} · {cup.entrantClubIds.length ? cup.entrantClubIds.length + " loaded entrants" : "Entrants not loaded"} · {fixtureCount} scheduled ties</small>
              {cup.missingData?.length ? <small>{cup.missingData.length} outstanding data items · {cup.researchLevel ?? "research pending"}</small> : null}</div>
            <div className="domestic-league-format">{cup.status === "completed" ? "Winner: " + (winner?.name ?? "recorded") : cup.cupRules ? cup.verification + " · playable" : "Research record · not yet playable"}</div>
            <span className="tier-tag">{cup.status.toUpperCase()}</span>
          </div>;
        })}
      </div>}
    </section>
    <div className="section-heading"><div><div className="eyebrow">NATIONAL FOOTBALL</div><h2>55 UEFA associations</h2></div><span className="pending-tag">DOMESTIC DATA STATUS</span></div>
    <div className="association-grid">{world.associations.map((association) => <div className="association-chip" key={association.id}><span className={`flag-dot ${association.status}`} />{association.name}<small>{world.leagues.some((league) => league.associationId === association.id) ? `${world.leagues.filter((league) => league.associationId === association.id).length} divisions` : "Awaiting data"}</small></div>)}</div>
    <div className="data-disclaimer">Only sourced club lists and rule sets are loaded. A country without a verified 2026/27 division stays empty instead of being filled with invented clubs.</div>
  </>;
}
function ClubCrest({ club, className = "" }: { club: Club; className?: string }) {
  const [imageFailed, setImageFailed] = useState(false);
  const logoUrl = CLUB_LOGO_URLS[club.id];
  return <div className={`club-crest ${className}`} aria-label={club.name}>
    {logoUrl && !imageFailed
      ? <img src={logoUrl} alt={`${club.name} crest`} loading="lazy" onError={() => setImageFailed(true)} />
      : club.shortName.slice(0, 2).toUpperCase()}
  </div>;
}

function ClubsPage({ world, selectedClubId, onSelectClub, onSelectPlayer }: {
  world: WorldState; selectedClubId: string | null; onSelectClub: (id: string | null) => void; onSelectPlayer: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const selectedClub = world.clubs.find((club) => club.id === selectedClubId);
  const clubs = world.clubs.filter((club) => `${club.name} ${club.city} ${ASSOCIATION_BY_ID[club.nation]?.name ?? club.nation}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.currentRating - a.currentRating || b.baseRating - a.baseRating || a.name.localeCompare(b.name));
  if (selectedClub) return <ClubProfile world={world} club={selectedClub} onBack={() => onSelectClub(null)} onSelectPlayer={onSelectPlayer} />;
  return <>
    <PageHeading eyebrow="CLUB DIRECTORY" title="The clubs." subtitle="Real football clubs only. Open a club to inspect its squad, history and performance." right={<div className="search-box"><span>⌕</span><input placeholder="Search clubs..." value={query} onChange={(e) => setQuery(e.target.value)} /></div>} />
    <div className="club-grid">{clubs.map((club) => {
      const players = world.players.filter((player) => player.clubId === club.id && !player.retired);
      const average = players.length ? Math.round(players.reduce((sum, player) => sum + player.overall, 0) / players.length) : 0;
      return <button className="club-card clickable-club" key={club.id} onClick={() => onSelectClub(club.id)}>
        <div className="club-card-head"><ClubCrest club={club} /><span className="tier-tag">TIER {club.tier}</span></div>
        <div className="club-card-title"><h3>{club.name}</h3><span>{club.city || "City not supplied"} · {ASSOCIATION_BY_ID[club.nation]?.name ?? club.nation}</span></div>
        <div className="rating-comparison"><div><small>BASE / 99</small><strong>{club.baseRating}</strong></div><div><small>CURRENT</small><strong>{club.currentRating.toFixed(1)}</strong></div><div><small>CLUBELO</small><strong>{club.eloRating ?? "—"}</strong></div><div><small>SQUAD AVG.</small><strong>{average || "—"}</strong></div></div>
        <div className="rating-track"><span style={{ width: `${club.currentRating}%` }} /></div>
        <div className="club-card-foot"><span>{club.stadium || "Stadium not supplied"}</span><span>{players.length} players</span></div>
        <span className="club-open-hint">OPEN CLUB PROFILE ↗</span>
      </button>;
    })}</div>
    {clubs.length === 0 && <Empty text="No real clubs have been loaded for this search. Import a sourced 2026/27 club pack." />}
  </>;
}

function ClubProfile({ world, club, onBack, onSelectPlayer }: {
  world: WorldState; club: Club; onBack: () => void; onSelectPlayer: (id: string) => void;
}) {
  const league = world.leagues.find((item) => item.id === club.leagueId);
  const table = league ? getLeagueTable(world, league.id) : [];
  const position = table.find((row) => row.clubId === club.id)?.position ?? 0;
  const squad = world.players.filter((player) => player.clubId === club.id && !player.retired).sort((a,b) => b.overall-a.overall);
  const average = squad.length ? Math.round(squad.reduce((sum, player) => sum + player.overall, 0) / squad.length) : 0;
  const playedMatches = world.fixtures.filter((fixture) => fixture.status === "played" && (fixture.homeClubId === club.id || fixture.awayClubId === club.id))
    .sort((a,b) => b.date.localeCompare(a.date)).slice(0,8);
  const history = [...club.history].sort((a,b) => b.season.localeCompare(a.season)).slice(0,6);
  return <>
    <PageHeading eyebrow="CLUB PROFILE" title={club.name} subtitle={`${ASSOCIATION_BY_ID[club.nation]?.name ?? club.nation} · ${club.city || "City not supplied"} · ${league?.name ?? "League not assigned"}`} right={<button className="secondary-button small-button" onClick={onBack}>← Back to clubs</button>} />
    <div className="player-hero club-profile-hero"><ClubCrest club={club} className="large-crest" /><div><div className="eyebrow">REAL CLUB · TIER {club.tier}</div><h2>{club.name}</h2><p>{club.stadium || "Stadium not supplied"}{club.foundedYear ? ` · Founded ${club.foundedYear}` : ""}</p><div className="player-tags"><span>{league?.name ?? "No league"}</span><span>{squad.length} PLAYERS</span><span>{club.reputation} REPUTATION</span><span>{club.eloRating !== undefined ? `CLUBELO ${club.eloRating} · ${club.eloAsOf ?? "dated snapshot"}` : "ESTIMATED RATING"}</span>{club.eloSource ? <a className="rating-source-link" href={club.eloSource} target="_blank" rel="noreferrer">RATING SOURCE ↗</a> : <span>ESTIMATED · NO CLUB ELO SNAPSHOT</span>}</div></div><div className="overall-display"><small>CURRENT</small><strong>{club.currentRating}</strong><span>BASE {club.baseRating}</span></div></div>
    <div className="metric-grid"><Metric label="BASE RATING" value={String(club.baseRating)} sub="Fixed when world was created" icon="◆" /><Metric label="CURRENT RATING" value={String(club.currentRating)} sub="Changes with results" icon="↗" /><Metric label="SQUAD AVERAGE" value={String(average)} sub="Generated player overalls" icon="♙" /><Metric label="LEAGUE POSITION" value={position ? `#${position}` : "—"} sub={league?.name ?? "No league loaded"} icon="▤" /></div>
    <div className="two-column">
      <section className="panel"><div className="panel-head"><div><div className="eyebrow">FIRST TEAM</div><h2>Squad overview</h2></div><span className="count-badge">{squad.length} players</span></div>
        {squad.length === 0 ? <Empty text="The generated squad will be created when this real club is included in a world." /> : <div className="table-wrap"><table className="league-table player-table"><thead><tr><th>PLAYER</th><th>POS</th><th>AGE</th><th>OVR</th><th>POT</th></tr></thead><tbody>
          {squad.map((player) => <tr key={player.id} className="click-row" onClick={() => onSelectPlayer(player.id)}><td className="club-cell">{player.fullName}</td><td>{player.position}</td><td>{player.age}</td><td className="points">{player.overall}</td><td>{player.potential}</td></tr>)}
        </tbody></table></div>}
      </section>
      <section className="panel"><div className="panel-head"><div><div className="eyebrow">RECENT RESULTS</div><h2>Match history</h2></div></div>
        {playedMatches.length === 0 ? <Empty text="No matches have been played by this club in the current world." /> : <div className="fixture-list">{playedMatches.map((fixture) => {
          const isHome = fixture.homeClubId === club.id;
          const opponent = world.clubs.find((item) => item.id === (isHome ? fixture.awayClubId : fixture.homeClubId));
          const goalsFor = isHome ? fixture.homeGoals : fixture.awayGoals;
          const goalsAgainst = isHome ? fixture.awayGoals : fixture.homeGoals;
          const result = Number(goalsFor) > Number(goalsAgainst) ? "W" : Number(goalsFor) < Number(goalsAgainst) ? "L" : "D";
          return <div className="fixture-row" key={fixture.id}><div className="fixture-date">{fixture.date}<small>{fixture.stage}</small></div><div className="fixture-teams"><strong>{isHome ? "vs" : "@"} {opponent?.shortName ?? "Unknown club"}</strong><span>{goalsFor}–{goalsAgainst}</span></div><span className={`result-pill result-${result.toLowerCase()}`}>{result}</span></div>;
        })}</div>}
      </section>
    </div>
    <section className="panel club-history-panel"><div className="panel-head"><div><div className="eyebrow">HONOURS & HISTORY</div><h2>Season record</h2></div></div>
      {history.length === 0 ? <Empty text="Historical league finishes will appear at the end of each simulated season." /> : <div className="table-wrap"><table className="league-table"><thead><tr><th>SEASON</th><th>DIVISION</th><th>POSITION</th><th>POINTS</th></tr></thead><tbody>{history.map((item) => <tr key={`${item.season}-${item.leagueId}`}><td>{item.season}</td><td>{world.leagues.find((entry) => entry.id === item.leagueId)?.name ?? item.leagueId}</td><td>#{item.position}</td><td className="points">{item.points}</td></tr>)}</tbody></table></div>}
    </section>
  </>;
}
function PlayersPage({ players, search, setSearch, selectedPlayer, onSelect, world }: {
  players: Player[]; search: string; setSearch: (value: string) => void; selectedPlayer: string | null; onSelect: (id: string | null) => void; world: WorldState;
}) {
  const player = world.players.find((item) => item.id === selectedPlayer);
  if (player) {
    const stats = player.seasonStats[playerSeasonForWorld(world, player)];
    return <><PageHeading eyebrow="PLAYER PROFILE" title={player.fullName} subtitle={`${player.age} years old · ${player.position} · ${clubName(world, player.clubId)}`} right={<button className="secondary-button small-button" onClick={() => onSelect(null)}>← Back to players</button>} />
      <div className="player-hero"><div className="player-avatar">{player.fullName.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div><div><div className="eyebrow">GENERATED PLAYER · {player.nation.toUpperCase()}</div><h2>{player.fullName}</h2><p>Fictional player identity created by the world generator.</p><div className="player-tags"><span>{player.age} YRS</span><span>{player.position}</span><span>ACADEMY: {player.isYouth ? "YES" : "NO"}</span></div></div><div className="overall-display"><small>OVERALL</small><strong>{player.overall}</strong><span>POT {player.potential}</span></div></div>
      <div className="metric-grid three"><Metric label="APPEARANCES" value={String(stats?.appearances ?? 0)} sub="This season" icon="◉" /><Metric label="GOALS" value={String(stats?.goals ?? 0)} sub="This season" icon="⚽" /><Metric label="AVERAGE RATING" value={playerAverage(player, playerSeasonForWorld(world, player))} sub="Match performance" icon="★" /></div>
      <section className="panel"><div className="panel-head"><div><div className="eyebrow">CAREER RECORD</div><h2>Player history</h2></div></div><div className="career-stats"><div><b>{player.career.appearances}</b><span>Career appearances</span></div><div><b>{player.career.goals}</b><span>Career goals</span></div><div><b>{player.career.assists}</b><span>Career assists</span></div><div><b>{player.potential}</b><span>Potential ceiling</span></div></div></section>
    </>;
  }
  return <><PageHeading eyebrow="PLAYER DATABASE" title="The players." subtitle="Generated player identities, 0–99 current ability and potential, nationality, position and career statistics." right={<div className="search-box"><span>⌕</span><input placeholder="Search players..." value={search} onChange={(e) => setSearch(e.target.value)} /></div>} />
    <div className="panel"><div className="panel-head"><div><div className="eyebrow">PLAYER INDEX</div><h2>{players.length.toLocaleString()} players</h2></div><span className="count-badge">OVR 0–99</span></div>
      {players.length === 0 ? <Empty text="Player squads are generated only for real clubs after loading a data pack." /> : <div className="table-wrap"><table className="league-table player-table"><thead><tr><th>PLAYER</th><th>CLUB</th><th>POS</th><th>AGE</th><th>OVR</th><th>POT</th><th>APPS</th><th>GOALS</th></tr></thead><tbody>
        {players.slice(0, 100).map((item) => <tr key={item.id} className="click-row" onClick={() => onSelect(item.id)}><td className="club-cell"><span className="player-mini">{item.fullName.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>{item.fullName}</td><td>{clubName(world, item.clubId)}</td><td>{item.position}</td><td>{item.age}</td><td className="points">{item.overall}</td><td>{item.potential}</td><td>{item.seasonStats[playerSeasonForWorld(world, item)]?.appearances ?? 0}</td><td>{item.seasonStats[playerSeasonForWorld(world, item)]?.goals ?? 0}</td></tr>)}
      </tbody></table></div>}
      {players.length > 100 && <div className="table-foot">Showing the top 100 matches. Refine your search to find other players.</div>}
    </div>
  </>;
}
function LivePage({ world, fixture, home, away, onWatch, onAdvance }: {
  world: WorldState; fixture?: Fixture; home?: Club; away?: Club; onWatch: (fixture: Fixture) => void; onAdvance: (minutes: number) => void;
}) {
  const match = world.watchedMatch;
  if (!match || !fixture || !home || !away) return <><PageHeading eyebrow="MATCH CENTRE" title="Watch the world unfold." subtitle="Open a real scheduled fixture to follow a minute-by-minute text feed with live score and match statistics." />
    <section className="panel"><div className="panel-head"><div><div className="eyebrow">UPCOMING FIXTURES</div><h2>Choose a match to watch</h2></div><span className="live-tag"><i /> LIVE SIMULATION</span></div>
      {nextScheduledFixtures(world, 25).length ? <div className="fixture-list">{nextScheduledFixtures(world, 25).map((item) => <FixtureRow key={item.id} fixture={item} world={world} onWatch={onWatch} />)}</div> : <Empty text="No fixtures are available until real league and cup data is imported." />}
    </section></>;
  return <>
    <PageHeading eyebrow="LIVE MATCH CENTRE" title="The match, minute by minute." subtitle={`${home.name} vs ${away.name} · ${formatDate(fixture.date)}`} right={<span className={match.status === "finished" ? "finished-tag" : "live-tag"}>{match.status === "finished" ? "FULL TIME" : match.status === "halftime" ? "HALF-TIME" : "● LIVE"}</span>} />
    <section className="live-score-panel"><div className="live-team"><ClubCrest club={home} className="large-crest" /><h2>{home.name}</h2><small>HOME</small></div>
      <div className="live-score"><div className="match-clock">{match.status === "finished" ? "FT" : match.status === "halftime" ? "HT" : `${match.minute}'`}</div><div className="score">{match.homeScore}<span>:</span>{match.awayScore}</div><div className="match-stage">{fixture.stage}</div></div>
      <div className="live-team"><ClubCrest club={away} className="large-crest" /><h2>{away.name}</h2><small>AWAY</small></div></section>
    <div className="match-actions">{match.status !== "finished" ? <><button className="primary-button" onClick={() => onAdvance(1)}>▶ Advance 1 minute</button><button className="secondary-button" onClick={() => onAdvance(5)}>+5 minutes</button><button className="secondary-button" onClick={() => onAdvance(15)}>+15 minutes</button><button className="secondary-button" onClick={() => onAdvance(45)}>Finish half / match</button></> : <span className="finished-tag">MATCH COMPLETE · RESULT SAVED TO WORLD</span>}</div>
    <div className="two-column"><section className="panel"><div className="panel-head"><div><div className="eyebrow">COMMENTARY</div><h2>Match feed</h2></div><span className="count-badge">{match.events.length} events</span></div>
      <div className="event-feed">{[...match.events].reverse().map((event) => <div className={`event-item ${event.kind}`} key={event.id}><div className="event-minute">{event.minute}'</div><div><p>{event.text}</p><small>{event.kind.toUpperCase()}</small></div><b>{event.homeScore}–{event.awayScore}</b></div>)}</div>
    </section><section className="panel"><div className="panel-head"><div><div className="eyebrow">MATCH STATISTICS</div><h2>Numbers behind the match</h2></div></div>
      <div className="stat-list">{([
        ["Possession", match.homeStats.possession, match.awayStats.possession, "%"], ["Shots", match.homeStats.shots, match.awayStats.shots, ""],
        ["Shots on target", match.homeStats.shotsOnTarget, match.awayStats.shotsOnTarget, ""], ["Expected goals", match.homeStats.xg.toFixed(2), match.awayStats.xg.toFixed(2), ""],
        ["Passes", match.homeStats.passes, match.awayStats.passes, ""], ["Accurate passes", match.homeStats.accuratePasses, match.awayStats.accuratePasses, ""],
        ["Tackles", match.homeStats.tackles, match.awayStats.tackles, ""], ["Corners", match.homeStats.corners, match.awayStats.corners, ""],
        ["Fouls", match.homeStats.fouls, match.awayStats.fouls, ""], ["Yellow cards", match.homeStats.yellowCards, match.awayStats.yellowCards, ""]
      ] as Array<[string, string | number, string | number, string]>).map(([label, left, right, unit]) => <div className="stat-row" key={label}><span>{left}{unit}</span><label>{label}</label><span>{right}{unit}</span></div>)}</div>
    </section></div>
  </>;
}
function NewsPage({ world }: { world: WorldState }) {
  return <><PageHeading eyebrow="NEWSROOM" title="The stories behind the scores." subtitle="Match reports, rising prospects, retirements and the moments that shape the football universe." /><section className="panel"><NewsList items={world.news} expanded /></section></>;
}
function StatisticsPage({ world }: { world: WorldState }) {
  const scorers = [...world.players].sort((a, b) => (b.seasonStats[playerSeasonForWorld(world, b)]?.goals ?? 0) - (a.seasonStats[playerSeasonForWorld(world, a)]?.goals ?? 0)).slice(0, 10);
  const assists = [...world.players].sort((a, b) => (b.seasonStats[playerSeasonForWorld(world, b)]?.assists ?? 0) - (a.seasonStats[playerSeasonForWorld(world, a)]?.assists ?? 0)).slice(0, 10);
  const best = [...world.players].filter((player) => (player.seasonStats[playerSeasonForWorld(world, player)]?.appearances ?? 0) > 0)
    .sort((a, b) => playerAverage(b, playerSeasonForWorld(world, b)).localeCompare(playerAverage(a, playerSeasonForWorld(world, a)))).slice(0, 10);
  return <><PageHeading eyebrow="THE NUMBERS GAME" title="Statistics." subtitle="Season leaders, player form and club performance across the complete simulated world." />
    <div className="metric-grid"><Metric label="TOTAL GOALS" value={String(world.fixtures.reduce((sum, f) => sum + (f.homeGoals ?? 0) + (f.awayGoals ?? 0), 0))} sub="All competitions" icon="⚽" /><Metric label="FIXTURES PLAYED" value={String(world.fixtures.filter((f) => f.status === "played").length)} sub="Across the world" icon="◉" /><Metric label="RETIRED PLAYERS" value={String(world.retiredPlayers.length)} sub="Career records preserved" icon="↗" /><Metric label="WORLD DAYS" value={world.dayNumber.toLocaleString()} sub="Since creation" icon="◷" /></div>
    {world.players.length ? <div className="three-column"><Leaderboard title="TOP SCORERS" subtitle="Goals this season" players={scorers} world={world} stat="goals" /><Leaderboard title="MOST ASSISTS" subtitle="Assists this season" players={assists} world={world} stat="assists" /><Leaderboard title="AVERAGE RATING" subtitle="Minimum one appearance" players={best} world={world} stat="rating" /></div> : <Empty text="Statistics will appear after the real club database and generated squads are loaded." />}
  </>;
}
function Leaderboard({ title, subtitle, players, world, stat }: { title: string; subtitle: string; players: Player[]; world: WorldState; stat: "goals" | "assists" | "rating" }) {
  return <section className="panel"><div className="panel-head"><div><div className="eyebrow">{title}</div><h2>{subtitle}</h2></div></div><div className="leaderboard">
    {players.map((player, index) => <div className="leader-row" key={player.id}><span className="leader-rank">{index + 1}</span><div className="leader-player"><strong>{player.fullName}</strong><small>{clubName(world, player.clubId)}</small></div><b>{stat === "rating" ? playerAverage(player, playerSeasonForWorld(world, player)) : player.seasonStats[playerSeasonForWorld(world, player)]?.[stat] ?? 0}</b></div>)}
  </div></section>;
}
function NewsList({ items, expanded = false }: { items: WorldState["news"]; expanded?: boolean }) {
  return <div className="news-list">{items.length === 0 ? <Empty text="The news feed is waiting for the first real-world matchday." /> : items.slice(0, expanded ? 200 : 8).map((item) => <article className="news-item" key={item.id}><div className={`news-icon ${item.category}`}>{item.category === "match" ? "⚽" : item.category === "retirement" ? "↗" : item.category === "development" ? "✦" : "▤"}</div>
    <div className="news-copy"><div className="news-meta">{formatDate(item.date)} <span>·</span> {item.category.toUpperCase()}</div><h3>{item.headline}</h3><p>{item.body}</p></div></article>)}</div>;
}
function Empty({ text }: { text: string }) { return <div className="empty-state">{text}</div>; }
