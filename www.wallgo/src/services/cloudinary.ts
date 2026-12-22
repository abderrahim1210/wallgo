export const uploadToCloudinary = async (url: string, formData: FormData) => {
  const res = await fetch(url, { method: 'POST', body: formData, credentials: 'omit' });
  const data = await res.json();

  if (!res.ok) {
    console.error('Cloudinary:', res.status, data.error?.message);
    throw new Error(data.error?.message ?? 'Upload failed');
  }

  return { data };
};