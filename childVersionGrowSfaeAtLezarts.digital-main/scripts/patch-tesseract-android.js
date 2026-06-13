/**
 * @devinikhiya/react-native-tesseractocr is a legacy bridge module (RN 0.68).
 * RN 0.84 autolinking expects Fabric codegen JNI that this package never generates.
 * Strip new-architecture hooks so autolinking keeps Java PackageList only.
 */
const fs = require('fs');
const path = require('path');

const gradlePath = path.join(
  __dirname,
  '..',
  'node_modules',
  '@devinikhiya',
  'react-native-tesseractocr',
  'android',
  'build.gradle',
);

if (!fs.existsSync(gradlePath)) {
  console.warn('[patch-tesseract] skipped — package not installed');
  process.exit(0);
}

let contents = fs.readFileSync(gradlePath, 'utf8');
const marker = '// [GrowSafe] legacy bridge — no Fabric codegen on RN 0.84';

if (contents.includes(marker)) {
  console.log('[patch-tesseract] already patched');
  process.exit(0);
}

contents = contents.replace(
  /if \(isNewArchitectureEnabled\(\)\) \{\s*apply plugin: 'com\.facebook\.react'\s*\}\s*/s,
  `${marker}\n`,
);

contents = contents.replace(
  /if \(isNewArchitectureEnabled\(\)\) \{\s*react \{\s*jsRootDir = file\("\.\.\/src\/"\)\s*libraryName = "Tesseractocr"\s*codegenJavaPackageName = "com\.reactnativetesseractocr"\s*\}\s*\}\s*/s,
  '',
);

fs.writeFileSync(gradlePath, contents);
console.log('[patch-tesseract] patched android/build.gradle');
