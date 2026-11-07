import { bgColor } from "../../../color";
import { useCreateEvent } from "../../CreateEvent/CreateEventContext";
import SubHeader from "../../CreateEvent/parts/SubHeader";
import { Group, Row, SectionLabel, SheetBody } from "../../CreateEvent/parts/ui";

// Which list the task goes in — the current service's lists, grouped by
// account when there's more than one. Picking a list of another account
// moves the task's target there (not while editing: a task stays in its
// account).
const TaskListView = () => {
  const { form, dispatch, targets, isEditing, back, t } = useCreateEvent();
  const groups = targets.filter(
    (target) =>
      target.provider === form.provider &&
      (!isEditing || (target.accountProvider === form.accountProvider && target.accountId === form.accountId)),
  );

  return (
    <>
      <SubHeader title={t("taskList")} centered />
      <SheetBody>
        {groups.map((target) => (
          <div key={target.key}>
            {groups.length > 1 && <SectionLabel>{target.email}</SectionLabel>}
            <div role="radiogroup" aria-label={target.email || t("taskList")}>
              <Group>
                {target.lists.map((list) => {
                  const isSelected =
                    form.listId === list.id && form.accountId === target.accountId && form.accountProvider === target.accountProvider;
                  return (
                    <Row
                      key={list.id}
                      selected={isSelected}
                      leading={
                        <span
                          aria-hidden="true"
                          className={`ml-0.5 mr-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${bgColor[list.color]?.light ?? "bg-gray-400"} ${bgColor[list.color]?.darkMode ?? ""}`}
                        />
                      }
                      label={list.title}
                      chevron={false}
                      onClick={() => {
                        dispatch({ type: "setTarget", target, listId: list.id });
                        back();
                      }}
                    />
                  );
                })}
              </Group>
            </div>
          </div>
        ))}
      </SheetBody>
    </>
  );
};

export default TaskListView;
