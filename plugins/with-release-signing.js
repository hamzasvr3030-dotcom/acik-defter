// Sürüm derlemesini kalıcı anahtarla imzalar. Anahtar ve parolalar proje
// kökündeki keystore/ klasöründe durur (git'e girmez). Dosya yoksa derleme
// eskisi gibi hata ayıklama anahtarıyla imzalanır.
const path = require('path');
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// with-release-signing';

module.exports = function withReleaseSigning(config, propsFile) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes(MARK)) return cfg;
    const abs = path.resolve(cfg.modRequest.projectRoot, propsFile).replace(/\\/g, '/');
    src = src.replace(
      /signingConfigs \{\n(\s+)debug \{/,
      `signingConfigs { ${MARK}
        release {
            def ksProps = new Properties()
            def ksFile = new File("${abs}")
            if (ksFile.exists()) {
                ksFile.withInputStream { ksProps.load(it) }
                storeFile new File(ksFile.getParentFile(), ksProps['storeFile'])
                storePassword ksProps['storePassword']
                keyAlias ksProps['keyAlias']
                keyPassword ksProps['keyPassword']
            }
        }
$1debug {`,
    );
    src = src.replace(
      /(release \{\n\s+\/\/ Caution![^\n]*\n[^\n]*\n\s+)signingConfig signingConfigs\.debug/,
      `$1signingConfig new File("${abs}").exists() ? signingConfigs.release : signingConfigs.debug ${MARK}`,
    );
    cfg.modResults.contents = src;
    return cfg;
  });
};
