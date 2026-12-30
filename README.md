# Journal Quartile Rank

See each journal's quartile **in your subject** while you search Google Scholar. For Firefox, Chrome, Edge and Brave.

Pick any of Scimago's subjects, and every result shows where its journal stands in it:

> **`Soil Science Q1`** **`SJR 1.85`**

In economics, finance and business, you also see the ABDC rating:

> **`Econ Q1`** **`SJR 23.49`** **`ABDC A*`**

Many tools show a journal's best quartile in any field, which may have nothing to do with yours. This one shows the quartile in the subject you choose, and says so when a journal is not ranked there.

Press **+** for the quartile and position in every field, H-index, citations per document, ISSN, publisher and open access status.

## Install

**Firefox** (140 or later): open this page in Firefox, click **[Install for Firefox](../../releases/latest/download/journal-quartile-rank.xpi)** and accept the prompts. It updates itself.

**Chrome, Edge or Brave:**

1. Download **[the Chrome version](../../releases/latest/download/journal-quartile-rank-chrome.zip)** and extract it to a folder you will keep.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose that folder.

To update, replace the files in the folder and press the reload arrow on the extension's card.

A page then opens where you **choose your subject**. That is the only step.

## What the tags mean

| You see | It means |
|---|---|
| 🟩 Q1 🟨 Q2 🟧 Q3 🟥 Q4 | Scimago quartile in your subject |
| `SJR` | Scimago's score for the journal |
| `ABDC` | Rating from the Australian Business Deans Council, deeper purple for higher ratings. Only with economics, finance and business subjects |
| ⬜ `Other field` | Not ranked in your subject. The best other field is shown |
| Dashed border | Matched from a shortened or abbreviated name |
| `?` | The name is cut short and the journal could not be confirmed. Press **+** for the possibilities |
| `Not listed` | Not in the lists, such as most working papers |

With Economics and Econometrics, `Econ misc` and `Finance` mark journals in Scimago's two neighboring categories. The American Economic Journals are in `Econ misc`.

## Look up any journal

Click the toolbar icon and type a name, an abbreviation (`J Dev Econ`), initials (`AJAE`) or an ISSN. **All journals and data files** opens a table you can filter by field and quartile.

## Common questions

**How do I change my subject?**
Click the toolbar icon, then **All journals and data files**, and pick it at the top. *Any subject* shows each journal's best quartile and the field it comes from.

**Scholar cuts off journal names. How are they identified?**
From the ISSN, DOI or journal code in the paper's link. If the link does not settle it, the paper is looked up on [Crossref](https://www.crossref.org), which can take a few seconds. Journals confirmed once are recognized at once afterwards.

**How current are the rankings?**
A new Scimago year arrives with a new version of the extension. A red **!** on the toolbar icon means a newer ranking is out or due. The ABDC list is checked every 30 days.

**What leaves my computer?**
When a name is cut short or not recognized, the paper's DOI or title goes to Crossref. You can turn this off on the data page. With economics and business subjects, the ABDC list is fetched from abdc.edu.au. Firefox gets updates from GitHub. Nothing is sent to the author. See the [privacy policy](scripts/PRIVACY.md).

**A tag is wrong or missing.**
Please open an [issue](../../issues) with the line as Scholar shows it.

## Sources

SCImago, (n.d.). SJR — SCImago Journal & Country Rank [Portal]. Retrieved from https://www.scimagojr.com. Used for non-commercial purposes.

ABDC Journal Quality List, [Australian Business Deans Council](https://abdc.edu.au/abdc-journal-quality-list/). Not included in this repository.

This project is not affiliated with SCImago, the ABDC, Crossref or Google. To release a new version, see [scripts/README.md](scripts/README.md).
