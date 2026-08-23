import { useTranslation } from "../../../../../../i18n";
import RadioButton from "../../../../../common/RadioButton";

const DeleteScopeAlertBody = ({ handleChange, radioButtonValue, provider }) => {
  const { t } = useTranslation();

  return (
    <>
      <RadioButton
        value={"this_event" === radioButtonValue}
        label={t("thisEvent")}
        description={t("thisEventDescription")}
        id="this_event"
        groupName="delete_scope"
        onChange={() => handleChange("this_event")}
      />
      <RadioButton
        value={"this_and_following_events" === radioButtonValue}
        label={t("thisAndFollowingEvents")}
        description={t("thisAndFollowingEventsDescription")}
        id="this_and_following_events"
        groupName="delete_scope"
        onChange={() => handleChange("this_and_following_events")}
      />

      {provider !== "outlook" && (
        <RadioButton
          value={"all_events" === radioButtonValue}
          label={t("allEvents")}
          description={t("allEventsDescription")}
          id="all_events"
          groupName="delete_scope"
          onChange={() => handleChange("all_events")}
        />
      )}
    </>
  );
};

export default DeleteScopeAlertBody;
