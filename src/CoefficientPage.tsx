import snapshot from "../data/catalog/uefa-association-coefficients-2026-27.json";
import { ASSOCIATION_BY_ID } from "./data/associations";

type SnapshotAssociation = {
  associationId: string;
  accessRank2026_27: number;
  secondaryLiveSnapshot2026_27: {
    fiveYearTotal: number;
    seasonRollingOff2021_22: number;
    season2026_27: number;
  } | null;
};
const associations = (snapshot.associations as SnapshotAssociation[]).map((entry) => ({
  ...entry,
  name: ASSOCIATION_BY_ID[entry.associationId]?.name ?? entry.associationId
}));
const officialCurrentTopTen = snapshot.officialLiveSeasonTopTen as Array<{
  rank: number; associationId: string; clubs: string; bonus: number; points: number; average: number;
}>;

function num(value: number): string { return value.toFixed(3); }

export default function CoefficientPage() {
  return <>
    <div className="page-heading">
      <div><div className="eyebrow">UEFA · MEN'S CLUB COMPETITIONS</div>
        <h1>Country coefficients.</h1>
        <p>Association performance determines European access. The ranking is calculated from club results across the Champions League, Europa League and Conference League.</p>
      </div>
    </div>
    <div className="metric-grid">
      <div className="metric-card"><div className="metric-top"><span>ASSOCIATIONS</span><i>◎</i></div><strong>55</strong><small>UEFA member associations</small></div>
      <div className="metric-card"><div className="metric-top"><span>ACCESS LIST</span><i>↗</i></div><strong>2026/27</strong><small>Frozen from coefficients through 2024/25</small></div>
      <div className="metric-card"><div className="metric-top"><span>LIVE SNAPSHOT</span><i>◷</i></div><strong>26 Nov 2026</strong><small>Official current-season top ten</small></div>
      <div className="metric-card"><div className="metric-top"><span>CALCULATION</span><i>∑</i></div><strong>5 seasons</strong><small>Club points divided by participating clubs</small></div>
    </div>
    <section className="panel">
      <div className="panel-head"><div><div className="eyebrow">2026/27 ACCESS-LIST ORDER</div><h2>All 55 associations</h2></div><span className="count-badge">Official access basis</span></div>
      <p className="muted">This is the fixed rank order used for the 2026/27 UEFA access list. It uses the 2020/21–2024/25 five-season coefficients, not the live 2026/27 rolling ranking.</p>
      <div className="table-wrap"><table className="league-table"><thead><tr><th>#</th><th>ASSOCIATION</th><th>2026/27 ACCESS RANK</th><th>ROLLING FIVE-YEAR*</th><th>2026/27 POINTS*</th></tr></thead>
        <tbody>{associations.map((entry) => <tr key={entry.associationId}><td>{entry.accessRank2026_27}</td><td className="club-cell">{entry.name}</td><td>{entry.accessRank2026_27}</td><td className="points">{entry.secondaryLiveSnapshot2026_27 ? num(entry.secondaryLiveSnapshot2026_27.fiveYearTotal) : "—"}</td><td>{entry.secondaryLiveSnapshot2026_27 ? num(entry.secondaryLiveSnapshot2026_27.season2026_27) : "—"}</td></tr>)}</tbody>
      </table></div>
      <p className="muted small">* Rolling totals and 2026/27 point values are a secondary-source reference snapshot from FutSkor, not an official UEFA export. The 2026/27 official access rank is separate and remains fixed.</p>
    </section>
    <section className="panel">
      <div className="panel-head"><div><div className="eyebrow">CURRENT SEASON · 26 NOVEMBER 2026</div><h2>Official UEFA top ten</h2></div><span className="count-badge">2026/27</span></div>
      <div className="table-wrap"><table className="league-table"><thead><tr><th>#</th><th>ASSOCIATION</th><th>CLUBS</th><th>BONUS</th><th>POINTS</th><th>AVERAGE</th></tr></thead>
        <tbody>{officialCurrentTopTen.map((entry) => <tr key={entry.associationId}><td>{entry.rank}</td><td className="club-cell">{ASSOCIATION_BY_ID[entry.associationId]?.name ?? entry.associationId}</td><td>{entry.clubs}</td><td>{num(entry.bonus)}</td><td className="points">{num(entry.points)}</td><td>{num(entry.average)}</td></tr>)}</tbody>
      </table></div>
      <p className="muted small">The official public ranking currently exposes the season table and its leading ten associations in the retrieved snapshot. It is a moving season coefficient, not the fixed access list above.</p>
    </section>
    <section className="panel">
      <div className="panel-head"><div><div className="eyebrow">OFFICIAL CALCULATION RULES</div><h2>How the coefficient works</h2></div></div>
      <div className="transfer-grid">
        <div className="transfer-row"><span>League phase / knockout</span><b>W 2 · D 1 · L 0</b></div>
        <div className="transfer-row"><span>Qualifying / play-offs</span><b>W 1 · D 0.5 · L 0</b></div>
        <div className="transfer-row"><span>Single-leg round adjustment</span><b>3 · 2 · 1 (half in qualifying)</b></div>
        <div className="transfer-row"><span>Association season coefficient</span><b>Total club points ÷ clubs</b></div>
        <div className="transfer-row"><span>Precision</span><b>Truncate to 3 decimals</b></div>
      </div>
      <p className="muted small">League-phase placement bonuses and knockout progression bonuses are also credited. Penalty shoot-outs do not count. See the full source rules in the UEFA ranking guide.</p>
    </section>
    <p className="source-note">Sources: <a href="https://www.uefa.com/nationalassociations/uefarankings/country/seasons/?year=2027" target="_blank" rel="noreferrer">UEFA coefficient methodology and current season table ↗</a> · <a href="https://www.uefa.com/nationalassociations/uefarankings/accesslist/allcompetitions/" target="_blank" rel="noreferrer">UEFA men's access list ↗</a> · <a href="https://www.futskor.com/coefficients" target="_blank" rel="noreferrer">FutSkor's full 55-country snapshot ↗</a></p>
  </>;
}
