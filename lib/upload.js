// ImgBB Upload
export const uploadImageToImgBB = async (file) => {
  const formData = new FormData();
  formData.append('image', file);

  const response = await fetch(`https://api.imgbb.com/1/upload?key=${process.env.IMGBB_API_KEY}`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`ImgBB upload failed: ${response.statusText}`);
  }

  const data = await response.json();

  if (!data.success) {
    throw new Error('ImgBB upload failed');
  }

  return {
    success: true,
    url: data.data.url,
    deleteUrl: data.data.delete_url,
  };
};

// Multiple ImgBB Uploads
export const uploadMultipleImagesToImgBB = async (files) => {
  const uploadPromises = files.map((file) => uploadImageToImgBB(file));
  return await Promise.all(uploadPromises);
};

// Bunny CDN Upload
export const uploadFileToBunnyCDN = async (file, fileName) => {
  const BUNNY_CDN_URL = process.env.BUNNY_CDN_URL;
  const BUNNY_API_KEY = process.env.BUNNY_API_KEY;
  const BUNNY_PULL_ZONE = process.env.BUNNY_PULL_ZONE;

  if (!BUNNY_CDN_URL || !BUNNY_API_KEY || !BUNNY_PULL_ZONE) {
    throw new Error('Bunny CDN configuration missing');
  }

  // URL formatını kontrol et ve düzelt
  let storageUrl = BUNNY_CDN_URL.trim();
  if (!storageUrl.startsWith('http://') && !storageUrl.startsWith('https://')) {
    storageUrl = `https://${storageUrl}`;
  }
  // URL'in sonunda / varsa kaldır
  storageUrl = storageUrl.replace(/\/+$/, '');
  
  // fileName'in başında / varsa kaldır
  const cleanFileName = fileName.replace(/^\/+/, '');
  const fullStorageUrl = `${storageUrl}/${cleanFileName}`;

  // Pull zone URL formatını kontrol et
  let pullZoneUrl = BUNNY_PULL_ZONE.trim();
  if (!pullZoneUrl.startsWith('http://') && !pullZoneUrl.startsWith('https://')) {
    pullZoneUrl = `https://${pullZoneUrl}`;
  }
  pullZoneUrl = pullZoneUrl.replace(/\/+$/, '');
  const cdnUrl = `${pullZoneUrl}/${cleanFileName}`;

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  try {
    const response = await fetch(fullStorageUrl, {
      method: 'PUT',
      headers: {
        AccessKey: BUNNY_API_KEY,
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: buffer,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Bunny CDN upload failed:', {
        status: response.status,
        statusText: response.statusText,
        errorText: errorText.substring(0, 200),
        url: fullStorageUrl,
        fileName: cleanFileName,
      });
      throw new Error(`Bunny CDN upload failed: ${response.status} ${response.statusText} - ${errorText.substring(0, 100)}`);
    }

    return {
      success: true,
      url: cdnUrl,
      fileName: fileName,
      size: file.size,
      type: file.type,
    };
  } catch (error) {
    console.error('Bunny CDN upload error:', {
      message: error.message,
      storageUrl: fullStorageUrl,
      pullZoneUrl: cdnUrl,
      fileName: cleanFileName,
    });
    throw error;
  }
};

// Bunny CDN Image Upload (görsel yükleme için)
export const uploadImageToBunnyCDN = async (file, fileName) => {
  // Görsel dosyaları için özel işlem gerekmez, aynı fonksiyonu kullan
  return await uploadFileToBunnyCDN(file, fileName);
};

// Multiple Bunny CDN Image Uploads
export const uploadMultipleImagesToBunnyCDN = async (files, basePath = 'images/') => {
  const uploadPromises = files.map(async (file, index) => {
    const ext = file.name.split('.').pop() || 'jpg';
    const timestamp = Date.now();
    const fileName = `${basePath}${timestamp}-${index}.${ext}`;
    return await uploadImageToBunnyCDN(file, fileName);
  });
  return await Promise.all(uploadPromises);
};
