// Fictional material catalogue. Prices are illustrative demonstration figures, not market prices.
// key | name | category | unit | grade | specification | price (R, excl. VAT) | mass per unit (kg)
const RAW = `
cem-425n|Cement 42.5N 50 kg|Cement and concrete|bag|42.5N|CEM II 42.5N, 50 kg bag, SANS 50197-1|106|50
cem-325n|Cement 32.5N 50 kg|Cement and concrete|bag|32.5N|CEM IV 32.5N, 50 kg bag, SANS 50197-1|92|50
cem-525n|Cement 52.5N 50 kg|Cement and concrete|bag|52.5N|CEM I 52.5N, 50 kg bag, SANS 50197-1|128|50
rmx-15|Readymix concrete 15 MPa|Cement and concrete|m³|15MPa|15 MPa / 19 mm, 75 mm slump|1395|2400
rmx-25|Readymix concrete 25 MPa|Cement and concrete|m³|25MPa|25 MPa / 19 mm, 75 mm slump|1540|2400
rmx-30|Readymix concrete 30 MPa pump mix|Cement and concrete|m³|30MPa|30 MPa / 19 mm pumpable, 100 mm slump|1690|2400
rmx-35|Readymix concrete 35 MPa pump mix|Cement and concrete|m³|35MPa|35 MPa / 19 mm pumpable, 100 mm slump|1810|2400
agg-g7|G7 selected fill|Aggregates|ton|G7|G7 natural gravel, COLTO|118|1000
agg-g5|G5 subbase gravel|Aggregates|ton|G5|G5 natural gravel, COLTO, 95% Mod AASHTO|168|1000
agg-g4|G4 base gravel|Aggregates|ton|G4|G4 crushed / natural gravel, COLTO|212|1000
agg-g2|G2 crushed stone base|Aggregates|ton|G2|G2 graded crushed stone, COLTO|284|1000
agg-dump|Dump rock 100–300 mm|Aggregates|ton|DR300|Hard durable rock, 100–300 mm|196|1000
cru-9|Crusher stone 9.5 mm|Crusher stone|ton|9.5mm|9.5 mm concrete stone, SANS 1083|328|1000
cru-13|Crusher stone 13.2 mm|Crusher stone|ton|13.2mm|13.2 mm concrete stone, SANS 1083|318|1000
cru-19|Crusher stone 19 mm|Crusher stone|ton|19mm|19 mm concrete stone, SANS 1083|305|1000
cru-26|Crusher stone 26.5 mm|Crusher stone|ton|26.5mm|26.5 mm concrete stone, SANS 1083|298|1000
cru-dust|Crusher dust|Crusher stone|ton|CDUST|Crusher dust, 0–6 mm|172|1000
snd-river|Washed river sand|Sand|ton|RIVER|Washed river sand, SANS 1083|258|1000
snd-build|Building sand|Sand|ton|BUILD|Building sand for mortar and plaster|214|1000
snd-fill|Filling sand|Sand|ton|FILL|Clean filling sand|128|1000
snd-bed|Pipe bedding sand|Sand|ton|BED|Selected granular bedding, SANS 1200 LB|188|1000
brk-stock|Clay stock brick|Bricks|each|NFP|Imperial NFP clay stock, 222×106×73 mm|2.65|3
brk-nfx|Clay NFX brick|Bricks|each|NFX|NFX clay brick, 14 MPa|3.45|3.2
brk-face|Clay face brick|Bricks|each|FBS|FBS face brick, 222×106×73 mm|6.4|3.1
brk-cem|Cement stock brick 14 MPa|Bricks|each|14MPa|Cement stock brick, 14 MPa|1.98|3.2
blk-140|Concrete block 140 mm hollow|Concrete blocks|each|140-7MPa|390×140×190 mm hollow block, 7 MPa, SANS 1215|13.9|13
blk-190|Concrete block 190 mm hollow|Concrete blocks|each|190-7MPa|390×190×190 mm hollow block, 7 MPa, SANS 1215|18.2|17
blk-90|Concrete block 90 mm solid|Concrete blocks|each|90-7MPa|390×90×190 mm solid block, 7 MPa|11.2|13.5
blk-ret|Retaining wall block|Concrete blocks|each|RET350|Interlocking earth-retaining block 350 mm|34.5|29
blk-pav60|Interlocking paver 60 mm|Concrete blocks|m²|60-25MPa|60 mm interlocking paver, 25 MPa|168|132
blk-pav80|Interlocking paver 80 mm|Concrete blocks|m²|80-35MPa|80 mm interlocking paver, 35 MPa|228|176
reb-y10|Rebar Y10 cut and bent|Reinforcing steel|ton|Y450|Y10 high-yield 450 MPa, SANS 920, cut and bent|15850|1000
reb-y12|Rebar Y12 cut and bent|Reinforcing steel|ton|Y450|Y12 high-yield 450 MPa, SANS 920, cut and bent|15600|1000
reb-y16|Rebar Y16 cut and bent|Reinforcing steel|ton|Y450|Y16 high-yield 450 MPa, SANS 920, cut and bent|15450|1000
reb-r8|Rebar R8 stirrups|Reinforcing steel|ton|R250|R8 mild steel 250 MPa, SANS 920|16400|1000
reb-193|Welded mesh Ref 193|Reinforcing steel|sheet|REF193|Ref 193 welded mesh, 6.0 × 2.4 m, SANS 1024|905|28
reb-395|Welded mesh Ref 395|Reinforcing steel|sheet|REF395|Ref 395 welded mesh, 6.0 × 2.4 m, SANS 1024|1790|57
reb-wire|Tying wire 1.6 mm|Reinforcing steel|roll|1.6mm|Annealed tying wire, 50 kg roll|1180|50
str-ipe200|IPE 200 beam|Structural steel|m|S355JR|IPE 200, S355JR|486|22.4
str-h152|H-section 152×152×23|Structural steel|m|S355JR|152×152×23 H-section, S355JR|512|23
str-pfc|Channel 180×70|Structural steel|m|S355JR|180×70 PFC, S355JR|448|21
str-ang|Equal angle 70×70×6|Structural steel|m|S355JR|70×70×6 equal angle, S355JR|148|6.4
str-plate|Base plate 10 mm|Structural steel|each|S355JR|300×300×10 mm base plate, drilled|265|7.1
str-lip|Lipped channel 125×50×20×2|Structural steel|m|CR|Cold-formed lipped channel purlin|96|3.8
pip-110|uPVC sewer pipe 110 mm|Pipes|each|CL34-110|110 mm × 6 m heavy-duty Class 34, SANS 791|385|11
pip-160|uPVC sewer pipe 160 mm|Pipes|each|CL34-160|160 mm × 6 m heavy-duty Class 34, SANS 791|742|23
pip-hdpe63|HDPE pipe 63 mm PN12.5|Pipes|m|PN12.5|63 mm HDPE PE100 PN12.5, SANS 4427|58|1.1
pip-450|Concrete pipe 450 mm 75D|Pipes|each|75D-450|450 mm × 2.44 m spigot and socket, 75D, SANS 677|1685|620
pip-600|Concrete pipe 600 mm 100D|Pipes|each|100D-600|600 mm × 2.44 m spigot and socket, 100D, SANS 677|2790|1050
pip-900|Concrete pipe 900 mm 100D|Pipes|each|100D-900|900 mm × 2.44 m spigot and socket, 100D, SANS 677|5380|2050
drn-kerb|Barrier kerb Fig. 3|Drainage materials|m|FIG3|Precast barrier kerb Fig. 3, SANS 927|128|95
drn-mount|Mountable kerb Fig. 8|Drainage materials|m|FIG8|Precast mountable kerb Fig. 8, SANS 927|118|82
drn-chan|V-drain channel|Drainage materials|m|VDR|Precast V-drain channel 600 mm|205|140
drn-man|Precast manhole ring 1000 mm|Drainage materials|each|MH1000|1000 mm diameter × 500 mm ring, SANS 1294|1180|480
drn-cover|Manhole cover and frame, heavy duty|Drainage materials|each|D400|Ductile iron, Class D400|2650|72
drn-grid|Catchpit grid and frame|Drainage materials|each|C250|Ductile iron grid and frame, Class C250|1840|48
drn-gabion|Gabion basket 2×1×1 m|Drainage materials|each|GAL27|Galvanised 2.7 mm wire, 80 × 100 mm mesh|890|14
rod-prime|MC-30 prime|Road construction materials|litre|MC30|MC-30 cut-back prime, SANS 4001-BT2|22.5|0.95
rod-emul|Bitumen emulsion SS60|Road construction materials|litre|SS60|Anionic stable-grade emulsion SS60|17.8|1.01
rod-asph|Hot-mix asphalt continuously graded|Road construction materials|ton|COLTO-M|Continuously graded medium, COLTO|1920|1000
rod-cold|Cold-mix asphalt 25 kg|Road construction materials|bag|COLD|Cold-mix asphalt, 25 kg bag|128|25
rod-lime|Road lime|Road construction materials|ton|LIME|Hydrated road lime, SANS 824|3150|1000
rod-stab|Stabilising cement CEM II 32.5|Road construction materials|ton|STAB|CEM II 32.5 for stabilisation, bulk bags|1890|1000
ear-geo|Geotextile A4 non-woven|Earthworks materials|m²|A4|Non-woven geotextile grade A4, 210 g/m²|19.8|0.21
ear-grid|Biaxial geogrid 30/30|Earthworks materials|m²|30/30|Biaxial geogrid 30/30 kN/m|34.5|0.3
ear-dpm|Damp-proof membrane 250 µm|Earthworks materials|roll|250UM|250 µm, 6 × 30 m, SANS 952 Type C|1240|42
ear-subsoil|Subsoil drain pipe 110 mm|Earthworks materials|m|DR110|110 mm perforated drainex pipe|34|0.6
ear-top|Screened topsoil|Earthworks materials|m³|TOP|Screened topsoil|285|1400
hir-tlb|TLB hire (wet)|Plant hire|day|TLB|4×4 TLB with operator, fuel included|3950|0
hir-exc20|Excavator 20 t hire (wet)|Plant hire|day|EXC20|20 t tracked excavator with operator|7800|0
hir-roller|Vibratory roller 12 t hire|Plant hire|day|ROL12|12 t smooth-drum roller with operator|5200|0
hir-grader|Motor grader hire|Plant hire|day|GR140|140-class motor grader with operator|8600|0
hir-tipper|Tipper truck 10 m³ hire|Plant hire|day|TIP10|10 m³ tipper with driver|4650|0
hir-pump|Concrete boom pump 36 m hire|Plant hire|day|PUMP36|36 m boom pump with crew|11800|0
hir-water|Water cart 16,000 litre hire|Plant hire|day|WC16|16,000 litre water cart with driver|4100|0
eqp-compact|Plate compactor 90 kg|Construction equipment|each|PC90|90 kg petrol plate compactor|14850|90
eqp-rammer|Trench rammer|Construction equipment|each|TR70|70 kg petrol trench rammer|27900|70
eqp-poker|Poker vibrator 45 mm|Construction equipment|each|PV45|Petrol drive unit with 45 mm poker|8950|38
eqp-mixer|Concrete mixer 400 litre|Construction equipment|each|MX400|400 litre diesel mixer|32500|340
eqp-gen|Generator 6.5 kVA|Construction equipment|each|GEN65|6.5 kVA petrol generator|15900|88
eqp-level|Automatic level with tripod|Construction equipment|each|AL32|32× automatic level, tripod and staff|7450|9
gen-ply|Shutterply 18 mm|General construction supplies|sheet|SP18|18 mm film-faced shutterply, 2440 × 1220|785|32
gen-prop|Steel prop 2.0–3.5 m|General construction supplies|each|PR35|Adjustable steel prop, 2.0–3.5 m|415|18
gen-timber|SA pine 38×114 S5|General construction supplies|m|S5|SA pine 38 × 114 mm, stress grade S5|38|2.2
gen-spacer|Concrete cover spacers 40 mm|General construction supplies|bag|SP40|40 mm cover, bag of 250|245|9
gen-curing|Curing compound 25 litre|General construction supplies|drum|CC25|White-pigmented curing compound|895|26
gen-barrier|Orange barrier netting|General construction supplies|roll|BN50|1 m × 50 m barrier netting|365|6
gen-epoxy|Epoxy grout 5 kg|General construction supplies|item|EP5|High-strength non-shrink epoxy grout|690|5
`;
export const CATALOGUE = RAW.trim().split("\n").map((l) => {
  const [key, name, category, unit, grade, spec, price, mass] = l.split("|");
  return { key, id: `mat-${key}`, name, category, unit, grade, spec, price: Number(price), massKg: Number(mass) };
});
export const PREFIX: Record<string, string> = { "Cement and concrete": "CEM", Aggregates: "AGG", "Crusher stone": "CRU", Sand: "SND", Bricks: "BRK", "Concrete blocks": "BLK", "Reinforcing steel": "REB", "Structural steel": "STR", Pipes: "PIP", "Drainage materials": "DRN", "Road construction materials": "ROD", "Earthworks materials": "EAR", "Plant hire": "HIR", "Construction equipment": "EQP", "General construction supplies": "GEN" };

