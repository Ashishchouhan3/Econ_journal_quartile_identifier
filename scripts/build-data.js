// Turns the Scimago CSV into the list that ships with the extension.
const fs = require("fs"), E = require("../src/core.js");
const d = E.parseScimago(E.parseCSV(fs.readFileSync(process.argv[2], "utf8")));
const econ = d.rows.filter(j => j.ca.some(c => c[0] === E.ECON)).length;
if (d.rows.length < 10000) throw new Error(`Only ${d.rows.length} journals. Download the list with all subject areas selected.`);
if (!d.year || econ < 300) throw new Error("The year or the economics category is missing from the file.");
const out = __dirname + "/../src/data/scimago.json";
if (fs.existsSync(out) && JSON.parse(fs.readFileSync(out)).year > d.year) throw new Error("This file is older than the list already in the extension.");
fs.mkdirSync(__dirname + "/../src/data", { recursive: true });
fs.writeFileSync(out, JSON.stringify(E.pack(d, Date.now())));
console.log(`${d.rows.length} journals, ${econ} in Economics and Econometrics, ${d.year} data`);
