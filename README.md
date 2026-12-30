# Econ Journal Badge

See how a journal ranks **in economics** while you search Google Scholar. A Firefox extension.

Each result gets three small tags:

> **`Econ Q1`** **`SJR 23.49`** **`ABDC A*`**

- **Econ Q1** is the Scimago quartile in *Economics and Econometrics*. Many tools show a journal's best quartile in any field, which can come from outside economics.
- **SJR** is the Scimago score.
- **ABDC** is the rating from the Australian Business Deans Council, deeper purple for higher ratings.

Press **+** for the quartile and position in every field, H-index, citations per document, ISSN, publisher and open access status.

## Install

1. Open this page in Firefox 140 or later.
2. Click **[Install the latest version](../../releases/latest/download/econ-journal-badge.xpi)** and accept the prompts.

There is nothing to set up. It updates itself.

## What the badges mean

| You see | It means |
|---|---|
| 🟩 Q1 🟨 Q2 🟧 Q3 🟥 Q4 | Quartile in economics |
| `Econ misc` or `Finance` | Not in Economics and Econometrics, but in one of Scimago's two neighboring categories. The American Economic Journals are in `Econ misc` |
| ⬜ `Not in Econ` | Ranked only in other fields. The best one is shown |
| Dashed border | Matched from a shortened or abbreviated name |
| `?` | The name is cut short and the journal could not be confirmed. Press **+** for the possibilities |
| `Not listed` | In neither Scimago nor ABDC, such as most working papers |

## Look up any journal

Click the toolbar icon and type a name, an abbreviation (`J Dev Econ`), initials (`AJAE`) or an ISSN. **All journals and data files** opens a table you can filter by field, quartile and ABDC rating.

## Common questions

**Scholar cuts off journal names. How are they identified?**
From the ISSN, DOI or journal code in the paper's link, checked against the ISSNs in Scimago and ABDC. If the link does not settle it, the paper is looked up on [Crossref](https://www.crossref.org), which can take a few seconds. Journals confirmed once are recognized at once afterwards.

**How current are the rankings?**
A new Scimago year arrives as an update to the extension. A red **!** on the toolbar icon means a newer ranking is out or due. The ABDC list is checked every 30 days.

**What leaves my computer?**
When a name is cut short or not recognized, the paper's DOI or title goes to Crossref. You can turn this off on the data page. The ABDC list is fetched from abdc.edu.au, and updates come from GitHub. Nothing is sent to the author.

**A badge is wrong or missing.**
Please open an [issue](../../issues) with the line as Scholar shows it.

## Sources

SCImago, (n.d.). SJR — SCImago Journal & Country Rank [Portal]. Retrieved from https://www.scimagojr.com. Used for non-commercial purposes.

ABDC Journal Quality List, [Australian Business Deans Council](https://abdc.edu.au/abdc-journal-quality-list/). Not included in this repository.

This project is not affiliated with SCImago, the ABDC, Crossref or Google. To release a new version, see [scripts/README.md](scripts/README.md).
