const fs = require('fs');
const path = require('path');

const filesToCheck = [
  'src/App.tsx',
  'src/routes/OtherRoutes.tsx',
  'src/routes/DeanRoutes.tsx',
  'src/routes/TeacherRoutes.tsx'
];

filesToCheck.forEach(file => {
  const fullPath = path.resolve(file);
  console.log(`Checking ${file}...`);
  if (!fs.existsSync(fullPath)) {
    console.log(`File not found: ${file}`);
    return;
  }
  const content = fs.readFileSync(fullPath, 'utf8');
  const lazyImports = content.match(/lazy\(\(\) => import\(['"](.+)['"]\)\)/g);
  
  if (lazyImports) {
    lazyImports.forEach(imp => {
      const match = imp.match(/import\(['"](.+)['"]\)/);
      if (match) {
        const importPath = match[1];
        const resolvedPath = path.resolve(path.dirname(fullPath), importPath);
        const extensions = ['.tsx', '.ts', '.jsx', '.js', '/index.tsx', '/index.ts'];
        let found = false;
        for (const ext of extensions) {
          if (fs.existsSync(resolvedPath + ext)) {
            found = true;
            break;
          }
        }
        if (!found) {
          console.log(`[ERROR] In ${file}: Import "${importPath}" not found (Resolved: ${resolvedPath})`);
        }
      }
    });
  }
});
