/**
 * Compatibility shim for better-docs' bundled TypeScript 4.9 parser, which does not
 * understand `with { type: "json" }` import attributes and transpiles them into an
 * invalid `with` statement. Rewriting to the legacy import assertion syntax during
 * documentation parsing keeps the source and runtime untouched.
 */
exports.handlers = {
  beforeParse: function (e) {
    if (/\.(ts|tsx)$/.test(e.filename)) {
      e.source = e.source.replace(
        /\bwith\s*\{\s*type\s*:\s*["']json["']\s*\}/g,
        'assert { type: "json" }'
      );
    }
  },
};
