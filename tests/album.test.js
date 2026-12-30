import test from 'node:test';
import assert from 'node:assert/strict';
import { createPhotoAlbum, createMemoryAlbumStore, ALBUM_MAX_CAPTION, ALBUM_MAX_DATA_BYTES } from '../core/album.js';

const TINY_IMG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';

test('photo album adds, lists newest first, edits captions, deletes, and isolates slots', async () => {
  let clock = 1000;
  const album = createPhotoAlbum({
    store: createMemoryAlbumStore(),
    maxPhotos: 4,
    now: () => (clock += 500),
  });

  const a = await album.add('slot0', { dataUrl: TINY_IMG, caption: 'วันแรกในบ้านใหม่\nอบอุ่นมาก', day: 1, lotName: 'เมเปิล เฮาส์', familyName: 'คาร์เตอร์' });
  const b = await album.add('slot0', { dataUrl: TINY_IMG, caption: 'เลื่อนขั้นแล้ว!', day: 3, lotName: 'เมเปิล เฮาส์', familyName: 'คาร์เตอร์' });
  await album.add('slot1', { dataUrl: TINY_IMG, caption: 'อีกบ้านหนึ่ง', day: 2, lotName: 'บริดจ์ นุ๊ก', familyName: 'มิลเลอร์' });

  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  assert.equal(a.photo.caption, 'วันแรกในบ้านใหม่ อบอุ่นมาก');

  const list0 = await album.list('slot0');
  assert.equal(list0.length, 2);
  assert.equal(list0[0].id, b.photo.id);
  assert.equal(list0[1].id, a.photo.id);

  const edited = await album.setCaption('slot0', a.photo.id, 'ก'.repeat(ALBUM_MAX_CAPTION + 20));
  assert.equal(edited.ok, true);
  assert.equal(edited.photo.caption.length, ALBUM_MAX_CAPTION);

  await album.remove(b.photo.id);
  assert.equal((await album.list('slot0')).length, 1);

  await album.clearSlot('slot0');
  assert.equal((await album.list('slot0')).length, 0);
  assert.equal((await album.list('slot1')).length, 1);
});

test('photo album enforces maxPhotos cap and rejects invalid or oversized payloads', async () => {
  let clock = 100;
  const album = createPhotoAlbum({
    store: createMemoryAlbumStore(),
    maxPhotos: 3,
    now: () => (clock += 100),
  });

  const bad = await album.add('slot0', { dataUrl: 'https://example.com/x.jpg' });
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'invalid_image');

  const huge = await album.add('slot0', { dataUrl: `data:image/jpeg;base64,${'A'.repeat(ALBUM_MAX_DATA_BYTES)}` });
  assert.equal(huge.ok, false);
  assert.equal(huge.reason, 'too_large');

  const ids = [];
  for (let i = 1; i <= 4; i++) {
    const res = await album.add('slot0', { dataUrl: TINY_IMG, caption: `ภาพ ${i}`, day: i });
    assert.equal(res.ok, true);
    ids.push(res.photo.id);
    if (i === 4) assert.equal(res.evicted, 1);
  }

  const kept = await album.list('slot0');
  assert.equal(kept.length, 3);
  assert.equal(kept.some((p) => p.id === ids[0]), false);
  assert.equal(kept[0].id, ids[3]);
});
