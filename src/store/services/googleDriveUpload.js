import axios from 'axios';

import { getChromeAuthToken, removeCachedChromeToken } from './googleChromeIdentity';

// Google Calendar can only attach files that live in Drive, so an uploaded
// file goes there first. `drive.file` limits the extension to files it
// creates itself, and — like the contacts scopes (see googlePeople.js) — is
// requested on the first upload rather than at sign-in, so the calendar
// login is never disturbed.
export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';

const getDriveToken = async () => {
  try {
    return await getChromeAuthToken({ interactive: true, scopes: DRIVE_SCOPES });
  } catch (error) {
    // Declining the consent screen lands here; tagged so the sheet can say
    // what was needed instead of a generic "offline".
    error.submitKey = 'createEventDriveDenied';
    throw error;
  }
};

const uploadFile = (file, token) => {
  const boundary = `calendario-${crypto.randomUUID()}`;
  const metadata = JSON.stringify({ name: file.name });
  const mimeType = file.type || 'application/octet-stream';
  const body = new Blob([
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`,
    `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
    file,
    `\r\n--${boundary}--`,
  ]);

  return axios.post(UPLOAD_URL, body, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    params: { uploadType: 'multipart', fields: 'id,name,mimeType,webViewLink' },
  });
};

// Uploads each file to the user's Drive; resolves with what events.insert's
// `attachments` wants for them.
export const uploadFilesToDrive = async (files) => {
  let token = await getDriveToken();
  const attachments = [];

  for (const file of files) {
    let response;
    try {
      response = await uploadFile(file, token);
    } catch (error) {
      if (error.response?.status !== 401) throw error;
      // An expired token: drop it and let Chrome mint a fresh one.
      await removeCachedChromeToken(token);
      token = await getDriveToken();
      response = await uploadFile(file, token);
    }

    const { webViewLink, name, mimeType } = response.data;
    attachments.push({ fileUrl: webViewLink, title: name, mimeType });
  }

  return attachments;
};
