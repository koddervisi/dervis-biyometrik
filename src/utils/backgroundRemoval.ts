export interface RemovalProgressUpdate {
  percent: number;
  stage: string;
}

function mapStageLabel(key: string): string {
  if (key.startsWith('fetch:')) {
    if (key.includes('onnx') || key.includes('model')) return 'Yapay zeka modeli tarayıcıya indiriliyor…';
    if (key.includes('wasm')) return 'WASM çalışma ortamı yükleniyor…';
    return 'Model bileşenleri hazırlanıyor…';
  }
  if (key.startsWith('compute:')) {
    return 'Arka plan tarayıcıda analiz ediliyor…';
  }
  return 'Fotoğraf işleniyor…';
}

/**
 * Runs 100% in-browser AI background removal using @imgly/background-removal.
 * No photo bytes are ever transmitted to any server.
 */
export async function removePhotoBackground(
  sourceUrl: string,
  onProgress: (update: RemovalProgressUpdate) => void,
): Promise<Blob> {
  onProgress({ percent: 4, stage: 'Yapay zeka motoru başlatılıyor…' });
  const { removeBackground } = await import('@imgly/background-removal');

  let maxPercent = 5;

  const blob = await removeBackground(sourceUrl, {
    model: 'isnet_fp16',
    output: {
      format: 'image/png',
      quality: 1,
    },
    progress: (key: string, current: number, total: number) => {
      const stage = mapStageLabel(key);
      let pct = maxPercent;
      if (total > 0) {
        const ratio = Math.min(1, Math.max(0, current / total));
        if (key.startsWith('fetch:')) {
          pct = Math.round(8 + ratio * 72);
        } else {
          pct = Math.round(80 + ratio * 18);
        }
      } else if (key.startsWith('compute:')) {
        pct = Math.max(maxPercent, 86);
      }
      maxPercent = Math.max(maxPercent, pct);
      onProgress({ percent: Math.min(98, maxPercent), stage });
    },
  });

  onProgress({ percent: 100, stage: 'Arka plan temizlendi' });
  return blob;
}
