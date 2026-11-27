// Epitaph — minimal glob matcher for --ignore patterns.
//
// Supported subset:
//   *    matches any sequence of non-separator chars
//   **   matches any sequence of chars (including separators)
//   ?    matches exactly one non-separator char
//   trailing /**   anchors to a directory prefix
//
// All paths are POSIX-relative. Case-sensitive.
// This is NOT a full glob implementation — it covers the patterns users actually
// pass via --ignore (e.g. "**/*.spec.ts", "dist/**", "test/fixtures/?oo.ts").

/**
 * Match a POSIX-relative path against a glob pattern.
 *
 * @param {string} pattern
 * @param {string} posixPath
 * @returns {boolean}
 */
export function matchGlob(pattern, posixPath) {
  // Normalise: strip leading './' from both
  const p = posixPath.replace(/^\.\//, '');
  const g = pattern.replace(/^\.\//, '');
  return globMatch(g, p);
}

/**
 * @param {string} glob
 * @param {string} str
 * @returns {boolean}
 */
function globMatch(glob, str) {
  // Convert glob to a regex
  const regex = globToRegex(glob);
  return regex.test(str);
}

/**
 * @param {string} glob
 * @returns {RegExp}
 */
function globToRegex(glob) {
  let pattern = '';
  let i = 0;
  while (i < glob.length) {
    const ch = glob[i];
    if (ch === '*' && glob[i + 1] === '*') {
      // ** matches anything including slashes
      pattern += '.*';
      i += 2;
      // skip optional trailing /
      if (glob[i] === '/') i++;
    } else if (ch === '*') {
      // * matches anything except /
      pattern += '[^/]*';
      i++;
    } else if (ch === '?') {
      // ? matches exactly one non-slash char
      pattern += '[^/]';
      i++;
    } else if ('.+^${}()|[]\\'.includes(ch)) {
      // escape regex special chars
      pattern += '\\' + ch;
      i++;
    } else {
      pattern += ch;
      i++;
    }
  }
  return new RegExp('^' + pattern + '$');
}
