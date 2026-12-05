import { getItemNameError, getItemFilenameError, getHeaderFilename } from './rename';

describe('getItemNameError', () => {
  it('accepts a normal name and a 255 character name', () => {
    expect(getItemNameError('Create refund')).toBeNull();
    expect(getItemNameError('a'.repeat(255))).toBeNull();
  });

  it('reports an empty or missing name as required', () => {
    expect(getItemNameError('')).toBe('name is required');
    expect(getItemNameError(undefined)).toBe('name is required');
  });

  it('rejects more than 255 characters', () => {
    expect(getItemNameError('a'.repeat(256))).toBe('must be 255 characters or less');
  });
});

describe('getItemFilenameError', () => {
  it('accepts a valid filename', () => {
    expect(getItemFilenameError('create-refund')).toBeNull();
  });

  it('reports empty as required and too long as a length error', () => {
    expect(getItemFilenameError('')).toBe('name is required');
    expect(getItemFilenameError('a'.repeat(256))).toBe('must be 255 characters or less');
  });

  it('rejects the reserved names collection and folder', () => {
    const message = 'The file names "collection" and "folder" are reserved in bruno';
    expect(getItemFilenameError('collection')).toBe(message);
    expect(getItemFilenameError('folder')).toBe(message);
  });

  it('rejects characters that are not valid in a filename', () => {
    expect(getItemFilenameError('a/b')).toEqual(expect.any(String));
  });
});

describe('getHeaderFilename', () => {
  it('returns the new sanitized name when the file follows the name', () => {
    expect(getHeaderFilename({ name: 'Get user', filename: 'Get user.bru' }, 'Get users')).toBe('Get users');
  });

  it('keeps a custom filename', () => {
    expect(getHeaderFilename({ name: 'Get user', filename: 'custom.bru' }, 'Get users')).toBeUndefined();
  });

  it('returns undefined when the sanitized filename would not change', () => {
    expect(getHeaderFilename({ name: 'Get user', filename: 'Get user.bru' }, 'Get user')).toBeUndefined();
  });

  it('sanitizes characters that are invalid in filenames', () => {
    expect(getHeaderFilename({ name: 'a', filename: 'a.bru' }, 'a/b')).not.toContain('/');
  });

  it('keeps the file when the new name sanitizes to nothing', () => {
    expect(getHeaderFilename({ name: 'a', filename: 'a.bru' }, '???')).toBeUndefined();
  });

  it('handles a .yml filename', () => {
    expect(getHeaderFilename({ name: 'a', filename: 'a.yml' }, 'b')).toBe('b');
  });
});
