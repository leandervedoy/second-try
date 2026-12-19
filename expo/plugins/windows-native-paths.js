const { withAppBuildGradle } = require("expo/config-plugins");

// Windows' bundled Ninja can reject the very long output directory names from
// React Native autolinking. Shorten only CMake build directories. Preserve the
// module paths, target names, dependencies and the generated Java/C++ sources.
const marker = "// Second Try: short CMake output directories on Windows";
const gradle = String.raw`
${marker}
def shortObjectPaths = file("$projectDir/second-try-paths.cmake")
if (!shortObjectPaths.exists() || shortObjectPaths.text.trim() != "set(CMAKE_OBJECT_PATH_MAX 235)") {
    shortObjectPaths.text = "set(CMAKE_OBJECT_PATH_MAX 235)"
}
android.defaultConfig.externalNativeBuild.cmake.arguments "-DCMAKE_PROJECT_INCLUDE=" + shortObjectPaths.absolutePath.replace('\\', '/')

tasks.matching { it.name == "generateAutolinkingNewArchitectureFiles" }.configureEach {
    doLast {
        def cmake = file("$buildDir/generated/autolinking/src/main/jni/Android-autolinking.cmake")
        if (cmake.exists()) {
            def index = 0
            cmake.text = cmake.text.replaceAll(/([A-Za-z0-9_]+)_autolinked_build\)/) { all, name -> "m" + (index++) + ")" }
        }
    }
}
`;

module.exports = function withWindowsNativePaths(config) {
  if (process.platform !== "win32") return config;
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language === "groovy" && !mod.modResults.contents.includes(marker)) {
      mod.modResults.contents += gradle;
    }
    return mod;
  });
};
