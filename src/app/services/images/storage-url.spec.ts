import { environment } from 'src/environments/environment';
import { API_ORIGIN, storageUrl } from './storage-url';

describe('storageUrl (one rule for public images, every environment)', () => {
  it('takes the origin from the environment API URL, never a fixed host', () => {
    expect(API_ORIGIN).toBe(new URL(environment.apiUrl).origin);
  });

  it('gives every relative public-storage shape the same /storage/<relative> address', () => {
    for (const p of ['/storage/uploads/701/JobPosting/a/1.jpg', 'storage/uploads/701/JobPosting/a/1.jpg',
      '/storage/app/public/uploads/701/JobPosting/a/1.jpg', 'uploads/701/JobPosting/a/1.jpg', '\/storage\/uploads/701/JobPosting/a/1.jpg']) {
      expect(storageUrl(p)).toBe(`${API_ORIGIN}/storage/uploads/701/JobPosting/a/1.jpg`);
    }
  });

  it('keeps absolute, data, blob and bundled asset addresses as they are (no double host)', () => {
    for (const p of ['https://api.nexsuz.com/storage/uploads/x.jpg', 'http://192.168.1.68:8000/storage/uploads/x.jpg',
      'data:image/png;base64,AA', 'blob:http://x/1', 'assets/images/default.png']) {
      expect(storageUrl(p)).toBe(p);
    }
    expect(storageUrl('')).toBe('');
    expect(storageUrl(null)).toBe('');
  });
});
