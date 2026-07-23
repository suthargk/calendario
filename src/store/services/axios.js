import store from '../reducers';

export const getRequestHeaders = () => {
  const access_token = store.getState().user.access_token;
  return { Authorization: `Bearer ${access_token}` };
};

export const getOutlookRequestHeaders = () => {
  const access_token = store.getState().outlookUser.access_token;
  return { Authorization: `Bearer ${access_token}` };
};

export const getZoomRequestHeaders = () => {
  const access_token = store.getState().zoomUser.access_token;
  return { Authorization: `Bearer ${access_token}` };
};
