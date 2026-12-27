import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import fetch from 'node-fetch';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'card-images');
const IMAGE_BASE_URL = '/api/card-images';

class ImageManager {
  async init() {
    await fs.mkdir(IMAGES_DIR, { recursive: true });
  }

  /**
   * Download and save card image from YGOPRODeck
   * @param {string} imageUrl - Remote image URL from YGOPRODeck
   * @param {string} passcode - Card passcode (used as filename)
   * @returns {Promise<string>} Local image URL to serve
   */
  async downloadAndSaveImage(imageUrl, passcode, language = 'en') {
    if (!imageUrl || !passcode) {
      return null;
    }

    try {
      const filename = `${passcode}_${language}.jpg`;
      const filePath = path.join(IMAGES_DIR, filename);

      // Check if already cached
      try {
        await fs.access(filePath);
        return `${IMAGE_BASE_URL}/${filename}`;
      } catch (err) {
        // File doesn't exist, proceed to download
      }

      // Download image
      const response = await fetch(imageUrl);
      if (!response.ok) {
        console.warn(`Failed to download image from ${imageUrl}: ${response.status}`);
        return null;
      }

      const buffer = Buffer.from(await response.arrayBuffer());
      await fs.writeFile(filePath, buffer);

      return `${IMAGE_BASE_URL}/${filename}`;
    } catch (err) {
      console.error(`Error downloading image for passcode ${passcode}:`, err.message);
      return null;
    }
  }

  /**
   * Get local image URL if exists
   * @param {string} passcode - Card passcode
   * @returns {Promise<string|null>} Local image URL or null
   */
  async getLocalImageUrl(passcode, language = 'en') {
    if (!passcode) {
      return null;
    }

    try {
      const filename = `${passcode}_${language}.jpg`;
      const filePath = path.join(IMAGES_DIR, filename);
      await fs.access(filePath);
      return `${IMAGE_BASE_URL}/${filename}`;
    } catch (err) {
      return null;
    }
  }

  /**
   * Get image for a card, download if not cached
   * @param {string} remoteUrl - Remote image URL
   * @param {string} passcode - Card passcode
   * @returns {Promise<string|null>} Local image URL or null
   */
  async getOrDownloadImage(remoteUrl, passcode, language = 'en') {
    // First check if already cached locally
    const localUrl = await this.getLocalImageUrl(passcode, language);
    if (localUrl) {
      return localUrl;
    }

    // If not cached, download it
    if (remoteUrl) {
      return this.downloadAndSaveImage(remoteUrl, passcode, language);
    }

    return null;
  }

  /**
   * Cleanup old images (optional)
   * @param {number} olderThanDays - Delete images older than this many days
   */
  async cleanupOldImages(olderThanDays = 30) {
    try {
      const files = await fs.readdir(IMAGES_DIR);
      const now = Date.now();
      const maxAge = olderThanDays * 24 * 60 * 60 * 1000;

      for (const file of files) {
        const filePath = path.join(IMAGES_DIR, file);
        const stats = await fs.stat(filePath);
        if (now - stats.mtime.getTime() > maxAge) {
          await fs.unlink(filePath);
          console.log(`Deleted old image: ${file}`);
        }
      }
    } catch (err) {
      console.error('Error cleaning up old images:', err.message);
    }
  }
}

export const imageManager = new ImageManager();
