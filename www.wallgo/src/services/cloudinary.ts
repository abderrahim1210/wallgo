export const uploadToCloudinary = async (url: string, formData: FormData) => {
    const response = await fetch(url, {
        method: 'POST',
        body: formData,
        credentials: 'omit',
    });
    const data = await response.json();

    if (!response.ok) {
        throw Object.assign(new Error('Cloudinary upload failed'), {
            response: { data, status: response.status },
        });
    }

    return { data };
};
