import api from './api';

export default function shopImageUrl(shopId, version) {
    const baseUrl = String(api.defaults.baseURL || '').replace(/\/+$/, '');
    const imageUrl = `${baseUrl}/shops/${encodeURIComponent(shopId)}/image`;

    return version ? `${imageUrl}?v=${encodeURIComponent(version)}` : imageUrl;
}