type Sup = { id: string; name: string; contact: string; town: string; cats: string[]; only?: string[]; terms: number; preferred?: boolean; del: [number, number, number]; level: number; reliability: number };
/** Fictional suppliers. `level` scales catalogue prices; `del` = [base fee, rate per km, truck tonnes]. */
export const SUPPLIERS: Sup[] = [
  { id: "sup-highveld", name: "Highveld Cement Depot", contact: "Riaan Coetzee", town: "Emalahleni", cats: ["Cement and concrete"], only: ["cem-"], terms: 0, del: [1450, 34, 15], level: 0.93, reliability: 0.78 },
  { id: "sup-ubuntu", name: "Ubuntu Builders Supply", contact: "Lerato Mokoena", town: "Midrand", cats: ["Cement and concrete", "Sand", "Bricks", "Concrete blocks", "General construction supplies"], only: ["cem-", "snd-", "brk-", "blk-", "gen-"], terms: 2, preferred: true, del: [950, 28, 30], level: 1.0, reliability: 0.95 },
  { id: "sup-tshwane", name: "Tshwane Trade Materials", contact: "Anele Zulu", town: "Pretoria", cats: ["Cement and concrete", "Concrete blocks", "Bricks", "General construction supplies"], only: ["cem-", "blk-", "brk-", "gen-"], terms: 1, preferred: true, del: [900, 26, 15], level: 1.06, reliability: 0.97 },
  { id: "sup-value", name: "ValueBuild Wholesale", contact: "Imraan Patel", town: "Germiston", cats: ["Cement and concrete", "General construction supplies", "Bricks"], only: ["cem-", "gen-", "brk-"], terms: 0, del: [1100, 30, 15], level: 0.9, reliability: 0.82 },
  { id: "sup-kopanong", name: "Kopanong Readymix", contact: "Sipho Radebe", town: "Centurion", cats: ["Cement and concrete"], only: ["rmx-"], terms: 2, preferred: true, del: [650, 24, 15], level: 1.0, reliability: 0.93 },
  { id: "sup-batchline", name: "Batchline Concrete", contact: "Marlene Fourie", town: "Kempton Park", cats: ["Cement and concrete"], only: ["rmx-"], terms: 1, del: [700, 27, 15], level: 0.97, reliability: 0.88 },
  { id: "sup-magalies", name: "Magalies Aggregates", contact: "Johan van Wyk", town: "Brits", cats: ["Aggregates", "Crusher stone", "Sand", "Earthworks materials"], only: ["agg-", "cru-", "snd-", "ear-top"], terms: 2, del: [1200, 30, 30], level: 0.9, reliability: 0.86 },
  { id: "sup-jukskei", name: "Jukskei Quarries", contact: "Precious Ndlovu", town: "Midrand", cats: ["Aggregates", "Crusher stone", "Sand"], only: ["agg-", "cru-", "snd-"], terms: 2, preferred: true, del: [850, 28, 30], level: 1.0, reliability: 0.94 },
  { id: "sup-terra", name: "Terrabase Earthworks Supply", contact: "Kagiso Molefe", town: "Centurion", cats: ["Earthworks materials", "Aggregates", "Road construction materials", "Sand"], only: ["ear-", "agg-", "rod-", "snd-"], terms: 2, preferred: true, del: [900, 27, 30], level: 1.02, reliability: 0.92 },
  { id: "sup-rooiklip", name: "Rooiklip Brick and Block", contact: "Dirk Pretorius", town: "Vereeniging", cats: ["Bricks", "Concrete blocks"], only: ["brk-", "blk-"], terms: 1, del: [1250, 32, 15], level: 0.92, reliability: 0.84 },
  { id: "sup-letlhabile", name: "Letlhabile Blockworks", contact: "Boitumelo Kgosi", town: "Brits", cats: ["Concrete blocks", "Drainage materials"], only: ["blk-", "drn-kerb", "drn-mount", "drn-chan"], terms: 1, del: [1050, 26, 30], level: 0.96, reliability: 0.9 },
  { id: "sup-steelline", name: "Steelline Reinforcing", contact: "Farhana Ismail", town: "Boksburg", cats: ["Reinforcing steel"], terms: 2, preferred: true, del: [1400, 30, 15], level: 1.0, reliability: 0.95 },
  { id: "sup-ironridge", name: "Ironridge Steel", contact: "Pieter Naudé", town: "Germiston", cats: ["Structural steel", "Reinforcing steel"], terms: 3, del: [1500, 31, 15], level: 0.97, reliability: 0.87 },
  { id: "sup-flowline", name: "Flowline Pipes and Drainage", contact: "Thandi Sithole", town: "Johannesburg", cats: ["Pipes", "Drainage materials"], terms: 2, preferred: true, del: [1150, 29, 15], level: 1.0, reliability: 0.93 },
  { id: "sup-aquatrench", name: "Aquatrench Supplies", contact: "Gareth Pillay", town: "Kempton Park", cats: ["Pipes", "Drainage materials", "Earthworks materials"], terms: 1, del: [1050, 30, 15], level: 0.96, reliability: 0.85 },
  { id: "sup-bushveld", name: "Bushveld Road Products", contact: "Elsa Marais", town: "Rustenburg", cats: ["Road construction materials", "Aggregates"], only: ["rod-", "agg-g"], terms: 2, del: [1600, 33, 30], level: 0.94, reliability: 0.88 },
  { id: "sup-plantpro", name: "PlantPro Hire", contact: "Themba Khumalo", town: "Pretoria", cats: ["Plant hire", "Construction equipment"], terms: 1, preferred: true, del: [2400, 38, 20], level: 1.0, reliability: 0.94 },
  { id: "sup-gauteq", name: "Gauteq Equipment", contact: "Michelle Jacobs", town: "Boksburg", cats: ["Plant hire", "Construction equipment", "Structural steel"], only: ["hir-", "eqp-", "str-"], terms: 3, del: [2100, 36, 20], level: 0.95, reliability: 0.83 },
];

