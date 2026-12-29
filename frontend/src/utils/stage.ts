/**
 * Whether this is the dev site (dev.evanheaton.com) or a local dev server, for what isn't ready for the live site yet.
 * The website stack sets the stage when it builds the site, so in the live build this is false, and the bundler leaves out
 * what's behind it. If the stage isn't set, it counts as live.
 */
export const isDevSite: boolean = import.meta.env.DEV || import.meta.env.VUE_APP_STAGE === "Dev";
