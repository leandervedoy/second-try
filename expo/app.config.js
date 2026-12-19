// The separate app can coexist with the Lovable release on one device.
module.exports = ({ config }) => ({
  ...config,
  slug: "vedoy-second-try",
  scheme: "vedoysecondtry",
  ios: { ...config.ios, bundleIdentifier: "no.vedoystudio.secondtry" },
  android: { ...config.android, package: "no.vedoystudio.secondtry" },
});
