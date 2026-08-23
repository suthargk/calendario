export const getRecurrenceStatusList = (event) => {
  return event.recurrence[0].split(";").reduce(
    (obj, item) => {
      const splitedItem = item.split("=");
      return { ...obj, [splitedItem[0]]: splitedItem[1] };
    },
    { INTERVAL: "1" }
  );
};

export const getNormalizeRecurrenceStatusListInString = (
  event,
  userSelectedDateFormat
) => {
  const recurrenceStatusList = {
    ...getRecurrenceStatusList(event),
    UNTIL: userSelectedDateFormat,
  };

  const recurrenceStatusListString = Object.keys(recurrenceStatusList).reduce(
    (string, recurrenceStatusKey) => {
      if (
        !(
          recurrenceStatusKey === "INTERVAL" &&
          recurrenceStatusList[recurrenceStatusKey] == "1"
        )
      ) {
        return (
          string +
          `${recurrenceStatusKey}=${recurrenceStatusList[recurrenceStatusKey]};`
        );
      }
      return string;
    },
    ""
  );

  return recurrenceStatusListString;
};
