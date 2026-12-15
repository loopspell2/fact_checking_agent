/** Character offset pair locating a claim inside the normalized article text. */
export interface ClaimSpan {
  spanStart: number;
  spanEnd: number;
}

function normalizeForComparison(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findAnchorSpan(articleText: string, claimText: string): ClaimSpan | null {
  const words = claimText
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter(Boolean);

  if (words.length < 3) {
    return null;
  }

  const maxWindow = Math.min(words.length, 6);
  for (let windowSize = maxWindow; windowSize >= 3; windowSize -= 1) {
    for (let start = 0; start <= words.length - windowSize; start += 1) {
      const phraseWords = words.slice(start, start + windowSize);
      const pattern = phraseWords.map(escapeRegex).join("\\W+");
      const match = new RegExp(pattern, "i").exec(articleText);
      if (match && match[0]) {
        return {
          spanStart: match.index,
          spanEnd: match.index + match[0].length,
        };
      }
    }
  }

  return null;
}

/**
 * Verifies LLM-provided character offsets against articleText and repairs inaccurate
 * or missing offsets via exact match, case-insensitive match, or key-phrase anchor search.
 * Falls back to (-1, -1) if the claim has no contiguous match in articleText.
 */
export function repairClaimSpan(
  articleText: string,
  claimText: string,
  spanStart: number,
  spanEnd: number,
): ClaimSpan {
  const trimmedClaim = claimText.trim();
  if (!trimmedClaim) {
    return { spanStart: -1, spanEnd: -1 };
  }

  if (
    Number.isInteger(spanStart) &&
    Number.isInteger(spanEnd) &&
    spanStart >= 0 &&
    spanEnd > spanStart &&
    spanEnd <= articleText.length
  ) {
    const slice = articleText.slice(spanStart, spanEnd);
    if (normalizeForComparison(slice) === normalizeForComparison(trimmedClaim)) {
      return { spanStart, spanEnd };
    }
  }

  const exactIdx = articleText.indexOf(trimmedClaim);
  if (exactIdx >= 0) {
    return { spanStart: exactIdx, spanEnd: exactIdx + trimmedClaim.length };
  }

  const lowerIdx = articleText
    .toLowerCase()
    .indexOf(trimmedClaim.toLowerCase());
  if (lowerIdx >= 0) {
    return { spanStart: lowerIdx, spanEnd: lowerIdx + trimmedClaim.length };
  }

  const anchor = findAnchorSpan(articleText, trimmedClaim);
  if (anchor) {
    return anchor;
  }

  return { spanStart: -1, spanEnd: -1 };
}
