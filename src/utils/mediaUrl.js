const API = process.env.REACT_APP_API_URL || "";

// Photos and videos come either as a full web address (Cloudinary) or as a path on our own server (/media/...)
export const mediaUrl = (u) => (!u ? null : /^https?:\/\//.test(u) ? u : `${API}${u}`);
