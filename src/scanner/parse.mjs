// Epitaph — ts-morph project setup and per-file AST extraction.
//
// Design: create one Project per batch of files, extract the data we need,
// then release the SourceFile references. This keeps memory flat for large repos.
//
// DESIGN RULE: This module is READ-ONLY. No writeFile, unlink, rename, mkdir.

import path from 'node:path';
import { stat } from 'node:fs/promises';
import { Project, ts } from 'ts-morph';

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * @typedef {Object} FileRecord
 * @property {string} path  POSIX-relative path
 * @property {string[]} exports  Exported symbol names (may include 'default', '*')
 * @property {string[]} importNames  Names imported from each specifier (flattened across all imports)
 * @property {Array<{specifier: string, names: string[], isNamespace: boolean, isDynamic: boolean}>} imports
 * @property {number} bytes
 * @property {boolean} hasParseError
 */

/**
 * Create a ts-morph Project, tsconfig-aware if one exists near root.
 *
 * @param {string} absoluteRoot
 * @returns {Promise<{project: Project, hasTsConfig: boolean}>}
 */
export async function createProject(absoluteRoot) {
  // Look for tsconfig.json at root or one level up
  const tsconfigPath = path.join(absoluteRoot, 'tsconfig.json');
  let hasTsConfig = false;
  try {
    await stat(tsconfigPath);
    hasTsConfig = true;
  } catch {
    // no tsconfig — use defaults
  }

  /** @type {import('ts-morph').ProjectOptions} */
  const opts = {
    skipAddingFilesFromTsConfig: true,
    skipFileDependencyResolution: false,
  };

  if (hasTsConfig) {
    opts.tsConfigFilePath = tsconfigPath;
    opts.skipAddingFilesFromTsConfig = true;
  } else {
    opts.compilerOptions = {
      allowJs: true,
      jsx: ts.JsxEmit.Preserve,
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      noEmit: true,
      resolveJsonModule: true,
    };
  }

  const project = new Project(opts);
  return { project, hasTsConfig };
}

/**
 * Read and parse source files, returning file records.
 * Files > 2 MB are skipped with a warning.
 * Parse errors per file are caught and recorded.
 *
 * @param {Project} project
 * @param {string[]} posixPaths  POSIX-relative paths
 * @param {string} absoluteRoot
 * @param {string[]} [warnings]
 * @returns {Promise<FileRecord[]>}
 */
export async function readSourceFiles(project, posixPaths, absoluteRoot, warnings = []) {
  const records = [];

  for (const posixPath of posixPaths) {
    const absPath = path.join(absoluteRoot, posixPath.split('/').join(path.sep));

    // Check file size
    let fileBytes = 0;
    try {
      const info = await stat(absPath);
      fileBytes = info.size;
    } catch (err) {
      warnings.push(`Could not stat ${posixPath}: ${err.message}`);
      continue;
    }

    if (fileBytes > MAX_FILE_BYTES) {
      warnings.push(`Skipping ${posixPath}: file too large (${fileBytes} bytes)`);
      continue;
    }

    let sourceFile;
    let hasParseError = false;
    try {
      // Add the file; ts-morph caches by path
      sourceFile = project.addSourceFileAtPath(absPath);
    } catch (err) {
      warnings.push(`Parse error in ${posixPath}: ${err.message}`);
      records.push({
        path: posixPath,
        exports: [],
        importNames: [],
        imports: [],
        bytes: fileBytes,
        hasParseError: true,
      });
      continue;
    }

    // Extract exports and imports
    const exports_ = extractExports(sourceFile);
    const imports = extractImports(sourceFile, project, absoluteRoot);
    const importNames = imports.flatMap(i => i.names);

    // Release AST to save memory
    project.removeSourceFile(sourceFile);

    records.push({
      path: posixPath,
      exports: exports_,
      importNames,
      imports,
      bytes: fileBytes,
      hasParseError,
    });
  }

  return records;
}

/**
 * Extract all exported names from a source file.
 *
 * @param {import('ts-morph').SourceFile} sourceFile
 * @returns {string[]}
 */
