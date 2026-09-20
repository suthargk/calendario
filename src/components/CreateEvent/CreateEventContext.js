import { createContext, useContext } from "react";

export const CreateEventContext = createContext(null);

// Everything the sheet's pages share: the form draft, page navigation, and
// the formatting/lookup helpers they'd otherwise each re-derive.
export const useCreateEvent = () => useContext(CreateEventContext);
