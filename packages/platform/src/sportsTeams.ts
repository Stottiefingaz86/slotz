/**
 * The leagues and teams the simulated feed plays with until OpticOdds is connected.
 * Names are real; badges are drawn from each team's colours (the live feed brings real logos).
 * rating = how strong a side is, in the sport's own scoring units (points for football and basketball,
 * goals for hockey and soccer), relative to an average side. Rough, and only used by the simulation.
 */
export type SportId = 'football' | 'basketball' | 'hockey' | 'soccer';

export interface SimTeam {
  id: string;
  /** what the board shows: "Kansas City Chiefs" / "Arsenal" */
  name: string;
  /** the short name on small screens: "Chiefs" / "Arsenal" */
  short: string;
  abbr: string;
  color: string;
  rating: number;
}

export interface SimLeague {
  id: string;
  sport: SportId;
  name: string;
  short: string;
  country: string;
  teams: SimTeam[];
}

/** "ABBR|Full name|Short|#colour|rating" per line */
function teams(league: string, rows: string): SimTeam[] {
  return rows
    .trim()
    .split('\n')
    .map((l) => {
      const [abbr, name, short, color, r] = l.trim().split('|');
      return { id: `${league}-${abbr!.toLowerCase()}`, abbr: abbr!, name: name!, short: short!, color: color!, rating: Number(r) };
    });
}

export const SPORTS: { id: SportId; name: string; icon: string }[] = [
  { id: 'football', name: 'Football', icon: 'football' },
  { id: 'basketball', name: 'Basketball', icon: 'basketball' },
  { id: 'hockey', name: 'Ice Hockey', icon: 'hockey' },
  { id: 'soccer', name: 'Soccer', icon: 'soccer' },
];

