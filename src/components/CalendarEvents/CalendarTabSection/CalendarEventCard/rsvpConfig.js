import CheckedIcon from "../../../../assets/icons/CheckedIcon";
import CloseIcon from "../../../../assets/icons/CloseIcon";
import QuestionMark from "../../../../assets/icons/QuestionMark";

export const RSVP_STYLES = {
  accepted: {
    icon: CheckedIcon,
    idle: "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-400",
    idleBadge: "bg-green-500",
    selected:
      "border-green-500 bg-green-500 text-white dark:border-green-500 dark:bg-green-600",
  },
  tentative: {
    icon: QuestionMark,
    idle: "border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-400",
    idleBadge: "bg-orange-500",
    selected:
      "border-orange-500 bg-orange-500 text-white dark:border-orange-500 dark:bg-orange-600",
  },
  declined: {
    icon: CloseIcon,
    idle: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400",
    idleBadge: "bg-red-500",
    selected:
      "border-red-500 bg-red-500 text-white dark:border-red-500 dark:bg-red-600",
  },
};

// Border/background, text, chip-border, and badge kept as separate pieces
// (rather than RSVP_STYLES' single bundled `idle` string) so the collapsed
// RSVP row can color its border, its label/description text, and the
// trailing Edit/RSVP chip independently — nested text spans need their own
// explicit color class since a child's inherited color always loses to its
// own applied class.
export const RSVP_ROW_THEME = {
  accepted: {
    icon: CheckedIcon,
    surface:
      "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/40",
    text: "text-green-700 dark:text-green-400",
    chipBorder: "border-green-300 dark:border-green-700",
    badge: "bg-green-500",
  },
  tentative: {
    icon: QuestionMark,
    surface:
      "border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950/40",
    text: "text-orange-700 dark:text-orange-400",
    chipBorder: "border-orange-300 dark:border-orange-700",
    badge: "bg-orange-500",
  },
  declined: {
    icon: CloseIcon,
    surface:
      "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40",
    text: "text-red-700 dark:text-red-400",
    chipBorder: "border-red-300 dark:border-red-700",
    badge: "bg-red-500",
  },
  unresponded: {
    icon: QuestionMark,
    surface:
      "border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/40",
    text: "text-blue-700 dark:text-blue-300",
    chipBorder: "border-blue-300 dark:border-blue-700",
    badge: "bg-blue-500",
  },
};
