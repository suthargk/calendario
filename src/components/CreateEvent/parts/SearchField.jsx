import SearchIcon from "../../../assets/icons/SearchIcon";

// A filled search box that sits above a scrolling list.
const SearchField = ({ value, onChange, placeholder, autoFocus = false }) => (
  <div className="shrink-0 px-3.5 pb-2">
    <label className="flex h-9 items-center gap-2 rounded-lg bg-gray-100 px-2.5 dark:bg-slate-800">
      <SearchIcon width={15} height={15} className="shrink-0 text-gray-400 dark:text-slate-500" />
      <input
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-[13px] text-gray-900 outline-none placeholder:text-gray-400 dark:text-slate-50 dark:placeholder:text-slate-500"
      />
    </label>
  </div>
);

export default SearchField;
