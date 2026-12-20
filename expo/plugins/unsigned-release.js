const { withAppBuildGradle } = require("expo/config-plugins");

// Local distribution builds are signed after Gradle finishes, outside the repository.
// Cloud builds can supply their own signing configuration as usual.
module.exports = function withUnsignedRelease(config) {
  return withAppBuildGradle(config, (mod) => {
    const gradle = mod.modResults;
    if (gradle.language !== "groovy") throw new Error("Expected an Expo Groovy Android project");
    if (!gradle.contents.includes("secondTryUnsigned")) {
      gradle.contents += `
if (findProperty("secondTryUnsigned") == "true") {
    android.buildTypes.release.signingConfig = null
}
`;
    }
    return mod;
  });
};
