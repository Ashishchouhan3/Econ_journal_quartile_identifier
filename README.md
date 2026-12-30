# Econ Journal Badge

A Firefox extension that shows how a journal ranks in economics, next to each result on Google Scholar.

`Econ Q1 · SJR 23.49 · ABDC A*`

Q1 is green, Q2 yellow, Q3 orange and Q4 red. The quartile is the one for Economics and Econometrics, not the journal's best quartile in any field. The **+** button shows the quartile and position in every field, H-index, citations per document, publisher, open access status and a link to Scimago.

## Install

1. Open this page in Firefox (version 140 or later).
2. Click [**Install the latest version**](../../releases/latest/download/econ-journal-badge.xpi) and accept the prompts.
3. On the page that opens, click **Download from Scimago**. The ABDC list is optional.

The extension stays installed after a restart and updates itself when a new version is released here.

## Reading the badge

| Badge | Meaning |
|---|---|
| `Econ Q1` | Quartile in Economics and Econometrics |
| `Econ misc Q1` | Scimago lists the journal under Economics, Econometrics and Finance (miscellaneous), as with the American Economic Journals |
| `Finance Q1` | Listed under Finance, not Economics and Econometrics |
| `Not in Econ` | Ranked in other fields only. The best one is shown |
| Dashed border | Scholar shortened the name and only one listed journal fits |
| `? 3 journals fit this name` | Several fit. Press + to see them |
| `Not listed` | The name is not in your Scimago or ABDC file |

## Keeping the rankings current

Once a week the extension compares your data with the first page of Scimago's Economics and Econometrics ranking. If Scimago has a newer year or revised values, a red **!** appears on the toolbar icon. Click the icon, then **All journals and data files**, then **Update from Scimago**. After a new year is loaded, the page lists the economics journals that changed quartile.

## Privacy

Matching happens on your computer. The extension contacts scimagojr.com for the rankings, and Firefox contacts GitHub for new versions. Your searches are not sent anywhere.

## Releasing a new version

The release runs on GitHub and needs two repository secrets, `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`, from <https://addons.mozilla.org/developers/addon/api/key/>. To release, raise `version` in `src/manifest.json` and commit to `main`. Mozilla signs each version number only once.

## Data

The rankings are not included in this repository. They come from [SCImago Journal & Country Rank](https://www.scimagojr.com) and the [ABDC Journal Quality List](https://abdc.edu.au/abdc-journal-quality-list/), and belong to their publishers. This project is not affiliated with either.
