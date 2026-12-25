/**
 * @description Normalized rendering layout of a CLI banner.
 * @summary Stores the trimmed non-empty banner lines together with the maximum line width
 * and the common leading indentation used to align the slogan beneath the banner.
 * @typedef {Object} BannerLayout
 * @property {string[]} lines - Non-empty banner lines with trailing spaces removed.
 * @property {number} width - Maximum length among the banner lines.
 * @property {number} indent - Minimum leading-space count shared by the banner lines.
 * @memberOf module:CLI
 */
export type BannerLayout = {
  lines: string[];
  width: number;
  indent: number;
};

/**
 * @description Default slogan displayed beneath the CLI banner.
 * @summary Fallback message used when no slogans are discovered or supplied: 
 * `"Decaf: strongly brewed TypeScript."`.
 * @const DEFAULT_BANNER_MESSAGE
 * @memberOf module:CLI
 */
export const DEFAULT_BANNER_MESSAGE = "Decaf: strongly brewed TypeScript.";

const stripTrailingSpaces = (line: string) => line.replace(/\s+$/u, "");

const getLeadingSpaceCount = (line: string) =>
  line.length - line.trimStart().length;

/**
 * @description Normalizes a raw banner string into a renderable layout.
 * @summary Splits the banner into lines, strips trailing spaces, drops blank lines, and
 * measures the maximum width and shared leading indentation.
 * @param {string} banner - Raw multi-line ASCII banner string.
 * @returns {BannerLayout} The normalized banner layout.
 * @function normalizeBanner
 * @example
 * const layout = normalizeBanner(" _  \n|_|");
 * @memberOf module:CLI
 */
export const normalizeBanner = (banner: string): BannerLayout => {
  const lines = banner
    .split("\n")
    .map(stripTrailingSpaces)
    .filter((line) => line.trim().length > 0);

  const width = lines.reduce((max, line) => Math.max(max, line.length), 0);
  const indent = lines.reduce(
    (min, line) => Math.min(min, getLeadingSpaceCount(line)),
    Number.POSITIVE_INFINITY
  );

  return {
    lines,
    width,
    indent: Number.isFinite(indent) ? indent : 0,
  };
};

/**
 * @description Normalizes a list of raw banners into rendering layouts.
 * @summary Maps each banner string through {@link normalizeBanner}, preserving order.
 * @param {string[]} banners - Raw multi-line banner strings.
 * @returns {BannerLayout[]} The normalized banner layouts.
 * @function buildBannerLayouts
 * @example
 * const layouts = buildBannerLayouts(banners);
 * @memberOf module:CLI
 */
export const buildBannerLayouts = (banners: string[]): BannerLayout[] =>
  banners.map(normalizeBanner);

/**
 * @description Selects a random non-empty slogan from candidate messages.
 * @summary Filters out empty/whitespace-only messages and returns a random candidate, or
 * the fallback when no usable candidate exists.
 * @param {string[]} messages - Candidate slogans.
 * @param {string} [fallback=DEFAULT_BANNER_MESSAGE] - Message used when no candidate is usable.
 * @returns {string} The selected slogan.
 * @function selectBannerMessage
 * @example
 * const slogan = selectBannerMessage(["Decaf", "Brewed"], "Fallback");
 * @memberOf module:CLI
 */
export function selectBannerMessage(
  messages: string[],
  fallback: string = DEFAULT_BANNER_MESSAGE
): string {
  const candidates = messages.filter((message) =>
    Boolean(message && message.trim())
  );
  if (candidates.length === 0) {
    return fallback;
  }

  return (
    candidates[Math.floor(Math.random() * candidates.length)] || fallback
  );
}

/**
 * @description Selects a random banner layout that fits the terminal width.
 * @summary Filters layouts narrower than `process.stdout.columns`; when none fit, restricts
 * candidates to the narrowest layout. Returns a random candidate from the resulting set.
 * @param {BannerLayout[]} layouts - Candidate banner layouts.
 * @returns {BannerLayout} The selected banner layout.
 * @function selectBannerLayout
 * @example
 * const layout = selectBannerLayout(buildBannerLayouts(banners));
 * @memberOf module:CLI
 */
export function selectBannerLayout(layouts: BannerLayout[]): BannerLayout {
  const availableWidth = process.stdout.columns ?? Number.POSITIVE_INFINITY;
  const fittingLayouts = layouts.filter(
    (layout) => layout.width <= availableWidth
  );

  const candidateLayouts = fittingLayouts.length
    ? fittingLayouts
    : layouts.filter(
        (layout) =>
          layout.width === Math.min(...layouts.map((candidate) => candidate.width))
      );

  return candidateLayouts[Math.floor(Math.random() * candidateLayouts.length)];
}

/**
 * @description Renders a banner and slogan to stdout with ANSI colors.
 * @summary Aligns the banner lines and slogan using the layout's indentation and width,
 * selects a random palette from `colorPalettes`, and writes each line wrapped in a
 * rotating palette color and a reset sequence.
 * @param {string} message - Slogan rendered beneath the banner lines.
 * @param {BannerLayout} bannerLayout - Normalized banner layout to render.
 * @param {Record<string, string[]>} colorPalettes - Named ANSI color sequences keyed by palette name.
 * @returns {void}
 * @function renderBanner
 * @example
 * renderBanner("Decaf", layout, colorPalettes);
 * @memberOf module:CLI
 */
export function renderBanner(
  message: string,
  bannerLayout: BannerLayout,
  colorPalettes: Record<string, string[]>
): void {
  const paletteKeys = Object.keys(colorPalettes);
  const palette =
    colorPalettes[paletteKeys[Math.floor(Math.random() * paletteKeys.length)]];

  const messageWidth = Math.max(0, message.length);
  const bannerLeftOffset =
    messageWidth > bannerLayout.width
      ? Math.floor((messageWidth - bannerLayout.width) / 2)
      : bannerLayout.indent;
  const bannerPrefix = " ".repeat(bannerLeftOffset);
  const sloganPrefix =
    messageWidth > bannerLayout.width
      ? ""
      : `${bannerPrefix}${" ".repeat(bannerLayout.width - messageWidth)}`;
  const banner = [
    ...bannerLayout.lines.map((line) => `${bannerPrefix}${line}`),
    `${sloganPrefix}${message}`,
  ];

  const reset = "\x1b[0m";
  const paletteLength = Math.max(1, palette.length);
  for (let index = 0; index < banner.length; index++) {
    const color = palette[index % paletteLength] || "";
    process.stdout.write(`${color}${banner[index]}${reset}\n`);
  }
}
