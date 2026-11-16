// Android yerel derleme araçlarının sürümlerini sabitler.
// - ndkVersion: expo-root-project, ext.ndkVersion tanımlıysa varsayılan sürümü indirmez.
// - cmakeVersion: CMake 3.31 ile gelen Ninja 1.12, Windows'ta 260 karakterden uzun
//   dosya yollarını destekler (LongPathsEnabled açık olmalı). 3.22'deki Ninja 1.10 desteklemez.
const { withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins');

const MARK = '// with-native-toolchain';

module.exports = function withNativeToolchain(config, opts) {
  const { ndkVersion, cmakeVersion } =
    typeof opts === 'string' ? { ndkVersion: opts, cmakeVersion: null } : opts;

  config = withProjectBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (ndkVersion && !src.includes(MARK)) {
      src = src.replace(
        'apply plugin: "expo-root-project"',
        `ext.ndkVersion = "${ndkVersion}" ${MARK}\napply plugin: "expo-root-project"`,
      );
    }
    cfg.modResults.contents = src;
    return cfg;
  });

  if (cmakeVersion) {
    config = withAppBuildGradle(config, (cfg) => {
      let src = cfg.modResults.contents;
      if (!src.includes(MARK)) {
        src = src.replace(
          /\nandroid \{\n/,
          `\nandroid {\n    externalNativeBuild { cmake { version "${cmakeVersion}" } } ${MARK}\n`,
        );
      }
      cfg.modResults.contents = src;
      return cfg;
    });
  }
  return config;
};
