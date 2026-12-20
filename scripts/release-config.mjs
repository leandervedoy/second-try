// These values are copied into the public app. Server credentials never belong here.
export function clientSettings(env) {
  function httpsOrigin(key) {
    const value = env[key]?.trim();
    if (!value) throw new Error("Missing " + key);
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
        url.pathname !== "/" || !url.hostname.includes(".") ||
        /^(localhost|127\.|0\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname) ||
        /\.(localhost|local|invalid|test)$/.test(url.hostname)) {
      throw new Error(key + " must be a public HTTPS origin");
    }
    return url.origin;
  }

  const key = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!key || !/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key) || key.includes("second_try_local")) {
    throw new Error("Use a Supabase publishable key for this release");
  }
  const api = httpsOrigin("EXPO_PUBLIC_LOVABLE_API_URL");
  return {
    EXPO_PUBLIC_LOVABLE_API_URL: api,
    EXPO_PUBLIC_SUPABASE_URL: httpsOrigin("EXPO_PUBLIC_SUPABASE_URL"),
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
    EXPO_PUBLIC_SITE_URL: env.EXPO_PUBLIC_SITE_URL ? httpsOrigin("EXPO_PUBLIC_SITE_URL") : api,
  };
}
