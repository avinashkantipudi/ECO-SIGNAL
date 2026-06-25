import fs from 'fs';
import path from 'path';
import svgToIco from 'svg-to-ico';

(async function generate() {
  try {
    const svgPath = path.resolve(process.cwd(), 'favicon.svg');
    const outPath = path.resolve(process.cwd(), 'favicon.ico');
    if (!fs.existsSync(svgPath)) {
      console.error('favicon.svg not found at', svgPath);
      process.exit(1);
    }
    const buf = await svgToIco(svgPath);
    fs.writeFileSync(outPath, buf);
    console.log('Generated binary favicon.ico at', outPath);
  } catch (err) {
    console.error('Error generating favicon.ico:', err);
    process.exit(1);
  }
})();
