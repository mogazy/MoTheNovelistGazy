export interface SplitOverflowResult {
  overflowFragment: DocumentFragment;
  caretMoved: boolean;
  caretNode: Node | null;
  caretOffset: number;
}

const SKIP_SPLIT_CLASSES = new Set(['scene-break']);

function getWordBreakOffsets(text: string): number[] {
  const offsets: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) {
      // Include position right after this whitespace run as a clean split boundary
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j++;
      if (j < text.length) {
        offsets.push(j);
      }
      i = j - 1;
    }
  }
  return offsets;
}

/**
 * Splits a single overflowing TextNode inside `root` at the maximum clean word
 * boundary that still fits within `maxHeight`.
 * Returns the remaining overflow text node, or null if the entire node must move.
 */
function splitTextNodeAtOverflow(
  root: HTMLElement,
  textNode: Text,
  maxHeight: number,
  selNode: Node | null,
  selOffset: number
): {
  kept: boolean;
  rightText: string;
  caretInRight: boolean;
  newCaretOffset: number;
} {
  const full = textNode.nodeValue || '';
  if (!full) {
    return { kept: false, rightText: '', caretInRight: false, newCaretOffset: 0 };
  }

  // Test if emptying this text node fits
  textNode.nodeValue = '';
  const fitsEmpty = root.scrollHeight <= maxHeight;
  if (!fitsEmpty) {
    // Even without this text node, container still overflows
    textNode.nodeValue = full;
    return { kept: false, rightText: full, caretInRight: selNode === textNode, newCaretOffset: selOffset };
  }

  const boundaries = getWordBreakOffsets(full);
  let bestSplit = 0;

  if (boundaries.length > 0) {
    let lo = 0;
    let hi = boundaries.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const pos = boundaries[mid];
      textNode.nodeValue = full.slice(0, pos).trimEnd();
      if (root.scrollHeight <= maxHeight) {
        bestSplit = pos;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
  }

  // If no word boundary fits (single huge unbroken word / long run of letters),
  // fall back to character binary search ONLY if there is nothing else on the page.
  if (bestSplit === 0 && root.textContent?.trim() === '') {
    let lo = 1;
    let hi = full.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      textNode.nodeValue = full.slice(0, mid);
      if (root.scrollHeight <= maxHeight) {
        bestSplit = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
  }

  if (bestSplit <= 0) {
    textNode.nodeValue = full;
    return {
      kept: false,
      rightText: full,
      caretInRight: selNode === textNode,
      newCaretOffset: selOffset,
    };
  }

  const keptSlice = full.slice(0, bestSplit);
  const keptDisplay = keptSlice.trimEnd();
  const rightRaw = full.slice(bestSplit);
  const rightText = rightRaw.replace(/^\s+/, '');
  const trimmedPrefix = rightRaw.length - rightText.length;

  textNode.nodeValue = keptDisplay;

  // Verify final height fits (guard against trailing whitespace edge case)
  if (root.scrollHeight > maxHeight) {
    textNode.nodeValue = full;
    return {
      kept: false,
      rightText: full,
      caretInRight: selNode === textNode,
      newCaretOffset: selOffset,
    };
  }

  const caretInRight = selNode === textNode && selOffset >= keptDisplay.length;
  const newCaretOffset = caretInRight
    ? Math.max(0, Math.min(rightText.length, selOffset - bestSplit - trimmedPrefix))
    : selOffset;

  return {
    kept: true,
    rightText,
    caretInRight,
    newCaretOffset,
  };
}

function cloneShallowForContinuation(el: HTMLElement): HTMLElement {
  const clone = el.cloneNode(false) as HTMLElement;
  // Continuation of a split paragraph should not repeat first-line text indent
  if (clone.style && clone.style.textIndent) {
    clone.style.textIndent = '0px';
  }
  return clone;
}

/**
 * Recursively splits `target` inside `root` so `root.scrollHeight <= maxHeight`.
 * Returns the overflow clone node (to place at start of next page), or null if
 * the entire `target` fits or has no split point (in which case caller moves whole node).
 */
function splitNodeRecursively(
  root: HTMLElement,
  target: Node,
  maxHeight: number,
  selState: { node: Node | null; offset: number; moved: boolean }
): { splitPerformed: boolean; overflowNode: Node | null } {
  if (target.nodeType === Node.TEXT_NODE) {
    const tNode = target as Text;
    const res = splitTextNodeAtOverflow(root, tNode, maxHeight, selState.node, selState.offset);
    if (!res.kept) {
      return { splitPerformed: false, overflowNode: null };
    }
    if (!res.rightText) {
      return { splitPerformed: true, overflowNode: null };
    }
    const rightNode = document.createTextNode(res.rightText);
    if (res.caretInRight) {
      selState.node = rightNode;
      selState.offset = res.newCaretOffset;
      selState.moved = true;
    }
    return { splitPerformed: true, overflowNode: rightNode };
  }

  if (target.nodeType !== Node.ELEMENT_NODE) {
    return { splitPerformed: false, overflowNode: null };
  }

  const el = target as HTMLElement;
  if (el.tagName === 'BR' || SKIP_SPLIT_CLASSES.has(el.className)) {
    return { splitPerformed: false, overflowNode: null };
  }

  const movedChildren: Node[] = [];
  let safety = 0;

  while (root.scrollHeight > maxHeight && el.lastChild && safety < 240) {
    safety++;
    const last = el.lastChild;
    const isLastChild = el.childNodes.length === 1;

    // Detach last child and see if removing it makes the container fit
    el.removeChild(last);
    const fitsWithoutLast = root.scrollHeight <= maxHeight;

    if (fitsWithoutLast) {
      // Re-attach and try splitting `last` precisely at word boundary
      el.appendChild(last);
      const sub = splitNodeRecursively(root, last, maxHeight, selState);
      if (sub.splitPerformed) {
        if (sub.overflowNode) {
          movedChildren.unshift(sub.overflowNode);
        }
        break;
      }

      // Could not split inside `last` — move whole `last` unless it leaves `el` empty
      if (isLastChild && root.childNodes.length === 1) {
        // Put it back only if this is literally the only content on an otherwise empty page
        // (avoids infinite bouncing between empty pages for giant unbreakable elements).
        return { splitPerformed: false, overflowNode: null };
      }

      el.removeChild(last);
      if (selState.node && (last === selState.node || last.contains(selState.node))) {
        selState.moved = true;
      }
      movedChildren.unshift(last);
      break;
    } else {
      // Still overflows even without `last`; keep moving backward
      if (selState.node && (last === selState.node || last.contains(selState.node))) {
        selState.moved = true;
      }
      movedChildren.unshift(last);
    }
  }

  if (movedChildren.length === 0) {
    return { splitPerformed: false, overflowNode: null };
  }

  // If original element became completely empty, return its children wrapped in a clone
  const overflowWrapper = cloneShallowForContinuation(el);
  for (const ch of movedChildren) {
    overflowWrapper.appendChild(ch);
  }

  // Clean up empty shell left behind inside root
  if (el.childNodes.length === 0 && el.parentNode) {
    el.parentNode.removeChild(el);
    return { splitPerformed: true, overflowNode: overflowWrapper };
  }

  return { splitPerformed: true, overflowNode: overflowWrapper };
}

/**
 * Extracts trailing overflowing content from a fixed-height `contentEditable` page.
 * Returns null if content already fits inside `maxHeight`.
 */
export function splitOverflowFromEditor(
  editorEl: HTMLElement,
  maxHeight: number,
  tolerancePx = 2
): SplitOverflowResult | null {
  const limit = maxHeight + tolerancePx;
  if (editorEl.scrollHeight <= limit) {
    return null;
  }

  const sel = window.getSelection();
  const hasSelInside =
    !!sel &&
    sel.rangeCount > 0 &&
    editorEl.contains(sel.anchorNode);

  const selState = {
    node: hasSelInside ? sel!.anchorNode : null,
    offset: hasSelInside ? sel!.anchorOffset : 0,
    moved: false,
  };

  const overflowNodes: Node[] = [];
  let safety = 0;

  while (editorEl.scrollHeight > limit && editorEl.lastChild && safety < 300) {
    safety++;
    const last = editorEl.lastChild;
    const isOnlyChild = editorEl.childNodes.length === 1;

    // Remove last child to see if the remaining content fits
    editorEl.removeChild(last);
    const fitsWithoutLast = editorEl.scrollHeight <= limit;

    if (fitsWithoutLast) {
      // Re-attach and split precisely at word boundary so page stays nicely filled
      editorEl.appendChild(last);
      const sub = splitNodeRecursively(editorEl, last, limit, selState);
      if (sub.splitPerformed) {
        if (sub.overflowNode) {
          overflowNodes.unshift(sub.overflowNode);
        }
        break;
      }

      // If it couldn't be split and isn't the sole child on the page, move it whole
      if (!isOnlyChild) {
        editorEl.removeChild(last);
        if (selState.node && (last === selState.node || last.contains(selState.node))) {
          selState.moved = true;
        }
        overflowNodes.unshift(last);
      }
      break;
    } else {
      if (isOnlyChild) {
        // Put it back and split it internally so a single giant block splits smoothly
        editorEl.appendChild(last);
        const sub = splitNodeRecursively(editorEl, last, limit, selState);
        if (sub.splitPerformed && sub.overflowNode) {
          overflowNodes.unshift(sub.overflowNode);
        }
        break;
      }
      if (selState.node && (last === selState.node || last.contains(selState.node))) {
        selState.moved = true;
      }
      overflowNodes.unshift(last);
    }
  }

  if (overflowNodes.length === 0) {
    return null;
  }

  const fragment = document.createDocumentFragment();
  for (const n of overflowNodes) {
    fragment.appendChild(n);
  }

  // Ensure the editor never loses its ability to hold text cleanly
  if (fragment.childNodes.length === 0) {
    return null;
  }

  return {
    overflowFragment: fragment,
    caretMoved: selState.moved,
    caretNode: selState.node,
    caretOffset: selState.offset,
  };
}

/**
 * Places selection caret at the start or end of a contentEditable element.
 */
export function focusEditorEdge(el: HTMLElement, edge: 'start' | 'end'): void {
  el.focus({ preventScroll: true });
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(edge === 'start');
  const sel = window.getSelection();
  if (sel) {
    sel.removeAllRanges();
    sel.addRange(range);
  }
}

/**
 * Checks if the selection caret is strictly at the very start (offset 0) of `el`.
 */
export function isCaretAtStartOf(el: HTMLElement): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;
  if (!el.contains(sel.anchorNode)) return false;

  const preRange = document.createRange();
  preRange.selectNodeContents(el);
  try {
    preRange.setEnd(sel.anchorNode!, sel.anchorOffset);
    return preRange.toString().length === 0;
  } catch {
    return false;
  }
}
