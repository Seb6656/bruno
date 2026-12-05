import path from 'utils/common/path';
import { sanitizeName, validateName, validateNameError } from 'utils/common/regex';

const MAX_LENGTH = 255;
const RESERVED_FILENAMES = ['collection', 'folder'];

// An empty value reports "required" first: Formik hands empty strings to Yup as undefined.
const getLengthError = (value) => {
  if (!value) return 'name is required';
  if (value.length > MAX_LENGTH) return `must be ${MAX_LENGTH} characters or less`;
  return null;
};

// Display name of a request or folder. Returns an error message, or null when valid.
export const getItemNameError = (name) => getLengthError(name);

// Name on disk, without the extension. Returns an error message, or null when valid.
export const getItemFilenameError = (filename) => {
  const lengthError = getLengthError(filename);
  if (lengthError) return lengthError;
  if (!validateName(filename)) return validateNameError(filename);
  if (RESERVED_FILENAMES.includes(filename)) {
    return 'The file names "collection" and "folder" are reserved in bruno';
  }
  return null;
};

/**
 * Filename to send along with a rename done without a filename field (the name header).
 * The file follows the name only while it already did: a custom filename is kept, and so is
 * a filename that would not change. Returns undefined to leave the filename alone.
 */
export const getHeaderFilename = (item, newName) => {
  const currentFilename = item?.filename ? path.parse(item.filename).name : '';
  if (currentFilename !== sanitizeName(item?.name || '')) return undefined;

  // A name with nothing usable for a filename (e.g. "???") only changes the display name
  const nextFilename = sanitizeName(newName);
  return nextFilename && nextFilename !== currentFilename ? nextFilename : undefined;
};