export const LEAGUES: SimLeague[] = [
  {
    id: 'nfl', sport: 'football', name: 'NFL', short: 'NFL', country: 'USA',
    teams: teams('nfl', `
      ARI|Arizona Cardinals|Cardinals|#97233F|-2
      ATL|Atlanta Falcons|Falcons|#A71930|-1
      BAL|Baltimore Ravens|Ravens|#241773|5.5
      BUF|Buffalo Bills|Bills|#00338D|6
      CAR|Carolina Panthers|Panthers|#0085CA|-3
      CHI|Chicago Bears|Bears|#0B162A|1
      CIN|Cincinnati Bengals|Bengals|#FB4F14|1.5
      CLE|Cleveland Browns|Browns|#FF3C00|-4.5
      DAL|Dallas Cowboys|Cowboys|#041E42|0
      DEN|Denver Broncos|Broncos|#FB4F14|3.5
      DET|Detroit Lions|Lions|#0076B6|5.5
      GB|Green Bay Packers|Packers|#203731|4
      HOU|Houston Texans|Texans|#03202F|2
      IND|Indianapolis Colts|Colts|#002C5F|1
      JAX|Jacksonville Jaguars|Jaguars|#006778|1
      KC|Kansas City Chiefs|Chiefs|#E31837|5
      LV|Las Vegas Raiders|Raiders|#A5ACAF|-4
      LAC|Los Angeles Chargers|Chargers|#0080C6|3
      LAR|Los Angeles Rams|Rams|#003594|5
      MIA|Miami Dolphins|Dolphins|#008E97|-2.5
      MIN|Minnesota Vikings|Vikings|#4F2683|1.5
      NE|New England Patriots|Patriots|#002244|2.5
      NO|New Orleans Saints|Saints|#D3BC8D|-5
      NYG|New York Giants|Giants|#0B2265|-3.5
      NYJ|New York Jets|Jets|#125740|-4
      PHI|Philadelphia Eagles|Eagles|#004C54|5.5
      PIT|Pittsburgh Steelers|Steelers|#FFB612|0.5
      SF|San Francisco 49ers|49ers|#AA0000|3
      SEA|Seattle Seahawks|Seahawks|#69BE28|4
      TB|Tampa Bay Buccaneers|Buccaneers|#D50A0A|1.5
      TEN|Tennessee Titans|Titans|#4B92DB|-5
      WAS|Washington Commanders|Commanders|#5A1414|1
    `),
  },
  {
    id: 'nba', sport: 'basketball', name: 'NBA', short: 'NBA', country: 'USA',
    teams: teams('nba', `
      ATL|Atlanta Hawks|Hawks|#E03A3E|0.5
      BOS|Boston Celtics|Celtics|#007A33|3
      BKN|Brooklyn Nets|Nets|#9EA2A2|-7
      CHA|Charlotte Hornets|Hornets|#1D1160|-4
      CHI|Chicago Bulls|Bulls|#CE1141|-2
      CLE|Cleveland Cavaliers|Cavaliers|#860038|6
      DAL|Dallas Mavericks|Mavericks|#00538C|-0.5
      DEN|Denver Nuggets|Nuggets|#FEC524|6
      DET|Detroit Pistons|Pistons|#C8102E|5
      GSW|Golden State Warriors|Warriors|#1D428A|1.5
      HOU|Houston Rockets|Rockets|#CE1141|5
      IND|Indiana Pacers|Pacers|#FDBB30|-5
      LAC|LA Clippers|Clippers|#C8102E|0
      LAL|Los Angeles Lakers|Lakers|#552583|3
      MEM|Memphis Grizzlies|Grizzlies|#5D76A9|-3
      MIA|Miami Heat|Heat|#98002E|1
      MIL|Milwaukee Bucks|Bucks|#00471B|-1
      MIN|Minnesota Timberwolves|Timberwolves|#236192|4
      NOP|New Orleans Pelicans|Pelicans|#85714D|-6
      NYK|New York Knicks|Knicks|#F58426|5.5
      OKC|Oklahoma City Thunder|Thunder|#007AC1|10
      ORL|Orlando Magic|Magic|#0077C0|2.5
      PHI|Philadelphia 76ers|76ers|#006BB6|0
      PHX|Phoenix Suns|Suns|#E56020|0
      POR|Portland Trail Blazers|Trail Blazers|#E03A3E|-2.5
      SAC|Sacramento Kings|Kings|#5A2D81|-6
      SAS|San Antonio Spurs|Spurs|#C4CED4|5
      TOR|Toronto Raptors|Raptors|#CE1141|2
      UTA|Utah Jazz|Jazz|#753BBD|-7
      WAS|Washington Wizards|Wizards|#002B5C|-9
    `),
  },
  {
    id: 'nhl', sport: 'hockey', name: 'NHL', short: 'NHL', country: 'USA',
    teams: teams('nhl', `
      ANA|Anaheim Ducks|Ducks|#F47A38|0
      BOS|Boston Bruins|Bruins|#FFB81C|0
      BUF|Buffalo Sabres|Sabres|#003087|-0.1
      CGY|Calgary Flames|Flames|#C8102E|-0.3
      CAR|Carolina Hurricanes|Hurricanes|#CE1126|0.45
      CHI|Chicago Blackhawks|Blackhawks|#CF0A2C|-0.35
      COL|Colorado Avalanche|Avalanche|#6F263D|0.6
      CBJ|Columbus Blue Jackets|Blue Jackets|#002654|-0.15
      DAL|Dallas Stars|Stars|#006847|0.4
      DET|Detroit Red Wings|Red Wings|#CE1126|0.1
      EDM|Edmonton Oilers|Oilers|#FF4C00|0.3
      FLA|Florida Panthers|Panthers|#C8102E|0.3
      LAK|Los Angeles Kings|Kings|#A2AAAD|0.1
      MIN|Minnesota Wild|Wild|#154734|0.3
      MTL|Montreal Canadiens|Canadiens|#AF1E2D|0.15
      NSH|Nashville Predators|Predators|#FFB81C|-0.3
      NJD|New Jersey Devils|Devils|#CE1126|0.2
      NYI|New York Islanders|Islanders|#00539B|0
      NYR|New York Rangers|Rangers|#0038A8|-0.05
      OTT|Ottawa Senators|Senators|#C52032|0.05
      PHI|Philadelphia Flyers|Flyers|#F74902|0
      PIT|Pittsburgh Penguins|Penguins|#FCB514|-0.05
      SJS|San Jose Sharks|Sharks|#006D75|-0.3
      SEA|Seattle Kraken|Kraken|#99D9D9|-0.15
      STL|St. Louis Blues|Blues|#002F87|-0.2
      TBL|Tampa Bay Lightning|Lightning|#002868|0.35
      TOR|Toronto Maple Leafs|Maple Leafs|#00205B|0.15
      UTA|Utah Mammoth|Mammoth|#71AFE5|0.1
      VAN|Vancouver Canucks|Canucks|#00205B|-0.25
      VGK|Vegas Golden Knights|Golden Knights|#B4975A|0.3
      WSH|Washington Capitals|Capitals|#C8102E|0.3
      WPG|Winnipeg Jets|Jets|#041E42|0.2
    `),
  },
  {
    id: 'epl', sport: 'soccer', name: 'Premier League', short: 'EPL', country: 'England',
    teams: teams('epl', `
      ARS|Arsenal|Arsenal|#EF0107|0.9
      AVL|Aston Villa|Aston Villa|#670E36|0.35
      BOU|Bournemouth|Bournemouth|#DA291C|0.1
      BRE|Brentford|Brentford|#E30613|0
      BHA|Brighton|Brighton|#0057B8|0.15
      BUR|Burnley|Burnley|#6C1D45|-0.55
      CHE|Chelsea|Chelsea|#034694|0.5
      CRY|Crystal Palace|Crystal Palace|#1B458F|0.15
      EVE|Everton|Everton|#003399|-0.05
      FUL|Fulham|Fulham|#CCCCCC|-0.05
      LEE|Leeds United|Leeds|#FFCD00|-0.3
      LIV|Liverpool|Liverpool|#C8102E|0.6
      MCI|Manchester City|Man City|#6CABDD|0.75
      MUN|Manchester United|Man United|#DA291C|0.2
      NEW|Newcastle United|Newcastle|#241F20|0.35
      NFO|Nottingham Forest|Nottm Forest|#DD0000|-0.15
      SUN|Sunderland|Sunderland|#EB172B|-0.2
      TOT|Tottenham Hotspur|Tottenham|#132257|0.05
      WHU|West Ham United|West Ham|#7A263A|-0.35
      WOL|Wolverhampton Wanderers|Wolves|#FDB913|-0.5
    `),
  },
  {
    id: 'laliga', sport: 'soccer', name: 'La Liga', short: 'La Liga', country: 'Spain',
    teams: teams('laliga', `
      ALA|Alavés|Alavés|#0761AF|-0.2
      ATH|Athletic Club|Athletic|#EE2523|0.2
      ATM|Atlético Madrid|Atlético|#CB3524|0.55
      BAR|Barcelona|Barcelona|#A50044|0.9
      CEL|Celta Vigo|Celta|#8AC3EE|0
      ELC|Elche|Elche|#05642C|-0.25
      ESP|Espanyol|Espanyol|#007FC8|-0.05
      GET|Getafe|Getafe|#005999|-0.15
      GIR|Girona|Girona|#CD2534|-0.2
      LEV|Levante|Levante|#004D98|-0.35
      MLL|Mallorca|Mallorca|#E20613|-0.2
      OSA|Osasuna|Osasuna|#D91A21|-0.1
      RAY|Rayo Vallecano|Rayo|#E53027|-0.05
      BET|Real Betis|Betis|#0BB363|0.2
      RMA|Real Madrid|Real Madrid|#FEBE10|0.85
      OVI|Real Oviedo|Oviedo|#0056A3|-0.45
      RSO|Real Sociedad|Real Sociedad|#0067B1|0.05
      SEV|Sevilla|Sevilla|#D81E05|-0.1
      VAL|Valencia|Valencia|#EE3524|-0.15
      VIL|Villarreal|Villarreal|#FFE667|0.4
    `),
  },
  {
    id: 'seriea', sport: 'soccer', name: 'Serie A', short: 'Serie A', country: 'Italy',
    teams: teams('seriea', `
      ATA|Atalanta|Atalanta|#1E71B8|0.3
      BOL|Bologna|Bologna|#1A2F48|0.25
      CAG|Cagliari|Cagliari|#002350|-0.3
      COM|Como|Como|#003DA5|0.3
      CRE|Cremonese|Cremonese|#E10019|-0.3
      FIO|Fiorentina|Fiorentina|#482E92|-0.05
      GEN|Genoa|Genoa|#C8102E|-0.25
      VER|Hellas Verona|Verona|#005395|-0.4
      INT|Inter|Inter|#0068A8|0.7
      JUV|Juventus|Juventus|#BBBBBB|0.45
      LAZ|Lazio|Lazio|#87D8F7|0.15
      LEC|Lecce|Lecce|#F2C200|-0.4
      MIL|AC Milan|Milan|#FB090B|0.5
      NAP|Napoli|Napoli|#12A0D7|0.55
      PAR|Parma|Parma|#FFD200|-0.3
      PIS|Pisa|Pisa|#0A2A6B|-0.45
      ROM|Roma|Roma|#8E1F2F|0.4
      SAS|Sassuolo|Sassuolo|#00A650|-0.1
      TOR|Torino|Torino|#8A1E03|-0.1
      UDI|Udinese|Udinese|#7A7A7A|-0.15
    `),
  },
  {
    id: 'bundesliga', sport: 'soccer', name: 'Bundesliga', short: 'Bundesliga', country: 'Germany',
    teams: teams('bundesliga', `
      FCA|Augsburg|Augsburg|#BA3733|-0.25
      B04|Bayer Leverkusen|Leverkusen|#E32221|0.45
      FCB|Bayern Munich|Bayern|#DC052D|1
      BVB|Borussia Dortmund|Dortmund|#FDE100|0.5
      BMG|Borussia Mönchengladbach|Gladbach|#00A651|-0.15
      SGE|Eintracht Frankfurt|Frankfurt|#E1000F|0.25
      SCF|Freiburg|Freiburg|#B5121B|0.05
      HSV|Hamburger SV|Hamburg|#0A3F86|-0.2
      FCH|Heidenheim|Heidenheim|#E2001A|-0.45
      TSG|Hoffenheim|Hoffenheim|#1C63B7|0.2
      KOE|Köln|Köln|#ED1C24|-0.15
      M05|Mainz|Mainz|#C3141E|-0.2
      RBL|RB Leipzig|Leipzig|#DD0741|0.45
      STP|St. Pauli|St. Pauli|#8B5A3C|-0.35
      FCU|Union Berlin|Union Berlin|#EB1923|-0.1
      SVW|Werder Bremen|Bremen|#1D9053|-0.15
      WOB|Wolfsburg|Wolfsburg|#65B32E|-0.2
      VFB|Stuttgart|Stuttgart|#E32219|0.3
    `),
  },
];
