export const uploadToCloudinary = async (url: string, formData: FormData) => {
  const res = await fetch(url, { method: 'POST', body: formData, credentials: 'omit' });
  const data = await res.json();

  if (!res.ok) {
    console.error('Cloudinary:', res.status, data.error?.message);
    throw new Error(data.error?.message ?? 'Upload failed');
  }

  return { data };
};

export const uploadImageToCloudinary = async (file: File, preset: string, cloudName: string) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', preset);

  const upload = await uploadToCloudinary(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    formData
  );
  if (typeof upload.data.secure_url !== 'string') {
    throw new Error('Cloudinary returned an invalid image URL');
  }

  return upload.data.secure_url;
};