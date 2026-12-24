type CloudinaryUploadResponse = {
  secure_url: string;
  public_id: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

export const uploadToCloudinary = async (
  url: string,
  formData: FormData
): Promise<{ data: CloudinaryUploadResponse }> => {
  const res = await fetch(url, { method: 'POST', body: formData, credentials: 'omit' });
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Cloudinary returned an invalid response (HTTP ${res.status})`);
  }

  if (!res.ok) {
    const error = isRecord(data) && isRecord(data.error) ? data.error.message : null;
    throw new Error(typeof error === 'string' ? error : `Upload failed (HTTP ${res.status})`);
  }

  if (
    !isRecord(data) ||
    typeof data.secure_url !== 'string' ||
    typeof data.public_id !== 'string'
  ) {
    throw new Error('Cloudinary returned an invalid upload response');
  }

  return { data: { secure_url: data.secure_url, public_id: data.public_id } };
};

export const uploadImageToCloudinary = async (file: File, preset: string, cloudName: string) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', preset);

  const upload = await uploadToCloudinary(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    formData
  );

  return upload.data.secure_url;
};