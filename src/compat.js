/* Chrome calls the extension interface "chrome", Firefox "browser". */
if (typeof browser === "undefined") globalThis.browser = chrome;
