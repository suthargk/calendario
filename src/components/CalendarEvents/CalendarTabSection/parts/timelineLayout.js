import dayjs from "dayjs";

// Layout constants (px / minutes). Every hour of the day is the same height
// (HOUR_PX by default; the zoom setting picks another, see timelinePrefs.js),
// and each event is drawn from its real start to its real end.
export const HOUR_PX = 80;
export const PER_MINUTE = HOUR_PX / 60;
// Width of the hour-label column left of the rail, and the strip kept free at
// the right of the cards (always empty, so a drag can start there).
export const RAIL_LEFT = 64;
export const DRAG_GUTTER = 22;
// Space left under each card, so back-to-back events don't touch.
export const CARD_GAP = 2;
export const MIN_SPAN_MINUTES = 15;
// However far out the timeline is zoomed, a cell stays at least this tall, so
// one line of text still fits (see minSpanMinutes).
const MIN_CELL_PX = 20;

// The shortest span (minutes) an event is drawn as at `perMinute` px a minute.
export const minSpanMinutes = (perMinute = PER_MINUTE) =>
  Math.max(MIN_SPAN_MINUTES, Math.ceil(MIN_CELL_PX / perMinute));

// Events that overlap in time are drawn side by side, at most this many
// columns — beyond that the rest collapse into one "+N more" card.
export const MAX_COLUMNS = 3;
export const COLUMN_GAP = 4;

// Start/end as minutes into the viewed day. Overnight events are clipped to
// the day's edges (0 / 1440), and very short ones padded to `minMinutes` so
// they stay tappable and readable (the card still shows the real times).
export const getEventSpan = (event, viewedDay, minMinutes = MIN_SPAN_MINUTES) => {
  const nextDay = viewedDay.add(1, "day");
  const toMinutes = (date) => {
    if (date.isBefore(viewedDay)) return 0;
    if (!date.isBefore(nextDay)) return 1440;
    return date.hour() * 60 + date.minute();
  };
  const start = toMinutes(dayjs(event.start.dateTime));
  const end = Math.min(
    Math.max(
      toMinutes(dayjs(event.end?.dateTime || event.start.dateTime)),
      start + minMinutes,
    ),
    1440,
  );

  return {
    id: event.id,
    event,
    // A short event right before midnight grows upwards instead of past the
    // bottom of the day.
    start: Math.min(start, end - minMinutes),
    end,
  };
};

// Chains events that overlap (directly or through a third) into clusters; an
// event that overlaps nothing is a cluster of one.
export const groupIntoClusters = (spans) => {
  const clusters = [];
  let current = null;

  [...spans]
    .sort((a, b) => a.start - b.start || a.end - b.end)
    .forEach((span) => {
      if (current && span.start < current.end) {
        current.spans.push(span);
        current.end = Math.max(current.end, span.end);
      } else {
        current = { id: `cluster-${span.id}`, spans: [span], start: span.start, end: span.end };
        clusters.push(current);
      }
    });

  return clusters;
};

// Greedy first-fit: each event takes the first column that has freed up.
const assignColumns = (spans) => {
  const columnEnds = [];

  return spans.map((span) => {
    let column = columnEnds.findIndex((end) => end <= span.start);
    if (column === -1) column = columnEnds.length;
    columnEnds[column] = span.end;
    return { span, column };
  });
};

// Whether a cell is free to widen into `column` (no other cell there overlaps
// it in time).
const isColumnFree = (cells, cell, column) =>
  cells.every(
    (other) =>
      other === cell ||
      other.column > column ||
      other.column + other.span - 1 < column ||
      other.end <= cell.start ||
      other.start >= cell.end,
  );

// Places a cluster's cards inside a block spanning its whole time range, on
// the same scale as the rest of the day (`perMinute` px a minute). Each card
// sits at its start time and is exactly as tall as its duration; a card with
// free columns to its right widens into them.
export const layoutCluster = (cluster, perMinute = PER_MINUTE) => {
  const placed = assignColumns(cluster.spans);
  const columnCount = Math.max(...placed.map((p) => p.column)) + 1;
  const columns = Math.min(columnCount, MAX_COLUMNS);
  const hidden =
    columnCount > MAX_COLUMNS
      ? placed.filter((p) => p.column >= MAX_COLUMNS - 1)
      : [];

  const cells = placed
    .filter((p) => !hidden.includes(p))
    .map(({ span, column }) => ({
      key: span.id,
      event: span.event,
      start: span.start,
      end: span.end,
      column,
      span: 1,
    }));

  if (hidden.length) {
    cells.push({
      key: `more-${cluster.id}`,
      moreCount: hidden.length,
      moreEvents: hidden.map((p) => p.span.event),
      start: Math.min(...hidden.map((p) => p.span.start)),
      end: Math.max(...hidden.map((p) => p.span.end)),
      column: MAX_COLUMNS - 1,
      span: 1,
    });
  }

  cells.forEach((cell) => {
    while (
      cell.column + cell.span < columns &&
      isColumnFree(cells, cell, cell.column + cell.span)
    ) {
      cell.span += 1;
    }
  });

  return {
    columns,
    height: (cluster.end - cluster.start) * perMinute,
    cells: cells.map((cell) => ({
      ...cell,
      top: (cell.start - cluster.start) * perMinute,
      height: (cell.end - cell.start) * perMinute - CARD_GAP,
    })),
  };
};

// Free time shorter than this isn't worth pointing out.
export const MIN_FREE_MINUTES = 30;

// The stretches of `window` ({ from, to }, minutes into the day) that no busy
// span ({ start, end }) covers, at least `minMinutes` long.
export const findFreeGaps = (busy, { from, to }, minMinutes = MIN_FREE_MINUTES) => {
  const gaps = [];
  let cursor = from;

  [...busy]
    .sort((a, b) => a.start - b.start)
    .forEach(({ start, end }) => {
      if (start > cursor && cursor < to) gaps.push({ start: cursor, end: Math.min(start, to) });
      cursor = Math.max(cursor, end);
    });
  if (cursor < to) gaps.push({ start: cursor, end: to });

  return gaps.filter((gap) => gap.end - gap.start >= Math.max(minMinutes, 1));
};

// Spans that start with less than `bufferMinutes` free before them: another
// span ends inside that buffer, or is still running when they start.
export const findNoBreakSpans = (spans, bufferMinutes) =>
  bufferMinutes
    ? spans.filter((span) =>
        spans.some(
          (other) =>
            other !== span &&
            other.start < span.start &&
            other.end > span.start - bufferMinutes,
        ),
      )
    : [];
