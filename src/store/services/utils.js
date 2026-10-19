// The month-level entry points the components import. The caching,
// prefetching and month-following behind them live in monthEvents.js /
// monthCache.js. A trailing loading-setter argument is accepted and ignored
// — loading now follows what the cache has for the month on screen.
export {
  refreshMonthEvents as fetchEventsAPI,
  refreshMonthHolidays as fetchHolidayAPI,
} from './monthEvents';
