import { useEffect, useState } from "react";

const useOfflineStatus = (value) => {
  const [isOffline, setIsOffline] = useState(value);
  const [isOfflineStatusPopupOpen, setOfflineStatusPopupOpen] = useState(value);

  useEffect(() => {
    setIsOffline(!navigator.onLine);

    let hideTimeout;

    const handleOffline = () => {
      clearTimeout(hideTimeout);
      setIsOffline(true);
      setOfflineStatusPopupOpen(true);
    };

    const handleOnline = () => {
      setIsOffline((wasOffline) => {
        if (wasOffline) {
          setOfflineStatusPopupOpen(true);
          hideTimeout = setTimeout(() => setOfflineStatusPopupOpen(false), 2500);
        }
        return false;
      });
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      clearTimeout(hideTimeout);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return [isOffline, isOfflineStatusPopupOpen, setOfflineStatusPopupOpen];
};

export default useOfflineStatus;
