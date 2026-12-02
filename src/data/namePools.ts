// Country-specific name components. Combining 10 given names with 10 family names
// creates at least 100 deterministic combinations per association before middle-name variants.
export interface NationNamePool { given: string[]; family: string[]; particles?: string[]; }

const raw: Record<string, [string, string, string?]> = {
  albania: ["Arben|Blerim|Dritan|Erion|Florian|Ilir|Kreshnik|Luan|Sokol|Valon", "Hoxha|Shehu|Kola|Leka|Dervishi|Berisha|Gashi|Mehmeti|Basha|Krasniqi"],
  andorra: ["Marc|Jordi|Xavier|Albert|Oriol|Nil|Pau|Gerard|Pol|Eric", "Garcia|Lopez|Pujol|Riba|Casals|Moles|Vidal|Sola|Ferrer|Camps"],
  armenia: ["Aram|Arman|Arsen|David|Gor|Hayk|Narek|Tigran|Vahan|Vardan", "Sargsyan|Petrosyan|Hakobyan|Grigoryan|Hovhannisyan|Mkrtchyan|Avetisyan|Karapetyan|Ghazaryan|Manukyan"],
  austria: ["Lukas|Matthias|Florian|Jakob|David|Felix|Tobias|Paul|Maximilian|Simon", "Gruber|Huber|Bauer|Wagner|Muller|Pichler|Steiner|Mayer|Hofer|Leitner"],
  azerbaijan: ["Ali|Elvin|Emin|Farid|Kamran|Murad|Nihad|Orkhan|Rashad|Tural", "Mammadov|Aliyev|Huseynov|Hasanov|Ismayilov|Jafarov|Karimov|Mammadli|Sadiqov|Abbasov"],
  belarus: ["Aliaksandr|Artem|Dmitry|Egor|Ihar|Kirill|Maksim|Mikita|Pavel|Vladislav", "Ivanov|Kozlov|Novik|Kovalev|Morozov|Sokolov|Kuznetsov|Sidorov|Volkov|Pavlov"],
  belgium: ["Arthur|Louis|Noah|Liam|Jules|Milan|Victor|Mathis|Nathan|Lucas", "Peeters|Janssens|Maes|Jacobs|Mertens|Willems|Claes|Goossens|Dubois|Lambert"],
  "bosnia-herzegovina": ["Amar|Adnan|Dino|Edin|Haris|Kerim|Mirza|Nedim|Tarik|Vedad", "Hodzic|Kovacevic|Hadžic|Mujic|Markovic|Ibrahimovic|Basic|Dedic|Halilovic|Pjanic"],
  bulgaria: ["Aleksandar|Boris|Georgi|Iliyan|Ivaylo|Kalin|Martin|Nikolay|Petar|Viktor", "Ivanov|Georgiev|Dimitrov|Petrov|Nikolov|Todorov|Hristov|Stoyanov|Kolev|Kirov"],
  croatia: ["Ante|Filip|Ivan|Josip|Luka|Marko|Mateo|Petar|Toni|Tin", "Horvat|Kovacic|Babic|Maric|Novak|Knezevic|Vukovic|Bozic|Jukic|Peric"],
  cyprus: ["Andreas|Christos|Costas|Dimitris|George|Ioannis|Kyriakos|Marios|Michalis|Nikos", "Georgiou|Christou|Ioannou|Andreou|Constantinou|Michael|Demetriou|Nicolaou|Pavlou|Charalambous"],
  czechia: ["Adam|Daniel|Filip|Jakub|Jan|Lukas|Martin|Matej|Ondrej|Tomas", "Novak|Svoboda|Novotny|Dvorak|Cerny|Prochazka|Kucera|Vesely|Horak|Nemec"],
  denmark: ["Andreas|Emil|Frederik|Jacob|Jonas|Magnus|Mikkel|Oliver|Rasmus|William", "Nielsen|Jensen|Hansen|Pedersen|Andersen|Christensen|Larsen|Sorensen|Rasmussen|Jorgensen"],
  england: ["Adam|Alfie|Archie|Ethan|Harry|Jack|James|Leo|Mason|Oliver", "Smith|Jones|Taylor|Brown|Wilson|Davies|Evans|Thomas|Roberts|Walker"],
  estonia: ["Andreas|Artur|Henri|Karl|Kristjan|Markus|Martin|Rasmus|Sander|Tanel", "Tamm|Saar|Sepp|Mägi|Kask|Kukk|Rebane|Ilves|Oja|Lepp"],
  "faroe-islands": ["Andrias|Bárður|Brandur|Dánjal|Høgni|Jákup|Jóhan|Pætur|Rói|Teitur", "Joensen|Hansen|Olsen|Petersen|Jacobsen|Johannesen|Danielsen|Poulsen|Mikkelsen|Thomsen"],
  finland: ["Aapo|Eetu|Elias|Joonas|Juho|Lauri|Mikko|Onni|Rasmus|Ville", "Korhonen|Virtanen|Mäkinen|Nieminen|Mäkelä|Hämäläinen|Laine|Heikkinen|Koskinen|Järvinen"],
  france: ["Antoine|Enzo|Hugo|Jules|Lucas|Mathis|Nathan|Noah|Theo|Yanis", "Martin|Bernard|Thomas|Petit|Robert|Richard|Durand|Dubois|Moreau|Laurent"],
  georgia: ["Beka|Giorgi|Guram|Irakli|Levan|Luka|Nika|Saba|Tornike|Zurab", "Beridze|Kapanadze|Gelashvili|Maisuradze|Lomidze|Abashidze|Kvaratskhelia|Dvali|Kiknadze|Chikovani"],
  germany: ["Ben|Finn|Jonas|Leon|Lukas|Max|Noah|Paul|Tim|Timo", "Müller|Schmidt|Schneider|Fischer|Weber|Meyer|Wagner|Becker|Schulz|Hoffmann"],
  gibraltar: ["Alex|Daniel|Ethan|Jayden|Liam|Lucas|Marco|Nathan|Ryan|Samuel", "Garcia|Lopes|Olivero|Chipolina|Casciaro|Rossi|Bocardo|Coeling|Duarte|Santos"],
  greece: ["Alexandros|Christos|Dimitris|Giannis|Giorgos|Kostas|Marios|Nikos|Petros|Vasilis", "Papadopoulos|Papas|Pappas|Nikolaidis|Georgiou|Kostas|Dimitriou|Vasilakis|Ioannidis|Theodorou"],
  hungary: ["Adam|Bence|Bálint|Dániel|Dominik|Levente|Márk|Máté|Zoltán|Áron", "Nagy|Kovács|Tóth|Szabó|Horváth|Varga|Kiss|Molnár|Németh|Farkas"],
  iceland: ["Aron|Bjarki|Einar|Hákon|Ísak|Jón|Kristján|Ólafur|Sindri|Viktor", "Jónsson|Sigurðsson|Guðmundsson|Kristjánsson|Magnússon|Ólafsson|Einarsson|Björnsson|Hansen|Gunnarsson"],
  israel: ["Amit|Daniel|Eitan|Idan|Lior|Noam|Omer|Roi|Tomer|Yair", "Cohen|Levi|Mizrahi|Peretz|Biton|Dahan|Avraham|Friedman|Malka|Katz"],
  italy: ["Alessandro|Andrea|Davide|Federico|Francesco|Lorenzo|Matteo|Riccardo|Simone|Tommaso", "Rossi|Russo|Ferrari|Esposito|Bianchi|Romano|Colombo|Ricci|Marino|Greco"],
  kazakhstan: ["Alikhan|Ayan|Daniyar|Dias|Erlan|Islam|Nursultan|Rauan|Timur|Yerkebulan", "Akhmetov|Aliyev|Bekov|Ibrayev|Iskakov|Karimov|Kenzhebayev|Nurgaliyev|Omarov|Sadykov"],
  kosovo: ["Ardian|Besart|Dardan|Drilon|Fidan|Liridon|Rinor|Shkelqim|Valmir|Ylli", "Berisha|Krasniqi|Gashi|Hoxha|Rugova|Shala|Bytyqi|Morina|Bajrami|Kelmendi"],
  latvia: ["Arturs|Davis|Edgars|Emils|Gustavs|Janis|Kristaps|Maksims|Roberts|Vladislavs", "Bērziņš|Kalniņš|Ozoliņš|Jansons|Liepiņš|Krūmiņš|Zariņš|Eglītis|Balodis|Kļaviņš"],
  liechtenstein: ["Andrin|Fabio|Florian|Jan|Jonas|Luca|Marco|Noah|Simon|Tim", "Büchel|Hasler|Vogt|Marxer|Beck|Frick|Gassner|Ospelt|Sele|Wille"],
  lithuania: ["Aidas|Domas|Domantas|Edvinas|Ignas|Lukas|Mantas|Nojus|Paulius|Tomas", "Kazlauskas|Jankauskas|Petrauskas|Stankevičius|Vasiliauskas|Žukauskas|Butkus|Paulauskas|Urbonas|Kavaliauskas"],
  luxembourg: ["Alex|Antoine|Ben|Ethan|Hugo|Luca|Mathis|Noah|Tom|Yann", "Muller|Schmit|Weber|Hoffmann|Wagner|Biever|Scholtes|Thill|Martins|Pereira"],
  malta: ["Andre|Andrew|Daniel|Jake|Jean|Luke|Matthew|Matthias|Nicholas|Zach", "Borg|Camilleri|Vella|Farrugia|Zammit|Micallef|Galea|Attard|Spiteri|Agius"],
  moldova: ["Alexandru|Andrei|Cristian|Dorin|Eugen|Ion|Mihai|Nicolae|Radu|Vlad", "Rusu|Ceban|Ciobanu|Popa|Munteanu|Rotaru|Morar|Balan|Cojocaru|Lungu"],
  montenegro: ["Aleksa|Andrija|Bogdan|Danilo|Filip|Lazar|Luka|Marko|Nikola|Stefan", "Vuković|Popović|Jovanović|Petrović|Kovačević|Radović|Đukanović|Nikolić|Božović|Milić"],
  netherlands: ["Daan|Finn|Lars|Luuk|Milan|Sem|Thijs|Tim|Timo|Wout", "De Jong|Jansen|De Vries|Van den Berg|Van Dijk|Bakker|Janssen|Visser|Smit|Meijer"],
  "north-macedonia": ["Aleksandar|Bojan|Darko|Filip|Goran|Ivan|Kristijan|Marko|Stefan|Viktor", "Stojanovski|Trajkovski|Nikolov|Petrovski|Ilievski|Ristovski|Angelov|Jovanovski|Dimitrovski|Popov"],
  "northern-ireland": ["Conor|Daniel|Ethan|Jamie|James|Matthew|Michael|Nathan|Patrick|Ryan", "Wilson|Campbell|Kelly|Johnston|Robinson|Thompson|Moore|Brown|Davis|McLaughlin"],
  norway: ["Anders|Elias|Emil|Erik|Henrik|Isak|Jonas|Magnus|Oskar|Sander", "Hansen|Johansen|Olsen|Larsen|Andersen|Pedersen|Nilsen|Kristiansen|Karlsen|Johnsen"],
  poland: ["Adam|Bartosz|Jakub|Jan|Kacper|Kamil|Mateusz|Michal|Piotr|Szymon", "Nowak|Kowalski|Wiśniewski|Wójcik|Kowalczyk|Kamiński|Lewandowski|Zieliński|Szymański|Woźniak"],
  portugal: ["Afonso|André|Diogo|Francisco|Gonçalo|João|Martim|Miguel|Rafael|Tiago", "Silva|Santos|Ferreira|Pereira|Oliveira|Costa|Rodrigues|Martins|Sousa|Fernandes"],
  "republic-of-ireland": ["Adam|Cian|Conor|Eoin|Finn|Jack|James|Liam|Sean|Tadhg", "Murphy|Kelly|Byrne|Ryan|O'Brien|Walsh|O'Sullivan|Doyle|McCarthy|Gallagher"],
  romania: ["Alexandru|Andrei|David|Denis|Florin|Ionut|Mihai|Radu|Stefan|Vlad", "Popescu|Ionescu|Popa|Radu|Dumitru|Stan|Stoica|Gheorghe|Munteanu|Marin"],
  russia: ["Aleksandr|Andrei|Artem|Daniil|Ivan|Maksim|Mikhail|Nikita|Sergei|Timur", "Ivanov|Smirnov|Kuznetsov|Popov|Sokolov|Lebedev|Kozlov|Novikov|Morozov|Petrov"],
  "san-marino": ["Alessandro|Andrea|Davide|Filippo|Lorenzo|Luca|Marco|Matteo|Nicola|Tommaso", "Rossi|Bianchi|Gatti|Gasperoni|Cappelli|Guidi|Bollini|Cecchini|Fabbri|Righi"],
  scotland: ["Callum|Cameron|Euan|Fraser|Jamie|Lewis|Logan|Rory|Scott|Taylor", "Campbell|Stewart|Robertson|Thomson|Anderson|MacDonald|Wilson|Murray|Fraser|Morrison"],
  serbia: ["Aleksa|Filip|Luka|Marko|Mihajlo|Nemanja|Nikola|Stefan|Uroš|Vuk", "Jovanović|Petrović|Nikolić|Marković|Đorđević|Ilić|Stojanović|Pavlović|Milošević|Simić"],
  slovakia: ["Adam|Filip|Jakub|Lukas|Martin|Matej|Michal|Patrik|Samuel|Tomas", "Varga|Kováč|Tóth|Nagy|Baláž|Horváth|Szabó|Molnár|Polák|Kollár"],
  slovenia: ["Aljaž|Anže|Jan|Luka|Mark|Matej|Miha|Nejc|Tilen|Žan", "Novak|Horvat|Kovačič|Krajnc|Zupančič|Potočnik|Mlakar|Vidmar|Kos|Golob"],
  spain: ["Adrián|Álvaro|Daniel|Hugo|Iker|Javier|Marco|Pablo|Sergio|Unai", "García|Rodríguez|González|Fernández|López|Martínez|Sánchez|Pérez|Gómez|Martin"],
  sweden: ["Albin|Anton|Axel|Elias|Erik|Hugo|Isak|Leo|Oliver|William", "Andersson|Johansson|Karlsson|Nilsson|Eriksson|Larsson|Olsson|Persson|Svensson|Gustafsson"],
  switzerland: ["Andrin|Fabian|Jonas|Luca|Matteo|Noah|Nicolas|Silvan|Simon|Yann", "Müller|Meier|Schmid|Keller|Weber|Huber|Meyer|Steiner|Frei|Baumann"],
  turkiye: ["Ahmet|Arda|Baran|Burak|Can|Deniz|Emir|Kerem|Mehmet|Yusuf", "Yılmaz|Kaya|Demir|Şahin|Çelik|Yıldız|Yıldırım|Öztürk|Aydın|Özdemir"],
  ukraine: ["Andrii|Artem|Danylo|Denys|Maksym|Mykhailo|Oleksandr|Serhii|Taras|Vladyslav", "Shevchenko|Kovalenko|Bondarenko|Tkachenko|Kovalchuk|Kravchenko|Boyko|Melnyk|Klymenko|Moroz"],
  wales: ["Cai|Dafydd|Dylan|Evan|Gethin|Harri|Ieuan|Jac|Osian|Rhys", "Davies|Jones|Williams|Evans|Thomas|Roberts|Lewis|Hughes|Morgan|Price"]
};

export const NATION_NAME_POOLS: Record<string, NationNamePool> = Object.fromEntries(
  Object.entries(raw).map(([nation, [given, family]]) => [
    nation,
    { given: given.split("|"), family: family.split("|") }
  ])
);

export function createFullName(nation: string, next: () => number): string {
  const pool = NATION_NAME_POOLS[nation] ?? NATION_NAME_POOLS.england;
  const given = pool.given[Math.floor(next() * pool.given.length)];
  const family = pool.family[Math.floor(next() * pool.family.length)];
  const middle = next() < 0.13 ? ` ${pool.given[Math.floor(next() * pool.given.length)]}` : "";
  const suffix = nation === "iceland" && next() < 0.22 ? (next() < 0.5 ? "son" : "dóttir") : "";
  return `${given}${middle} ${family}${suffix}`;
}
