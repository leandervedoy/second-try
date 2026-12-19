// The separate app can coexist with the Lovable release on one device.
module.exports = ({ config }) => ({
  ...config,
  slug: "vedoy-second-try",
  scheme: "vedoysecondtry",
  plugins: [...config.plugins, "./plugins/windows-native-paths"],
  ios: { ...config.ios, bundleIdentifier: "no.vedoystudio.secondtry" },
  android: { ...config.android, package: "no.vedoystudio.secondtry" },
});
