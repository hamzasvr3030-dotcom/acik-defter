// Android kök projesine NDK sürümünü yazar; expo-root-project eklentisi
// ext.ndkVersion önceden tanımlıysa varsayılan sürümü indirmeye kalkmaz.
const { withProjectBuildGradle } = require('expo/config-plugins');

module.exports = function withNdkVersion(config, ndkVersion) {
  return withProjectBuildGradle(config, (cfg) => {
    const marker = '// with-ndk-version';
    let src = cfg.modResults.contents;
    if (!src.includes(marker)) {
      src = src.replace(
        'apply plugin: "expo-root-project"',
        `ext.ndkVersion = "${ndkVersion}" ${marker}\napply plugin: "expo-root-project"`,
      );
    }
    cfg.modResults.contents = src;
    return cfg;
  });
};
