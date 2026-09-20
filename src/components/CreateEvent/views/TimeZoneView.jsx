import { useMemo, useState } from "react";

import TimeClockOutlinedIcon from "../../../assets/icons/TimeClockOutlinedIcon";
import { useCreateEvent } from "../CreateEventContext";
import SearchField from "../parts/SearchField";
import SubHeader from "../parts/SubHeader";
import ZoneOption from "../parts/ZoneOption";
import { Checkmark, Row, SectionLabel, SheetBody } from "../parts/ui";
import {
  getRecentTimeZones,
  getSystemZone,
  getTimeZone,
  getTimeZones,
  isSameZone,
  matchesQuery,
  POPULAR_ZONES,
  rememberTimeZone,
  TIME_ZONE_REGIONS,
} from "../timeZones";

const MAX_RESULTS = 60;
const RECENT_COUNT = 5;

const Divided = ({ children }) => (
  <div className="divide-y divide-gray-100 dark:divide-slate-800">{children}</div>
);

// The time zone page: the device's zone, recently used ones, then every zone
// grouped by region (each region opens its own list). Searching swaps all of
// that for one flat list of matches. Picking a zone here applies it and
// returns to the form.
const TimeZoneView = () => {
  const { form, setField, go, back, t, language } = useCreateEvent();
  const [query, setQuery] = useState("");

  const apply = (id) => {
    setField({ timeZone: id });
    rememberTimeZone(id);
    back();
  };

  const systemZone = useMemo(
    () => getTimeZone(getSystemZone(), language, form.startDate),
    [language, form.startDate],
  );

  // Recents, with the zone currently on the event first so it's always
  // visible; popular zones stand in until the user has picked some.
  const { recents, hasRecents } = useMemo(() => {
    const stored = getRecentTimeZones();
    const source = stored.length ? stored : POPULAR_ZONES;
    const ids = [form.timeZone, ...source].filter(
      (id, index, all) =>
        !isSameZone(id, systemZone.id) && all.findIndex((other) => isSameZone(other, id)) === index,
    );
    return {
      recents: ids.slice(0, RECENT_COUNT).map((id) => getTimeZone(id, language, form.startDate)),
      hasRecents: stored.length > 0,
    };
  }, [form.timeZone, form.startDate, language, systemZone.id]);

  const results = useMemo(
    () =>
      query.trim()
        ? getTimeZones(language, form.startDate)
            .filter((zone) => matchesQuery(zone, query))
            .slice(0, MAX_RESULTS)
        : [],
    [query, language, form.startDate],
  );

  const isSearching = Boolean(query.trim());
  const isSystemSelected = isSameZone(form.timeZone, systemZone.id);

  return (
    <>
      <SubHeader title={t("timeZone")} centered />
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={t("searchTimeZones")}
      />
      <SheetBody>
        {isSearching ? (
          results.length ? (
            <div role="radiogroup" aria-label={t("timeZone")}>
              {results.map((zone, index) => {
                const selected = isSameZone(zone.id, form.timeZone);
                return (
                  <ZoneOption
                    key={zone.id}
                    zone={zone}
                    selected={selected}
                    divider={
                      index > 0 &&
                      !selected &&
                      !isSameZone(results[index - 1].id, form.timeZone)
                    }
                    onSelect={() => apply(zone.id)}
                  />
                );
              })}
            </div>
          ) : (
            <p className="py-6 text-center text-[12px] text-gray-500 dark:text-slate-400">
              {t("noTimeZonesFound")}
            </p>
          )
        ) : (
          <>
            <Row
              boxed
              highlighted={isSystemSelected}
              label={systemZone.label}
              subtitle={t("currentTimeZone")}
              chevron={false}
              trailing={isSystemSelected ? <Checkmark /> : null}
              onClick={() => apply(systemZone.id)}
            />

            <div>
              <SectionLabel>{t(hasRecents ? "recentTimeZones" : "popularTimeZones")}</SectionLabel>
              <Divided>
                {recents.map((zone) => (
                  <Row
                    key={zone.id}
                    icon={<TimeClockOutlinedIcon width={16} height={16} />}
                    label={zone.label}
                    wrapLabel
                    subtitle={zone.subtitle}
                    selected={isSameZone(zone.id, form.timeZone)}
                    chevron={false}
                    onClick={() => apply(zone.id)}
                  />
                ))}
              </Divided>
            </div>

            <div>
              <SectionLabel>{t("allTimeZones")}</SectionLabel>
              <Divided>
                {TIME_ZONE_REGIONS.map((region) => (
                  <Row
                    key={region.key}
                    label={t(region.labelKey)}
                    onClick={() => go("timezoneRegion", { region: region.key })}
                  />
                ))}
              </Divided>
            </div>
          </>
        )}
      </SheetBody>
    </>
  );
};

export default TimeZoneView;
