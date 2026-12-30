# Releasing

Everything runs on GitHub when a file is uploaded to the top folder of this repository.

- **New Scimago year:** upload the CSV from [Scimago](https://www.scimagojr.com/journalrank.php), downloaded with all subject areas selected. The list is rebuilt and the version number goes up by itself.
- **New code:** upload the update zip, or edit the files and raise `version` in `src/manifest.json`. Mozilla signs each version number only once.
- **Never upload the ABDC list.** The ABDC reserves all rights to it.

Each release holds the Firefox file and `journal-quartile-rank-chrome.zip`. To put the Chrome version in the store, see [chrome-store.md](chrome-store.md).

Signing needs two repository secrets, `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`, from <https://addons.mozilla.org/developers/addon/api/key/>.

Scimago's data may be used for non-commercial purposes only, so the extension has to stay free.