function extractExports(sourceFile) {
  const names = new Set();

  // Named and default export declarations
  for (const decl of sourceFile.getExportedDeclarations()) {
    const exportName = decl[0];
    names.add(exportName === 'default' ? 'default' : exportName);
  }

  // export * from '...' — mark as namespace re-export
  for (const exportDecl of sourceFile.getExportDeclarations()) {
    if (exportDecl.isNamespaceExport() || exportDecl.getNamedExports().length === 0) {
      if (!exportDecl.getModuleSpecifierValue()) {
        // local export * is unusual, but handle it
        names.add('*');
      } else {
        names.add('*'); // re-exports everything from another module
      }
    }
  }

  return [...names];
}

/**
 * Extract all import edges from a source file.
 *
 * @param {import('ts-morph').SourceFile} sourceFile
 * @param {Project} project
 * @param {string} absoluteRoot
 * @returns {Array<{specifier: string, names: string[], isNamespace: boolean, isDynamic: boolean, resolvedPath: string|null}>}
 */
function extractImports(sourceFile, project, absoluteRoot) {
  const imports = [];

  // Static imports: import x from '...', import { a, b } from '...'
  for (const importDecl of sourceFile.getImportDeclarations()) {
    const specifier = importDecl.getModuleSpecifierValue();
    const names = [];
    let isNamespace = false;

    const defaultImport = importDecl.getDefaultImport();
    if (defaultImport) names.push('default');

    const nsImport = importDecl.getNamespaceImport();
    if (nsImport) {
      isNamespace = true;
      names.push('*');
    }

    for (const named of importDecl.getNamedImports()) {
      const alias = named.getAliasNode();
      names.push(alias ? alias.getText() : named.getName());
    }

    // Resolve
    let resolvedPath = null;
    try {
      const resolved = importDecl.getModuleSpecifierSourceFile();
      if (resolved) {
        resolvedPath = path.relative(absoluteRoot, resolved.getFilePath()).split(path.sep).join('/');
      }
    } catch {
      // unresolved
    }

    imports.push({ specifier, names, isNamespace, isDynamic: false, resolvedPath });
  }

  // Export declarations with module specifier: export { x } from '...'
  for (const exportDecl of sourceFile.getExportDeclarations()) {
    const specifier = exportDecl.getModuleSpecifierValue();
    if (!specifier) continue;

    const names = [];
    let isNamespace = false;

    if (exportDecl.isNamespaceExport()) {
      isNamespace = true;
      names.push('*');
    } else {
      for (const named of exportDecl.getNamedExports()) {
        names.push(named.getName());
      }
    }

    let resolvedPath = null;
    try {
      const resolved = exportDecl.getModuleSpecifierSourceFile();
      if (resolved) {
        resolvedPath = path.relative(absoluteRoot, resolved.getFilePath()).split(path.sep).join('/');
      }
    } catch {
      // unresolved
    }

    imports.push({ specifier, names, isNamespace, isDynamic: false, resolvedPath });
  }

  // Import equals declarations: import x = require('...')
  for (const impEq of sourceFile.getDescendantsOfKind(ts.SyntaxKind.ImportEqualsDeclaration)) {
    const ref = impEq.getModuleReference();
    // Check if it's an external module reference
    const text = ref.getText();
    const match = text.match(/require\(['"]([^'"]+)['"]\)/);
    if (match) {
      imports.push({ specifier: match[1], names: ['*'], isNamespace: true, isDynamic: false, resolvedPath: null });
    }
  }

  // Dynamic imports and require() calls via CallExpression walk
  const callExprs = sourceFile.getDescendantsOfKind(ts.SyntaxKind.CallExpression);
  for (const call of callExprs) {
    const expr = call.getExpression();
    const exprText = expr.getText();

    // import('...')
    if (call.getKind() === ts.SyntaxKind.CallExpression) {
      const args = call.getArguments();
      if (args.length === 1 && args[0].getKind() === ts.SyntaxKind.StringLiteral) {
        const specifier = args[0].getLiteralValue?.() ?? args[0].getText().slice(1, -1);
        // Check if this is a dynamic import
        if (exprText === 'import' || call.getParent()?.getKind() === ts.SyntaxKind.ImportKeyword) {
          imports.push({ specifier, names: ['*'], isNamespace: true, isDynamic: true, resolvedPath: null });
          continue;
        }
        // require()
        if (exprText === 'require') {
          imports.push({ specifier, names: ['*'], isNamespace: true, isDynamic: false, resolvedPath: null });
        }
      }
    }
  }

  // Also handle import() expressions directly
  const importExprs = sourceFile.getDescendantsOfKind(ts.SyntaxKind.ImportKeyword);
  // These are covered by the getImportDeclarations approach above

  return imports;
}
