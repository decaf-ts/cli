import bannersData from "./assets/banners.json" with { type: "json" };
import palettesData from "./assets/color-palettes.json" with { type: "json" };
import {
  BannerLayout,
  DEFAULT_BANNER_MESSAGE,
  buildBannerLayouts,
  renderBanner,
  selectBannerMessage,
} from "./banner-renderer";

/**
 * @description Legacy primary banner value.
 * @summary Retained for backward compatibility; the banner module now loads its layouts
 * from `src/assets/banners.json`.
 * @const mainBanner
 * @memberOf module:CLI
 */
export const mainBanner = "";

/**
 * @description Raw banner strings loaded from `src/assets/banners.json`.
 * @summary Provides the multi-line ASCII banner definitions rendered by the CLI.
 * @const banners
 * @type {string[]}
 * @memberOf module:CLI
 */
export const banners: string[] = bannersData;

/**
 * @description ANSI color palettes loaded from `src/assets/color-palettes.json`.
 * @summary Maps palette names to ordered arrays of ANSI color sequences consumed by
 * {@link renderBanner}.
 * @const colorPalettes
 * @type {Record<string, string[]>}
 * @memberOf module:CLI
 */
export const colorPalettes: Record<string, string[]> = palettesData;

let bannerLayouts: BannerLayout[] | undefined;

const getBannerLayouts = (): BannerLayout[] => {
  if (!bannerLayouts) {
    bannerLayouts = buildBannerLayouts(banners);
  }
  return bannerLayouts;
};

/**
 * @description Prints every available banner layout in sequence.
 * @summary Lazily builds and caches the normalized layouts for {@link banners}, then renders
 * each layout with a randomly selected slogan from `message` (or the default slogan).
 * @param {string | string[]} [message=DEFAULT_BANNER_MESSAGE] - Slogan or candidate slogans to display.
 * @returns {void}
 * @function printAllBanners
 * @example
 * printAllBanners(["Decaf", "Strongly brewed TypeScript"]);
 * @memberOf module:CLI
 */
export function printAllBanners(
  message: string | string[] = DEFAULT_BANNER_MESSAGE
) {
  const messages = Array.isArray(message) ? message : [message];
  const layouts = getBannerLayouts();

  for (let index = 0; index < layouts.length; index++) {
    const bannerMessage = selectBannerMessage(messages);
    renderBanner(bannerMessage, layouts[index], colorPalettes);
  }
}
