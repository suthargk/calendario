// Which form value each date `field` edits, the earliest date it may take,
// and how a picked day is written back. Shared by every date chip.
export const getDateFieldConfig = (field, form) => {
  switch (field) {
    // An all-day, single-date event: one pick sets both ends.
    case "day":
      return {
        value: form.startDate,
        apply: (date, { dispatch }) => {
          dispatch({ type: "setStart", patch: { startDate: date } });
          dispatch({ type: "set", patch: { endDate: date } });
        },
      };
    case "end":
      return {
        value: form.endDate,
        minDate: form.startDate,
        rangeStart: form.startDate,
        apply: (date, { setField }) => setField({ endDate: date }),
      };
    case "repeatEnd":
      return {
        value: form.repeat.custom.endsOn,
        minDate: form.startDate,
        apply: (date, { dispatch }) =>
          dispatch({
            type: "setRepeat",
            patch: {
              custom: { ...form.repeat.custom, endsOn: date, ends: "on" },
              customTouched: true,
            },
          }),
      };
    default:
      return {
        value: form.startDate,
        apply: (date, { dispatch }) =>
          dispatch({ type: "setStart", patch: { startDate: date } }),
      };
  }
};
