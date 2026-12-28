// JSON.parse accepts duplicate keys and keeps only the last value. Reject ambiguous records.
export function parseUniqueJson(source) {
  const value = JSON.parse(source);
  // After syntax validation, scan only complete strings and object delimiters.
  // Match escaped spellings by decoding keys before comparing them within each object.
  const stack = [];
  for (const [token, name] of source.matchAll(/("(?:[^"\\]|\\.)*")\s*:?|[{}]/g)) {
    if (token === '{') stack.push(new Set());
    else if (token === '}') stack.pop();
    else if (token.endsWith(':')) {
      const fields = stack.at(-1);
      const field = JSON.parse(name);
      if (fields.has(field)) throw new SyntaxError('duplicate JSON key');
      fields.add(field);
    }
  }
  return value;
}
