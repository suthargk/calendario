import dayjs from "dayjs";

// Layout constants (px / minutes). Empty stretches of the day run at HOUR_PX
// per hour; a card taller than its slot stretches the time axis under it
// instead of overlapping its neighbours.
export const HOUR_PX = 80;
// Width of the hour-label column left of the rail, and the strip kept free at
// the right of the cards (always empty, so a drag can start there).
export const RAIL_LEFT = 64;
export const DRAG_GUTTER = 22;
export const CARD_GAP = 8;
export const MIN_SPAN_MINUTES = 15;
export const DEFAULT_CARD_PX = 110;

// Events that overlap in time are drawn side by side, at most this many
// columns — beyond that the rest collapse into one "+N more" card.
export const MAX_COLUMNS = 3;
export const COLUMN_MIN_PX = 96;
export const COLUMN_GAP = 6;

const PER_MINUTE = HOUR_PX / 60;
// How many times the normal HOUR_PX a cluster's axis may be stretched so its
// short cards fit their true time slot (see layoutCluster).
const MAX_FIT_STRETCH = 3;

// Start/end as minutes into the viewed day. Overnight events are clipped to
// the day's edges (0 / 1440), and very short ones padded to a minimum so
// they stay tappable.
export const getEventSpan = (event, viewedDay) => {
  const nextDay = viewedDay.add(1, "day");
  const toMinutes = (date) => {
    if (date.isBefore(viewedDay)) return 0;
    if (!date.isBefore(nextDay)) return 1440;
    return date.hour() * 60 + date.minute();
  };
  const start = Math.min(toMinutes(dayjs(event.start.dateTime)), 1439);
  const end = toMinutes(dayjs(event.end?.dateTime || event.start.dateTime));

  return {
    id: event.id,
    event,
    start,
    end: Math.max(end, start + MIN_SPAN_MINUTES),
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

// Places a cluster's cards inside a block spanning its whole time range. The
// block's scale (px per minute) is the normal one unless two cards in the same
// column start so close together that they'd be shorter than COLUMN_MIN_PX —
// then it's stretched just enough. A card that still runs past the block's end
// (a short one right at the bottom) is covered by `tail`: extra height that
// takes no time on the axis.
export const layoutCluster = (cluster) => {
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
    }));

  if (hidden.length) {
    cells.push({
      key: `more-${cluster.id}`,
      moreCount: hidden.length,
      moreEvents: hidden.map((p) => p.span.event),
      start: Math.min(...hidden.map((p) => p.span.start)),
      end: Math.max(...hidden.map((p) => p.span.end)),
      column: MAX_COLUMNS - 1,
    });
  }

  let scale = PER_MINUTE;
  for (let column = 0; column < columns; column += 1) {
    const inColumn = cells
      .filter((cell) => cell.column === column)
      .sort((a, b) => a.start - b.start);
    inColumn.slice(1).forEach((cell, i) => {
      scale = Math.max(
        scale,
        (COLUMN_MIN_PX + CARD_GAP) / (cell.start - inColumn[i].start),
      );
    });
  }

  // A card needs COLUMN_MIN_PX to show its text. Rather than draw a short
  // event taller than its real duration (so it runs past its end time, over
  // the hour lines and the "Now" marker), stretch the block until each card
  // fits its own time slot — capped, so one short event can't blow up a long
  // cluster. Anything still too short past the cap falls back to the `tail`.
  const fitScale = cells.reduce(
    (widest, cell) =>
      Math.max(widest, (COLUMN_MIN_PX + CARD_GAP) / (cell.end - cell.start)),
    PER_MINUTE,
  );
  scale = Math.max(scale, Math.min(fitScale, PER_MINUTE * MAX_FIT_STRETCH));

  const height = (cluster.end - cluster.start) * scale;
  const laidOut = cells.map((cell) => ({
    ...cell,
    top: (cell.start - cluster.start) * scale,
    height: Math.max((cell.end - cell.start) * scale - CARD_GAP, COLUMN_MIN_PX),
  }));
  const overflow = Math.max(...laidOut.map((c) => c.top + c.height)) - height;

  return {
    columns,
    height,
    tail: overflow > 0 ? overflow + CARD_GAP : 0,
    cells: laidOut,
  };
};

// Maps clock time to a y offset. The axis is piecewise linear: HOUR_PX per hour
// in open time, and across an item it's stretched so the item fits exactly
// between its start and end — which puts any hour line that falls mid-event
// at the right proportional spot behind the card. An item's `tail` is extra
// height that takes no time (see layoutCluster).
export const computeAxis = (items, rangeStart, rangeMinutes) => {
  const points = [[0, 0]];
  const tops = {};
  let cursor = 0;
  let y = 0;

  [...items]
    .sort((a, b) => a.start - b.start)
    .forEach((item) => {
      const start = item.start - rangeStart;
      const end = item.end - rangeStart;

      if (start > cursor) {
        y += (start - cursor) * PER_MINUTE;
        points.push([start, y]);
      }
      tops[item.id] = y;
      y += item.spanPx;
      points.push([end, y]);
      if (item.tail) {
        y += item.tail;
        points.push([end, y]);
      }
      cursor = end;
    });

  const total = y + Math.max(rangeMinutes - cursor, 0) * PER_MINUTE;

  const yOf = (minute) => {
    const last = points[points.length - 1];
    if (minute >= last[0]) return last[1] + (minute - last[0]) * PER_MINUTE;
    // `>=` so a time that sits on a tail resolves to the top of it.
    const index = points.findIndex(([t]) => t >= minute);
    if (index <= 0) return minute * PER_MINUTE;
    const [t0, y0] = points[index - 1];
    const [t1, y1] = points[index];
    return y0 + ((minute - t0) / (t1 - t0)) * (y1 - y0);
  };

  // The inverse of yOf: which minute a y offset falls on (used to turn a
  // pointer position into a time). Inside a tail — height that takes no time —
  // it resolves to the moment the tail hangs off.
  const minuteAt = (offset) => {
    const last = points[points.length - 1];
    if (offset >= last[1]) return last[0] + (offset - last[1]) / PER_MINUTE;
    const index = points.findIndex(([, py]) => py >= offset);
    if (index <= 0) return offset / PER_MINUTE;
    const [t0, y0] = points[index - 1];
    const [t1, y1] = points[index];
    return y1 === y0 ? t1 : t0 + ((offset - y0) / (y1 - y0)) * (t1 - t0);
  };

  return { tops, yOf, minuteAt, total };
};

// The timeline always covers the whole day, 12 AM to 11 PM.
export const HOUR_RANGE = { first: 0, last: 23 };
