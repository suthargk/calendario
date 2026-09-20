import { useEffect, useMemo, useRef, useState } from "react";

import { useCreateEvent } from "../CreateEventContext";
import SearchField from "../parts/SearchField";
import SubHeader from "../parts/SubHeader";
import ZoneOption from "../parts/ZoneOption";
import { PrimaryButton, SheetBody, SheetFooter } from "../parts/ui";
import { fill } from "../repeatLabels";
import {
  getRegionKey,
  getTimeZones,
  isSameZone,
  matchesQuery,
  rememberTimeZone,
  TIME_ZONE_REGIONS,
} from "../timeZones";

// One region's zones, ordered by GMT offset. Choosing a row only marks it;
// Done applies it and returns to the form.
const TimeZoneRegionView = ({ view }) => {
  const { form, setField, back, t, language } = useCreateEvent();
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState(form.timeZone);

  const listRef = useRef(null);

  // Open with the event's current zone in view rather than at the top.
  useEffect(() => {
    const selected = listRef.current?.querySelector('[aria-checked="true"]');
    const scroller = selected?.closest(".overflow-y-auto");
    if (!selected || !scroller) return;
    const box = selected.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    scroller.scrollTop += box.top - view.top - (view.height - box.height) / 2;
  }, []);

  const region = TIME_ZONE_REGIONS.find(({ key }) => key === view.region);
  const regionName = t(region.labelKey);

  const zones = useMemo(
    () =>
      getTimeZones(language, form.startDate).filter(
        (zone) => getRegionKey(zone.id) === region.key && matchesQuery(zone, query),
      ),
    [language, form.startDate, region.key, query],
  );

  return (
    <>
      <SubHeader title={regionName} centered />
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={fill(t("searchTimeZonesIn"), { region: regionName })}
      />
      <SheetBody>
        {zones.length ? (
          <div ref={listRef} role="radiogroup" aria-label={regionName}>
            {zones.map((zone, index) => {
              const selected = isSameZone(zone.id, draft);
              return (
                <ZoneOption
                  key={zone.id}
                  zone={zone}
                  selected={selected}
                  divider={index > 0 && !selected && !isSameZone(zones[index - 1].id, draft)}
                  onSelect={() => setDraft(zone.id)}
                />
              );
            })}
          </div>
        ) : (
          <p className="py-6 text-center text-[12px] text-gray-500 dark:text-slate-400">
            {t("noTimeZonesFound")}
          </p>
        )}
      </SheetBody>
      <SheetFooter>
        <PrimaryButton
          onClick={() => {
            setField({ timeZone: draft });
            rememberTimeZone(draft);
            back(2);
          }}
        >
          {t("done")}
        </PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default TimeZoneRegionView;
