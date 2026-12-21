/**
 * The leagues and teams the simulated feed plays with until OpticOdds is connected.
 * Names are real; badges are drawn from each team's colours (the live feed brings real logos).
 * rating = how strong a side is, in the sport's own scoring units (points for football and basketball,
 * goals for hockey and soccer), relative to an average side. Rough, and only used by the simulation.
 */
export type SportId = 'football' | 'basketball' | 'hockey' | 'soccer' | 'baseball' | 'cricket' | 'mma' | 'esports';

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
  { id: 'baseball', name: 'Baseball', icon: 'baseball' },
  { id: 'mma', name: 'MMA', icon: 'mma' },
  { id: 'cricket', name: 'Cricket', icon: 'cricket' },
  { id: 'esports', name: 'Esports', icon: 'esports' },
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
  {
    id: 'ncaaf', sport: 'football', name: 'College Football', short: 'NCAAF', country: 'USA',
    teams: teams('ncaaf', `
      UGA|Georgia Bulldogs|Georgia|#BA0C2F|5
      OSU|Ohio State Buckeyes|Ohio State|#BB0000|6
      TEX|Texas Longhorns|Texas|#BF5700|4.5
      ORE|Oregon Ducks|Oregon|#154733|4.5
      BAMA|Alabama Crimson Tide|Alabama|#9E1B32|4
      ND|Notre Dame Fighting Irish|Notre Dame|#0C2340|4
      PSU|Penn State Nittany Lions|Penn State|#041E42|3.5
      MICH|Michigan Wolverines|Michigan|#00274C|2.5
      LSU|LSU Tigers|LSU|#461D7C|2.5
      MIA|Miami Hurricanes|Miami|#F47321|2.5
      CLEM|Clemson Tigers|Clemson|#F56600|2
      OU|Oklahoma Sooners|Oklahoma|#841617|1.5
      TENN|Tennessee Volunteers|Tennessee|#FF8200|1.5
      USC|USC Trojans|USC|#990000|1
      FSU|Florida State Seminoles|Florida State|#782F40|0
      UTAH|Utah Utes|Utah|#CC0000|0.5
    `),
  },
  {
    id: 'ncaab', sport: 'basketball', name: 'College Basketball', short: 'NCAAB', country: 'USA',
    teams: teams('ncaab', `
      DUKE|Duke Blue Devils|Duke|#003087|7
      UK|Kentucky Wildcats|Kentucky|#0033A0|4
      UNC|North Carolina Tar Heels|North Carolina|#7BAFD4|3
      KU|Kansas Jayhawks|Kansas|#0051BA|4.5
      HOU|Houston Cougars|Houston|#C8102E|6
      AUB|Auburn Tigers|Auburn|#0C2340|5
      UF|Florida Gators|Florida|#0021A5|5.5
      GONZ|Gonzaga Bulldogs|Gonzaga|#041E42|4
      UCONN|UConn Huskies|UConn|#000E2F|4.5
      PUR|Purdue Boilermakers|Purdue|#CEB888|4.5
      ARIZ|Arizona Wildcats|Arizona|#CC0033|3.5
      MSU|Michigan State Spartans|Michigan State|#18453B|3.5
      TENN|Tennessee Volunteers|Tennessee|#FF8200|4
      BAY|Baylor Bears|Baylor|#154734|1.5
      UCLA|UCLA Bruins|UCLA|#2D68C4|2
      IU|Indiana Hoosiers|Indiana|#990000|0.5
      VILL|Villanova Wildcats|Villanova|#00205B|0
      MARQ|Marquette Golden Eagles|Marquette|#003366|2
      TTU|Texas Tech Red Raiders|Texas Tech|#CC0000|3
      BYU|BYU Cougars|BYU|#002E5D|2.5
      ILL|Illinois Fighting Illini|Illinois|#E84A27|2.5
      ARK|Arkansas Razorbacks|Arkansas|#9D2235|1.5
      SJU|St. John's Red Storm|St. John's|#BA0C2F|2
      WIS|Wisconsin Badgers|Wisconsin|#C5050C|1.5
    `),
  },
  {
    id: 'lmp', sport: 'baseball', name: 'Mexican Pacific League', short: 'LMP', country: 'Mexico',
    teams: teams('lmp', `
      CUL|Tomateros de Culiacán|Tomateros|#C8102E|0.35
      HER|Naranjeros de Hermosillo|Naranjeros|#F47A20|0.3
      JAL|Charros de Jalisco|Charros|#B3995D|0.2
      GSV|Algodoneros de Guasave|Algodoneros|#0067B1|-0.2
      MXC|Águilas de Mexicali|Águilas|#7A1F2B|0.1
      MZT|Venados de Mazatlán|Venados|#B5121B|0
      OBR|Yaquis de Obregón|Yaquis|#0A2240|0.15
      MOC|Cañeros de Los Mochis|Cañeros|#0B7A3E|-0.15
      MTY|Sultanes de Monterrey|Sultanes|#0033A0|0.05
      NAV|Mayos de Navojoa|Mayos|#E2231A|-0.3
    `),
  },
  {
    id: 'bbl', sport: 'cricket', name: 'Big Bash League', short: 'BBL', country: 'Australia',
    teams: teams('bbl', `
      ADS|Adelaide Strikers|Strikers|#0072CE|-4
      BRH|Brisbane Heat|Heat|#00B5E2|2
      HBH|Hobart Hurricanes|Hurricanes|#6E2C91|5
      MLR|Melbourne Renegades|Renegades|#E4002B|-2
      MLS|Melbourne Stars|Stars|#00A651|3
      PRS|Perth Scorchers|Scorchers|#F58220|6
      SYS|Sydney Sixers|Sixers|#E5007E|4
      SYT|Sydney Thunder|Thunder|#B5D334|0
    `),
  },
  {
    id: 'fn', sport: 'mma', name: 'Fight Night', short: 'Fight Night', country: 'International',
    teams: teams('fn', `
      VOS|Andrei Voss|Voss|#5b6672|0.9
      KAL|Marcus Kalani|Kalani|#5b6672|0.4
      OKE|Tunde Okafor|Okafor|#5b6672|0.7
      REY|Diego Reyes|Reyes|#5b6672|0.2
      LIN|Kai Lindqvist|Lindqvist|#5b6672|0.5
      BRA|Rafael Braga|Braga|#5b6672|0.6
      MOR|Jordan Moretti|Moretti|#5b6672|-0.1
      SAT|Ren Sato|Sato|#5b6672|0.3
      HAL|Cole Halvorsen|Halvorsen|#5b6672|-0.3
      KEM|Zaur Kemelov|Kemelov|#5b6672|0.8
      DUP|Luc Dupont|Dupont|#5b6672|-0.2
      ASA|Kwame Asante|Asante|#5b6672|0.1
      NAV|Mateo Navarro|Navarro|#5b6672|0
      VAL|Ivan Valchev|Valchev|#5b6672|0.35
      WEB|Shane Webb|Webb|#5b6672|-0.4
      KIM|Daniel Kim|Kim|#5b6672|0.15
      FER|Bruno Ferreira|Ferreira|#5b6672|0.45
      OCO|Liam O'Connor|O'Connor|#5b6672|-0.15
      AZI|Omar Aziz|Aziz|#5b6672|0.25
      TAN|Yuto Tanaka|Tanaka|#5b6672|-0.05
    `),
  },
  {
    id: 'cs2', sport: 'esports', name: 'Counter-Strike 2', short: 'CS2', country: 'International',
    teams: teams('cs2', `
      VIT|Team Vitality|Vitality|#F5E100|0.9
      NAVI|Natus Vincere|NAVI|#FFE500|0.5
      SPR|Team Spirit|Spirit|#9AA5B1|0.55
      MOUZ|MOUZ|MOUZ|#E2001A|0.6
      FAZE|FaZe Clan|FaZe|#E43D30|0.35
      G2|G2 Esports|G2|#E2001A|0.4
      FAL|Team Falcons|Falcons|#00A86B|0.45
      MGZ|The MongolZ|MongolZ|#D7263D|0.5
      AUR|Aurora|Aurora|#6E56CF|0.3
      FUR|FURIA|FURIA|#8A8D91|0.2
      LIQ|Team Liquid|Liquid|#0A2A4A|0.1
      AST|Astralis|Astralis|#E30613|0
      VP|Virtus.pro|Virtus.pro|#F47920|0.05
      HER|Heroic|Heroic|#DDDDDD|0.1
    `),
  },
];