/**
 * Hand-set offers for the presentation scenario so the trade-offs in the brief occur in the data:
 * cheapest unit price ≠ cheapest landed cost, dearer-but-faster, wrong specification, short stock.
 * [supplier, material key, price, stock, lead days, grade, spec, docs]
 */
export const FIXED_OFFERS: [string, string, number, number, number, string | null, string | null, "Verified" | "Pending" | "Expired" | "Missing"][] = [
  ["sup-highveld", "cem-425n", 98.5, 320, 6, null, null, "Verified"],
  ["sup-ubuntu", "cem-425n", 104.9, 1400, 3, null, null, "Verified"],
  ["sup-tshwane", "cem-425n", 111.5, 900, 1, null, null, "Verified"],
  ["sup-value", "cem-425n", 95.75, 2200, 4, "32.5N", "CEM IV 32.5N supplied as substitute, 50 kg bag", "Pending"],
  ["sup-magalies", "cru-19", 272, 600, 4, null, null, "Verified"],
  ["sup-jukskei", "cru-19", 306, 950, 2, null, null, "Verified"],
  ["sup-rooiklip", "blk-140", 12.4, 9000, 7, null, null, "Expired"],
  ["sup-ubuntu", "blk-140", 14.6, 1500, 3, null, null, "Verified"],
  ["sup-tshwane", "blk-140", 14.95, 4200, 1, null, null, "Verified"],
  ["sup-letlhabile", "blk-140", 13.2, 6500, 4, null, null, "Verified"],
  ["sup-magalies", "agg-g5", 148, 3200, 4, null, null, "Verified"],
  ["sup-jukskei", "agg-g5", 171, 2600, 2, null, null, "Verified"],
  ["sup-terra", "agg-g5", 166, 1800, 2, null, null, "Verified"],
  ["sup-bushveld", "agg-g5", 139, 420, 6, "G6", "G6 natural gravel offered as alternative", "Pending"],
];
