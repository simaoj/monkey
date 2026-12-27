import fetch from 'node-fetch';
import FormData from 'form-data';
import { Readable } from 'stream';

const RECOGNIZER_URL = process.env.RECOGNIZER_URL || 'http://localhost:5001';

class RecognizerClient {
  async readImage(buffer, debug = false) {
    const form = new FormData();
    form.append('image', Readable.from(buffer), 'card.jpg');

    const url = new URL('/read', RECOGNIZER_URL);
    if (debug) url.searchParams.set('debug', '1');

    try {
      const response = await fetch(url.toString(), {
        method: 'POST',
        body: form,
        timeout: 30000,
        headers: form.getHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Recognizer error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error('Recognizer returned invalid response format');
      }

      return data.map(result => ({
        name: result.name_text,
        nameConfidence: result.name_confidence,
        passcode: result.passcode_text,
        setCode: result.set_code_text,
        languageHint: result.language_hint,
        artPhash: result.art_phash,
        engine: result.engine,
        elapsedMs: result.elapsed_ms,
        debugCrops: result.debug_crops || undefined,
      }));
    } catch (error) {
      console.error('Recognizer call failed:', error.message);
      throw error;
    }
  }

  async getHash(buffer) {
    const form = new FormData();
    form.append('image', Readable.from(buffer), 'card.jpg');

    try {
      const response = await fetch(`${RECOGNIZER_URL}/hash`, {
        method: 'POST',
        body: form,
        timeout: 30000,
        headers: form.getHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Recognizer error: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Recognizer hash call failed:', error.message);
      throw error;
    }
  }

  async health() {
    try {
      const response = await fetch(`${RECOGNIZER_URL}/health`, {
        timeout: 5000,
      });

      if (!response.ok) {
        return { status: 'error', code: response.status };
      }

      return await response.json();
    } catch (error) {
      return { status: 'unreachable', error: error.message };
    }
  }
}

export const recognizer = new RecognizerClient();
