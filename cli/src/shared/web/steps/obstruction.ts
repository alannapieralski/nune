/** Finds why a real pointer could not use the element where it is now. */
function findObstruction(element: Element): string | null {
  const centre = 0.5;
  const near = 0.15;
  const far = 0.85;
  const probePoints = [[centre, centre], [near, near], [far, near], [near, far], [far, far]] as const;

  function describe(found: Element | null): string {
    if (!found) {
      return 'nothing';
    }

    const tag = found.tagName.toLowerCase();
    const [firstClass] = found.getAttribute('class')?.trim()
      .split(/\s+/) ?? [];

    if (found.id) {
      return `${tag}#${found.id}`;
    }

    if (firstClass) {
      return `${tag}.${firstClass}`;
    }

    return tag;
  }

  function probe(across: number, down: number): string | null {
    const position = `(${Math.round(across)}, ${Math.round(down)})`;

    if (across < 0 || down < 0 || across > window.innerWidth || down > window.innerHeight) {
      return `part of it is outside the viewport ${position}`;
    }

    const found = document.elementFromPoint(across, down);

    if (element.contains(found)) {
      return null;
    }

    return `it is covered or clipped at ${position}; found ${describe(found)}`;
  }

  const boxes = [...element.getClientRects()].filter((box) => box.width > 0 && box.height > 0);

  if (boxes.length === 0) {
    return 'it has no size';
  }

  const obstructions = boxes.flatMap((box) => probePoints.map(([across, down]) => {
    return probe(box.left + box.width * across, box.top + box.height * down);
  }));

  return obstructions.find(Boolean) ?? null;
}

export {
  findObstruction,
};
