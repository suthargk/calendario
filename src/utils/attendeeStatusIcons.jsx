import CheckedIcon from '../assets/icons/CheckedIcon';
import CloseIcon from '../assets/icons/CloseIcon';
import QuestionMark from '../assets/icons/QuestionMark';

export const getAttendeeStatus = (status) => {
  switch (status) {
    case "accepted": {
      return (
        <CheckedIcon
          width={7}
          height={7}
          className="bg-green-500 rounded-full text-white p-[1px] ring-1 ring-white	dark:ring-slate-600"
        />
      );
    }

    case "declined": {
      return (
        <CloseIcon
          width={7}
          height={7}
          className="bg-red-500 rounded-full text-white p-[1px] ring-1	ring-white	dark:ring-slate-600"
        />
      );
    }

    case "tentative": {
      return (
        <QuestionMark
          width={6}
          height={6}
          className="bg-orange-500 rounded-full text-white p-[1px] ring-1	ring-white	dark:ring-slate-600"
        />
      );
    }

    default:
      return null;
  }
};

export const getMeetingStatus = (status) => {
  switch (status) {
    case "confirmed":
      return (
        <span className="inline-block rounded-full text-[10px] px-2 self-start text-green-800 bg-green-100">
          Confirmed
        </span>
      );

    case "cancelled":
      return (
        <span className="inline-block rounded-full text-[10px] px-2 self-start text-red-800 bg-red-100">
          Cancelled
        </span>
      );

    case "tentative":
      return (
        <span className="inline-block rounded-full text-[10px] px-2 self-start text-orange-800 bg-orange-100">
          Cancelled
        </span>
      );

    default:
      return null;
  }
};
