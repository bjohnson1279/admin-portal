import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_BASE = 'http://localhost:8002/api/v1';

export default function PropertyPhotoTimeline({ propertyId, address }: { propertyId: string, address: string }) {
  const [photos, setPhotos] = useState<any[]>([]);

  useEffect(() => {
    axios.get(`${API_BASE}/properties/${propertyId}/photos`).then(res => {
      setPhotos(res.data);
    }).catch(err => console.error(err));
  }, [propertyId]);

  if (photos.length === 0) return null;

  return (
    <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 mt-4">
      <h3 className="font-bold text-gray-800 mb-3 border-b pb-2">Photos - {address}</h3>
      <div className="flex overflow-x-auto gap-4 pb-2">
        {photos.map(photo => (
          <div key={photo.id} className="min-w-[150px]">
            <img src={`http://localhost:8002${photo.url}`} alt={photo.caption} className="w-[150px] h-[100px] object-cover rounded" />
            <p className="text-xs mt-1 truncate">{photo.caption}</p>
            <p className="text-xs text-gray-400">{new Date(photo.uploaded_at || photo.uploadedAt).toLocaleDateString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
