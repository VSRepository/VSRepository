/**
 * Edit distance between `a` and `b` (optimal string alignment): insertions, deletions, substitutions and
 * swaps of two adjacent characters each count as 1, so `nmae` is one edit away from `name`.
 */
export function editDistance(a: string, b: string): number {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;

    const rows: number[][] = [];

    for (let i = 0; i <= a.length; i++) {
        rows[i] = [i];
    }

    for (let j = 1; j <= b.length; j++) {
        rows[0]![j] = j;
    }

    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;

            rows[i]![j] = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + cost);

            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                rows[i]![j] = Math.min(rows[i]![j]!, rows[i - 2]![j - 2]! + 1);
            }
        }
    }

    return rows[a.length]![b.length]!;
}

/**
 * Returns the candidate closest to `input`, or `undefined` when none is close enough. A candidate that
 * only differs by case always wins. Otherwise the distance must be at most `max(1, floor(length / 3))`.
 */
export function didYouMean(input: string, candidates: readonly string[]): string | undefined {
    const lower = input.toLowerCase();

    const sameIgnoringCase = candidates.find(candidate => candidate.toLowerCase() === lower);
    if (sameIgnoringCase !== undefined) return sameIgnoringCase;

    const maxDistance = Math.max(1, Math.floor(input.length / 3));

    let best: string | undefined;
    let bestDistance = Infinity;

    for (const candidate of candidates) {
        const distance = editDistance(lower, candidate.toLowerCase());

        if (distance <= maxDistance && distance < bestDistance) {
            best = candidate;
            bestDistance = distance;
        }
    }

    return best;
}
