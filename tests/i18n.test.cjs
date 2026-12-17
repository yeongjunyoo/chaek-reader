const { test } = require("node:test");
const assert = require("node:assert/strict");
const { translate: t, translateMessage: tm } = require("../desktop/i18n.mjs");

test("English interpolation preserves positional arguments and book metadata", () => {
  assert.equal(t("All Books"), "All Books");
  assert.equal(t("Read {0}", ["All Books"]), "Read All Books");
  assert.equal(t("Read {0}", ["My {1} 한국어 책"]), "Read My {1} 한국어 책");
  assert.equal(t("{1} then {0}", ["first", "second"]), "second then first");
  assert.equal(t("Keep {0}", []), "Keep {0}");
  assert.equal(t("Unknown text"), "Unknown text");
});

test("stored English service messages survive nested IPC errors", () => {
  const message =
    "Could not load the library: Cloud book SHA-256 verification failed";
  assert.equal(tm(message), message);
  assert.equal(tm("Added 3 books"), "Added 3 books");
  assert.equal(tm("PDF page 2"), "PDF page 2");
  assert.equal(
    tm(
      "Error invoking remote method 'book:read': Error: Cloud book SHA-256 verification failed",
    ),
    "Cloud book SHA-256 verification failed",
  );
  assert.equal(
    tm("Error invoking remote method 'book:read': Error: " + message),
    message,
  );
  assert.equal(tm("A provider-specific message"), "A provider-specific message");
  assert.equal(tm(""), "");
});
