/**
 * Result of `VSQueryBuilder.getCursorResult()`.
 *
 * @publicApi
 */
export type CursorResult<T> = {
    /** The records of the page, in the order given by `orderBy` (also when paginating backwards). */
    items: T[];
    /** Cursor of the first item (base64url-encoded), or `null` when the page is empty. */
    startCursor: string | null;
    /** Cursor of the last item (base64url-encoded), or `null` when the page is empty. */
    endCursor: string | null;
    /** Whether there are records after this page. When paginating backwards it only tells that `before` was given. */
    hasNextPage: boolean;
    /** Whether there are records before this page. When paginating forwards it only tells that `after` was given. */
    hasPrevPage: boolean;
    /** Total of records matching the filter, ignoring the cursor and the page size. Only present when `count: true` was requested. */
    totalCount?: number;
};
