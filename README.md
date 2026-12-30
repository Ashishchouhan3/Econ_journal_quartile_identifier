# Econ Journal Badge

A Firefox extension that shows how a journal ranks in economics, next to each result on Google Scholar.

`Econ Q1 · SJR 23.49 · ABDC A*`

Q1 is green, Q2 yellow, Q3 orange and Q4 red. The quartile is the one for Economics and Econometrics, not the journal's best quartile in any field. The **+** button shows the quartile and position in every field, H-index, citations per document, publisher, open access status and a link to Scimago.

## Install

1. Open this page in Firefox (version 140 or later).
2. Click [**Install the latest version**](../../releases/latest/download/econ-journal-badge.xpi) and accept the prompts.

That is all. Search Google Scholar and the badges appear. The Scimago list is built in, and the ABDC list is fetched from abdc.edu.au in the background. The extension stays installed after a restart and updates itself.

## Reading the badge

| Badge | Meaning |
|---|---|
| `Econ Q1` | Quartile in Economics and Econometrics |
| `Econ misc Q1` | Scimago lists the journal under Economics, Econometrics and Finance (miscellaneous), as with the American Economic Journals |
| `Finance Q1` | Listed under Finance, not Economics and Econometrics |
| `Not in Econ` | Ranked in other fields only. The best one is shown |
| Dashed border | Scholar shortened or abbreviated the name and only one listed journal fits |
| `? 3 journals fit this name` | Several fit. Press + to see them |
| `Not listed` | The name is in neither Scimago nor ABDC |

## How names are matched

Full names and abbreviations such as `Am. J. Agric. Econ.` are matched on your computer. When Scholar cuts a name so short that several journals fit, the extension asks [Crossref](https://www.crossref.org) for the paper and matches the journal by ISSN. The title, year and visible part of the name must all agree, otherwise you see a `?`. The toolbar search also takes an ISSN or initials such as `AJAE`.

## Keeping the rankings current

New Scimago rankings arrive with new versions of the extension. Whenever you open a Scimago ranking page, the extension also compares it with your list and offers to update it if Scimago has something newer. A red **!** on the toolbar icon means a newer ranking is out or should be by now. New ABDC lists are looked for every 30 days.

## Privacy

- **Crossref** receives the title and first author of a paper when its journal name is too short to identify. You can turn this off on the extension's data page.
- **abdc.edu.au** is contacted to fetch the ABDC list.
- Firefox contacts GitHub for new versions.

Nothing else leaves your computer, and nothing is sent to the author of this extension.

## Releasing a new version

The release runs on GitHub and needs two repository secrets, `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`, from <https://addons.mozilla.org/developers/addon/api/key/>. 

- **New Scimago year:** download the CSV from Scimago with all subject areas selected and upload it to the top folder of this repository. The list is rebuilt, the version number goes up and a release follows.
- **Code change:** raise `version` in `src/manifest.json` and commit to `main`. Mozilla signs each version number only once.

## Data

Journal rankings come from SCImago, (n.d.). SJR — SCImago Journal & Country Rank [Portal]. Retrieved from https://www.scimagojr.com. They may be used for non-commercial purposes with citation, so please keep this extension free.

The ABDC Journal Quality List belongs to the Australian Business Deans Council and is not included here. Each browser fetches it from the ABDC's own website.

This project is not affiliated with SCImago, the ABDC, Crossref or Google.
