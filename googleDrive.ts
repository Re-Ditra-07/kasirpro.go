import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import firebaseConfig from './firebase-applet-config.json';

// Initialize Firebase App
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Request Google Drive access to read/write files created by this app
provider.addScope('https://www.googleapis.com/auth/drive.file');

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else {
        // If we have a user but no cached token (e.g. on page reload),
        // we'll require a fresh sign-in to get the token, because Firebase Auth
        // doesn't persist the provider's OAuth access token in localStorage.
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Sign in with Google to get the access token
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Gagal mendapatkan token akses dari Google.');
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

export const getCachedAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

// ==========================================
// GOOGLE DRIVE API HELPER FUNCTIONS
// ==========================================

const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';

/**
 * Find the auto-sync file in Google Drive.
 */
export const findSyncFile = async (token: string): Promise<string | null> => {
  try {
    const q = encodeURIComponent("name = 'kasirpro_elite_autosync.json' and trashed = false");
    const response = await fetch(`${DRIVE_FILES_URL}?q=${q}&fields=files(id,name)`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error(`Gagal mencari file: ${response.statusText}`);
    }

    const data = await response.json();
    if (data.files && data.files.length > 0) {
      return data.files[0].id;
    }
    return null;
  } catch (error) {
    console.error('Error finding sync file on Google Drive:', error);
    throw error;
  }
};

/**
 * Download file content from Google Drive by ID.
 */
export const downloadSyncFile = async (token: string, fileId: string): Promise<any> => {
  try {
    const response = await fetch(`${DRIVE_FILES_URL}/${fileId}?alt=media`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error(`Gagal mengunduh file: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error downloading file from Google Drive:', error);
    throw error;
  }
};

/**
 * Upload (create or update) the auto-sync file in Google Drive.
 */
export const uploadSyncFile = async (
  token: string, 
  content: any, 
  existingFileId: string | null
): Promise<string> => {
  try {
    const contentString = JSON.stringify(content, null, 2);

    if (existingFileId) {
      // Update file content
      const updateResponse = await fetch(`${DRIVE_UPLOAD_URL}/${existingFileId}?uploadType=media`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: contentString
      });

      if (!updateResponse.ok) {
        throw new Error(`Gagal memperbarui file di Google Drive: ${updateResponse.statusText}`);
      }

      return existingFileId;
    } else {
      // 1. Create file metadata
      const createMetaResponse = await fetch(DRIVE_FILES_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: 'kasirpro_elite_autosync.json',
          mimeType: 'application/json'
        })
      });

      if (!createMetaResponse.ok) {
        throw new Error(`Gagal membuat file metadata di Google Drive: ${createMetaResponse.statusText}`);
      }

      const fileMetadata = await createMetaResponse.json();
      const newFileId = fileMetadata.id;

      // 2. Upload file content
      const uploadResponse = await fetch(`${DRIVE_UPLOAD_URL}/${newFileId}?uploadType=media`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: contentString
      });

      if (!uploadResponse.ok) {
        throw new Error(`Gagal mengunggah konten file di Google Drive: ${uploadResponse.statusText}`);
      }

      return newFileId;
    }
  } catch (error) {
    console.error('Error uploading file to Google Drive:', error);
    throw error;
  }
};
