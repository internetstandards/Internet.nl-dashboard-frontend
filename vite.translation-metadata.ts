function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

/** Add missing nodes without reserializing existing BabelEdit metadata. */
export function registerTranslationKey(contents: string, path: string[]) {
  const eol = contents.includes('\r\n') ? '\r\n' : '\n';
  const main = contents.match(/^(\t*)<package_node>\r?\n\t*<name>main<\/name>\r?\n\t*<children>\r?\n/m);
  const languageList = contents.match(/^\t<languages>([\s\S]*?)^\t<\/languages>/m);
  if (!main || !languageList) throw new Error('The BabelEdit project structure is not supported.');
  const languages = [...languageList[1].matchAll(/<code>([^<]+)<\/code>/g)].map(match => match[1]);
  if (!languages.length) throw new Error('The BabelEdit project has no configured languages.');

  let start = main.index! + main[0].length;
  let depth = main[1].length + 2;
  const lineIndex = (text: string, from: number) => {
    const index = contents.indexOf(eol + text, Math.max(0, from - eol.length));
    return index < 0 ? -1 : index + eol.length;
  };
  for (const [index, segment] of path.entries()) {
    const indent = '\t'.repeat(depth);
    const end = lineIndex(`${'\t'.repeat(depth - 1)}</children>`, start);
    if (end < 0) throw new Error('The BabelEdit children block is not closed.');
    const leaf = index === path.length - 1;
    const tag = leaf ? 'concept_node' : 'folder_node';
    const name = `${indent}\t<name>${escapeXml(segment)}</name>${eol}`;
    const opening = `${indent}<${tag}>${eol}${name}`;
    const otherTag = leaf ? 'folder_node' : 'concept_node';
    const conflicting = lineIndex(`${indent}<${otherTag}>${eol}${name}`, start);
    if (conflicting >= start && conflicting < end) throw new Error('The key conflicts with the BabelEdit project.');

    const existing = lineIndex(opening, start);
    if (existing >= start && existing < end) {
      if (leaf) return contents;
      const children = `${indent}\t<children>${eol}`;
      const childrenStart = contents.indexOf(children, existing);
      if (childrenStart < 0 || childrenStart >= end) throw new Error('The BabelEdit folder has no children block.');
      start = childrenStart + children.length;
      depth += 2;
      continue;
    }

    let addition;
    if (leaf) {
      addition = opening + `${indent}\t<description/>${eol}${indent}\t<comment/>${eol}${indent}\t<translations>${eol}`;
      for (const language of languages) {
        addition += `${indent}\t\t<translation>${eol}${indent}\t\t\t<language>${language}</language>${eol}`
          + `${indent}\t\t\t<approved>false</approved>${eol}${indent}\t\t</translation>${eol}`;
      }
      addition += `${indent}\t</translations>${eol}${indent}</concept_node>${eol}`;
    } else {
      addition = opening + `${indent}\t<children>${eol}${indent}\t</children>${eol}${indent}</folder_node>${eol}`;
    }
    contents = contents.slice(0, end) + addition + contents.slice(end);
    if (leaf) return contents;
    start = end + opening.length + `${indent}\t<children>${eol}`.length;
    depth += 2;
  }
  return contents;
}
