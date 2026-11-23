import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_ROOM_IMAGE_SIZE,
  ROOM_IMAGE_MIME_TYPES,
  extensionForMime,
  validateRoomImageFile,
} from '../src/lib/fileValidation.ts';

const file = (type: string, size = 1024) => ({ type, size });

test('room upload accepts only the configured image MIME types', () => {
  for (const mime of ROOM_IMAGE_MIME_TYPES) {
    assert.equal(validateRoomImageFile(file(mime)).valid, true, mime);
  }
  assert.equal(validateRoomImageFile(file('application/pdf')).valid, false);
  assert.equal(validateRoomImageFile(file('image/svg+xml')).valid, false);
  assert.match(validateRoomImageFile(file('application/pdf')).error || '', /Invalid file format/);
});

test('room upload enforces non-empty and maximum size', () => {
  assert.equal(validateRoomImageFile(file('image/jpeg', 0)).valid, false);
  assert.equal(validateRoomImageFile(file('image/jpeg', MAX_ROOM_IMAGE_SIZE)).valid, true);
  assert.equal(validateRoomImageFile(file('image/jpeg', MAX_ROOM_IMAGE_SIZE + 1)).valid, false);
  assert.match(validateRoomImageFile(file('image/jpeg', MAX_ROOM_IMAGE_SIZE + 1)).error || '', /5MB/);
  assert.equal(validateRoomImageFile(file('image/jpeg', Number.NaN)).valid, false);
});

test('object extensions are derived from MIME type, never from filenames', () => {
  assert.equal(extensionForMime('image/jpeg'), 'jpg');
  assert.equal(extensionForMime('image/png'), 'png');
  assert.equal(extensionForMime('image/webp'), 'webp');
  assert.equal(extensionForMime('image/avif'), 'avif');
  assert.equal(extensionForMime('application/pdf'), 'bin');
  assert.equal(extensionForMime(''), 'bin');
});
